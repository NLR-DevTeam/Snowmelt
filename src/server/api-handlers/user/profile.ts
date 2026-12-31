import {
	changePasswordBodySchema,
	deletionRequestBodySchema,
	forceChangePasswordBodySchema,
	updateProfileNameBodySchema,
	type ChangePasswordBody,
	type DeletionRequestBody,
	type ForceChangePasswordBody,
	type ProfileNameBody
} from '../../api-schema.ts';
import { getConfBoolean, getConfDuration } from '../../config/getter.ts';
import { EXTERNAL_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW, SKIN_UPLOAD_RATE_LIMIT_MAX } from '../../config/rate-limit.ts';
import { db } from '../../db/connection.ts';
import { revokeAllTokenFrom } from '../../db/table/access-tokens.ts';
import { toPublicUser, updateUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { conflict, forbidden, illegalArgument } from '../../utils/errors/api-error.ts';
import { setAuthCookie } from '../../utils/auth/auth.ts';
import { isUniqueViolation } from '../../utils/errors/db-error.ts';
import { hashPassword, verifyPassword } from '../../utils/auth/password.ts';
import { checkProfileNameAvailable } from '../../utils/minecraft/profile-name.ts';
import { createCache } from '../../utils/minecraft/skin-cache.ts';
import { readSkinMultipart, isMultipartFileTooLarge } from '../../utils/minecraft/skin-upload.ts';
import { toValidatedSkin } from '../../utils/minecraft/skin-validator.ts';
import { offlinePlayerUUID } from '../../utils/minecraft/uuid.ts';

function formatRemaining(ms: number) {
	const totalHours = Math.max(1, Math.ceil(ms / (60 * 60 * 1000)));
	const days = Math.floor(totalHours / 24);
	const hours = totalHours % 24;

	if (days > 0) {
		return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`;
	}

	return `${hours} 小时`;
}

export default {
	privillege: 'user',
	fastifyRegistrar: app => {
		app.post<{ Body: ProfileNameBody }>(
			'/user/profile',
			{
				schema: {
					body: updateProfileNameBodySchema
				},
				config: {
					rateLimit: {
						max: EXTERNAL_RATE_LIMIT_MAX,
						timeWindow: RATE_LIMIT_WINDOW
					}
				}
			},
			async (req, res) => {
				const user = req.authUser!;
				if (user.profile_uuid || user.profile_name) {
					return conflict('该账号已经创建了 Profile', res);
				}

				const name = req.body.name.trim();
				const nameError = await checkProfileNameAvailable(name, user.email);
				if (nameError) {
					return illegalArgument(nameError, res);
				}

				try {
					const updated = await updateUser(db, user.email, {
						profile_name: name,
						profile_uuid: offlinePlayerUUID(name),
						updated_at: new Date()
					});
					return toPublicUser(updated);
				} catch (error) {
					if (isUniqueViolation(error)) {
						return conflict('该玩家名已被占用，请更换后重试', res);
					}

					throw error;
				}
			}
		);

		app.put<{ Body: ProfileNameBody }>(
			'/user/profile/name',
			{
				schema: {
					body: updateProfileNameBodySchema
				},
				config: {
					rateLimit: {
						max: EXTERNAL_RATE_LIMIT_MAX,
						timeWindow: RATE_LIMIT_WINDOW
					}
				}
			},
			async (req, res) => {
				const user = req.authUser!;
				if (!getConfBoolean('SELF_NAME_CHANGE_ALLOWED')) {
					return forbidden('站点当前不允许自行修改玩家名', res);
				}

				const body = req.body;
				const name = body.name.trim();
				if (name === user.profile_name) {
					return illegalArgument('新玩家名与当前玩家名相同', res);
				}

				const interval = getConfDuration('SELF_NAME_CHANGE_INTERVAL');
				if (Number.isFinite(interval) && interval > 0 && user.name_changed_at) {
					const nextAllowedAt = user.name_changed_at.getTime() + interval;
					const now = Date.now();
					if (now < nextAllowedAt) {
						return forbidden(`改名间隔未到，还需等待 ${formatRemaining(nextAllowedAt - now)}`, res);
					}
				}

				const nameError = await checkProfileNameAvailable(name, user.email);
				if (nameError) {
					return illegalArgument(nameError, res);
				}

				try {
					const updated = await updateUser(db, user.email, {
						profile_name: name,
						profile_uuid: offlinePlayerUUID(name),
						name_changed_at: new Date(),
						updated_at: new Date()
					});
					return toPublicUser(updated);
				} catch (error) {
					if (isUniqueViolation(error)) {
						return conflict('该玩家名已被占用，请更换后重试', res);
					}

					throw error;
				}
			}
		);

		app.put<{ Body: ForceChangePasswordBody }>(
			'/user/password/forced',
			{
				schema: {
					body: forceChangePasswordBodySchema
				}
			},
			async (req, res) => {
				const user = req.authUser!;
				if (!user.must_change_password) {
					return illegalArgument('当前账号不需要强制修改密码', res);
				}

				const newPassword = req.body.newPassword;
				if (!newPassword) {
					return illegalArgument('新密码不能为空', res);
				}

				if (user.password && (await verifyPassword(newPassword, user.password))) {
					return illegalArgument('新密码不能与初始密码相同', res);
				}

				const updated = await updateUser(db, user.email, {
					password: await hashPassword(newPassword),
					must_change_password: false,
					session_version: user.session_version + 1,
					updated_at: new Date()
				});
				await revokeAllTokenFrom(db, user.email);
				await setAuthCookie(res, updated);
				return toPublicUser(updated);
			}
		);

		app.put<{ Body: ChangePasswordBody }>(
			'/user/password',
			{
				schema: {
					body: changePasswordBodySchema
				}
			},
			async (req, res) => {
				const user = req.authUser!;
				const body = req.body;
				if (!user.password || !(await verifyPassword(body.currentPassword, user.password))) {
					return forbidden('当前密码不正确', res);
				}

				if (body.currentPassword === body.newPassword) {
					return illegalArgument('新密码不能与当前密码相同', res);
				}

				const updated = await updateUser(db, user.email, {
					password: await hashPassword(body.newPassword),
					must_change_password: false,
					session_version: user.session_version + 1,
					updated_at: new Date()
				});
				await revokeAllTokenFrom(db, user.email);
				await setAuthCookie(res, updated);

				res.code(204).send();
			}
		);

		app.put(
			'/user/skin',
			{
				config: {
					rateLimit: {
						max: SKIN_UPLOAD_RATE_LIMIT_MAX,
						timeWindow: RATE_LIMIT_WINDOW
					}
				}
			},
			async (req, res) => {
			const user = req.authUser!;
			if (!getConfBoolean('SELF_SKIN_CHANGE_ALLOWED')) {
				return forbidden('站点当前不允许自行修改皮肤', res);
			}

			if (!req.isMultipart()) {
				return illegalArgument('请使用 multipart/form-data 上传皮肤', res);
			}

			let upload;
			try {
				upload = await readSkinMultipart(req);
			} catch (error) {
				if (isMultipartFileTooLarge(error)) {
					return illegalArgument('皮肤文件过大，请压缩后再上传', res);
				}

				throw error;
			}

			const { model, file } = upload;
			if ((model !== 'classic' && model !== 'slim') || !file) {
				return illegalArgument('请选择一张皮肤文件，并指定 classic 或 slim 模型', res);
			}

			const skin = await toValidatedSkin(file);
			if (!skin) {
				return illegalArgument('皮肤无效：仅支持 64×64 或 64×32 的 PNG，且头部需要有可见像素', res);
			}

			const variant = model === 'slim' ? 'slim' : 'classic';
			const hash = await createCache(skin, variant);
			const updated = await updateUser(db, user.email, {
				skin_hash: hash,
				skin_slim: variant === 'slim',
				updated_at: new Date()
			});
			return toPublicUser(updated);
		}
		);

		app.delete('/user/skin', async (req, res) => {
			const user = req.authUser!;
			if (!getConfBoolean('SELF_SKIN_CHANGE_ALLOWED')) {
				return forbidden('站点当前不允许自行修改皮肤', res);
			}

			const updated = await updateUser(db, user.email, {
				skin_hash: null,
				skin_slim: false,
				updated_at: new Date()
			});
			return toPublicUser(updated);
		});

		app.post<{ Body: DeletionRequestBody }>(
			'/user/deletion-request',
			{
				schema: {
					body: deletionRequestBodySchema
				}
			},
			async (req, res) => {
				const user = req.authUser!;
				if (!getConfBoolean('SELF_DATA_DELETION_REQUEST_ALLOWED')) {
					return forbidden('站点当前未开放自助删除账号请求', res);
				}

				if (!user.password || !(await verifyPassword(req.body.password, user.password))) {
					return illegalArgument('密码不正确', res);
				}

				if (user.deletion_requested_at) {
					return toPublicUser(user);
				}

				const updated = await updateUser(db, user.email, {
					deletion_requested_at: new Date(),
					updated_at: new Date()
				});
				return toPublicUser(updated);
			}
		);

		app.delete('/user/deletion-request', async (req, res) => {
			const user = req.authUser!;
			if (!user.deletion_requested_at) {
				return toPublicUser(user);
			}

			const updated = await updateUser(db, user.email, {
				deletion_requested_at: null,
				updated_at: new Date()
			});
			return toPublicUser(updated);
		});
	}
} satisfies ApiHandler;
