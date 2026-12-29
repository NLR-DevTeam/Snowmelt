import {
	accessEntryBodySchema,
	accessEntryParamsSchema,
	accessListParamsSchema,
	accessStateBodySchema,
	type AccessEntryBody,
	type AccessEntryParams,
	type AccessListParams,
	type AccessStateBody
} from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import {
	addPlayerAccessEntry,
	listPlayerAccess,
	removePlayerAccessEntry,
	setPlayerAccessEnabled,
	setPlayerAccessEntryName,
	type AccessListType,
	type AccessPlayerType
} from '../../db/table/player-access.ts';
import { queryUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { conflict, illegalArgument, notFound } from '../../utils/errors/api-error.ts';
import { isUniqueViolation } from '../../utils/errors/db-error.ts';
import { queryNameByUUID, queryPremiumProfile } from '../../utils/minecraft/mojang-api.ts';
import { toSignedUUID } from '../../utils/minecraft/uuid.ts';

function parseListType(value: string): AccessListType | null {
	return value === 'whitelist' || value === 'blacklist' ? value : null;
}

const PLAYER_NAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

function normalizeUuidIdentifier(input: string) {
	const hex = input.trim().replaceAll('-', '').toLowerCase();
	if (!/^[0-9a-f]{32}$/.test(hex)) {
		return null;
	}

	return toSignedUUID(hex);
}

interface ResolvedMojangEntry {
	identifier: string;
	playerName: string | null;
}

async function resolveMojangEntry(input: string): Promise<ResolvedMojangEntry | null> {
	const normalized = normalizeUuidIdentifier(input);
	if (normalized) {
		return {
			identifier: normalized,
			playerName: await queryNameByUUID(normalized)
		};
	}

	if (!PLAYER_NAME_PATTERN.test(input)) {
		return null;
	}

	const profile = await queryPremiumProfile(input);
	if (!profile) {
		return null;
	}

	const identifier = normalizeUuidIdentifier(profile.id);
	if (!identifier) {
		return null;
	}

	return { identifier, playerName: profile.name };
}

export default {
	privillege: 'admin',
	fastifyRegistrar: app => {
		app.get('/admin/access-list', async () => {
			const lists = await listPlayerAccess(db);
			const entries = Object.values(lists).flatMap(list => list.entries);
			await Promise.all(
				entries.map(async entry => {
					if (entry.playerType === 'snowmelt') {
						const user = await queryUser(db, { email: entry.identifier });
						const playerName = user?.profile_name?.trim() || null;
						if (playerName !== entry.playerName) {
							entry.playerName = playerName;
							await setPlayerAccessEntryName(db, entry.id, playerName);
						}
						return;
					}

					if (entry.playerName) {
						return;
					}

					const playerName = await queryNameByUUID(entry.identifier);
					if (playerName) {
						entry.playerName = playerName;
						await setPlayerAccessEntryName(db, entry.id, playerName);
					}
				})
			);

			return lists;
		});

		app.put<{ Params: AccessListParams; Body: AccessStateBody }>(
			'/admin/access-list/:type',
			{
				schema: {
					params: accessListParamsSchema,
					body: accessStateBodySchema
				}
			},
			async (req, res) => {
				const listType = parseListType(req.params.type);
				if (!listType) {
					return illegalArgument('名单类型无效', res);
				}

				await setPlayerAccessEnabled(db, listType, req.body.enabled);
				return { enabled: req.body.enabled };
			}
		);

		app.post<{ Params: AccessListParams; Body: AccessEntryBody }>(
			'/admin/access-list/:type/entries',
			{
				schema: {
					params: accessListParamsSchema,
					body: accessEntryBodySchema
				}
			},
			async (req, res) => {
				const listType = parseListType(req.params.type);
				if (!listType) {
					return illegalArgument('名单类型无效', res);
				}

				const playerTypeInput = req.body.playerType.trim();
				if (playerTypeInput !== 'mojang' && playerTypeInput !== 'snowmelt') {
					return illegalArgument('玩家类型无效', res);
				}

				const playerType: AccessPlayerType = playerTypeInput;

				let identifier: string;
				let playerName: string | null = null;
				if (playerType === 'mojang') {
					const input = req.body.identifier.trim();
					const resolved = await resolveMojangEntry(input);
					if (!resolved) {
						const looksLikeIdentifier = normalizeUuidIdentifier(input) !== null || PLAYER_NAME_PATTERN.test(input);
						return illegalArgument(
							looksLikeIdentifier
								? '找不到该正版账号，请检查玩家名或直接输入 UUID'
								: '请输入合法的正版账号 UUID 或玩家名',
							res
						);
					}

					identifier = resolved.identifier;
					playerName = resolved.playerName;
				} else {
					const input = req.body.identifier.trim();
					if (!input) {
						return illegalArgument('请输入 Snowmelt 用户的邮箱或玩家名', res);
					}

					if (input.includes('@')) {
						identifier = input.toLowerCase();
						const user = await queryUser(db, { email: identifier });
						if (!user) {
							return illegalArgument('该邮箱对应的 Snowmelt 用户不存在', res);
						}

						playerName = user.profile_name?.trim() || null;
					} else if (PLAYER_NAME_PATTERN.test(input)) {
						const user = await queryUser(db, { profile_name: input });
						if (!user) {
							return illegalArgument('找不到该玩家名对应的 Snowmelt 用户，请检查玩家名或直接输入邮箱', res);
						}

						identifier = user.email.toLowerCase();
						playerName = user.profile_name?.trim() || input;
					} else {
						return illegalArgument('请输入合法的 Snowmelt 用户邮箱或玩家名', res);
					}
				}

				try {
					return await addPlayerAccessEntry(db, listType, playerType, identifier, playerName);
				} catch (error) {
					if (isUniqueViolation(error)) {
						return conflict('该玩家已经在名单中', res);
					}

					throw error;
				}
			}
		);

		app.delete<{ Params: AccessEntryParams }>(
			'/admin/access-list/:type/entries/:id',
			{
				schema: {
					params: accessEntryParamsSchema
				}
			},
			async (req, res) => {
				const listType = parseListType(req.params.type);
				if (!listType) {
					return illegalArgument('名单类型无效', res);
				}

				const removed = await removePlayerAccessEntry(db, listType, req.params.id);
				if (!removed) {
					return notFound('名单条目不存在', res);
				}

				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
