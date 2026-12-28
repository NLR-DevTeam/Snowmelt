import {
	adminCreateUserBodySchema,
	adminUpdateUserBodySchema,
	adminUserParamsSchema,
	adminUsersQuerySchema
} from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import { revokeAllTokenFrom } from '../../db/table/access-tokens.ts';
import {
	insertUser,
	listUsersPage,
	queryUser,
	removeUser,
	toPublicUser,
	updateUser,
	type UserListFilter,
	type UserListOrder,
	type UserListSort,
	type UserUpdateable
} from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { conflict, illegalArgument, notFound } from '../../utils/api-error.ts';
import { isUniqueViolation } from '../../utils/db-error.ts';
import { generateStrongPassword, hashPassword } from '../../utils/password.ts';
import { checkProfileNameAvailable } from '../../utils/profile-name.ts';
import { offlinePlayerUUID } from '../../utils/uuid.ts';

interface AdminUserParams {
	email: string;
}

interface AdminCreateUserBody {
	email: string;
	profileName?: string;
}

interface AdminUsersQuery {
	page?: number;
	pageSize?: number;
	sort?: UserListSort;
	order?: UserListOrder;
	query?: string;
	filter?: UserListFilter;
}

interface AdminUpdateUserBody {
	profileName?: string;
	password?: string;
	isAdmin?: boolean;
	suspended?: boolean;
	dismissDeletionRequest?: boolean;
}

function readEmailParam(value: string) {
	try {
		return decodeURIComponent(value).trim().toLowerCase();
	} catch {
		return value.trim().toLowerCase();
	}
}

export default {
	privillege: 'admin',
	fastifyRegistrar: app => {
		app.get<{ Querystring: AdminUsersQuery }>(
			'/admin/users',
			{
				schema: {
					querystring: adminUsersQuerySchema
				}
			},
			async req => {
				const result = await listUsersPage(db, {
					page: req.query.page ?? 1,
					pageSize: req.query.pageSize ?? 20,
					sort: req.query.sort ?? 'uid',
					order: req.query.order ?? 'desc',
					query: req.query.query ?? '',
					filter: req.query.filter ?? 'all'
				});
				return {
					users: result.users.map(toPublicUser),
					total: result.total,
					filteredTotal: result.filteredTotal,
					page: result.page,
					pageSize: result.pageSize
				};
			}
		);

		app.post<{ Body: AdminCreateUserBody }>(
			'/admin/users',
			{
				schema: {
					body: adminCreateUserBodySchema
				}
			},
			async (req, res) => {
				const email = req.body.email.trim().toLowerCase();
				const existing = await queryUser(db, { email });
				if (existing) {
					return conflict('该邮箱已注册', res);
				}

				const profileName = (req.body.profileName ?? '').trim();
				let profileUuid: string | null = null;
				if (profileName) {
					const nameError = await checkProfileNameAvailable(profileName, email);
					if (nameError) {
						return illegalArgument(nameError, res);
					}

					profileUuid = offlinePlayerUUID(profileName);
				}

				const generatedPassword = generateStrongPassword();
				try {
					const user = await insertUser(db, {
						email,
						password: await hashPassword(generatedPassword),
						profile_name: profileName || null,
						profile_uuid: profileUuid,
						must_change_password: true
					});
					return { ...toPublicUser(user), generatedPassword };
				} catch (error) {
					if (isUniqueViolation(error)) {
						return conflict('该邮箱已注册或玩家名已被占用', res);
					}

					throw error;
				}
			}
		);

		app.patch<{ Params: AdminUserParams; Body: AdminUpdateUserBody }>(
			'/admin/users/:email',
			{
				schema: {
					params: adminUserParamsSchema,
					body: adminUpdateUserBodySchema
				}
			},
			async (req, res) => {
				const adminUser = req.authUser!;
				const email = readEmailParam(req.params.email);
				const target = await queryUser(db, { email });
				if (!target) {
					return notFound('用户不存在', res);
				}

				const body = req.body;
				if (Object.keys(body).length === 0) {
					return illegalArgument('没有可更新的字段', res);
				}

				const isSelf = target.email === adminUser.email;
				const patch: UserUpdateable = { updated_at: new Date() };
				let changed = false;
				let revokeTokens = false;

				if (body.isAdmin !== undefined && body.isAdmin !== target.is_admin) {
					if (isSelf && !body.isAdmin) {
						return illegalArgument('不能取消自己的管理员权限', res);
					}

					patch.is_admin = body.isAdmin;
					changed = true;
				}

				if (body.suspended !== undefined && body.suspended !== target.suspended) {
					if (isSelf && body.suspended) {
						return illegalArgument('不能暂停自己的账号', res);
					}

					patch.suspended = body.suspended;
					changed = true;
				}

				if (body.profileName !== undefined) {
					const name = body.profileName.trim();
					if (!name) {
						if (!target.is_admin) {
							return illegalArgument('玩家名不能为空', res);
						}

						if (target.profile_name !== null || target.profile_uuid !== null) {
							patch.profile_name = null;
							patch.profile_uuid = null;
							patch.name_changed_at = new Date();
							changed = true;
						}
					} else if (name !== target.profile_name) {
						const nameError = await checkProfileNameAvailable(name, target.email);
						if (nameError) {
							return illegalArgument(nameError, res);
						}

						patch.profile_name = name;
						patch.profile_uuid = offlinePlayerUUID(name);
						patch.name_changed_at = new Date();
						changed = true;
					}
				}

				if (body.password !== undefined) {
					patch.password = await hashPassword(body.password);
					patch.session_version = target.session_version + 1;
					revokeTokens = true;
					changed = true;
				}

				if (body.dismissDeletionRequest === true && target.deletion_requested_at !== null) {
					patch.deletion_requested_at = null;
					changed = true;
				}

				if (!changed) {
					return toPublicUser(target);
				}

				try {
					const updated = await updateUser(db, target.email, patch);
					if (revokeTokens) {
						await revokeAllTokenFrom(db, target.email);
					}

					return toPublicUser(updated);
				} catch (error) {
					if (isUniqueViolation(error)) {
						return conflict('该玩家名已被占用，请更换后重试', res);
					}

					throw error;
				}
			}
		);

		app.delete<{ Params: AdminUserParams }>(
			'/admin/users/:email',
			{
				schema: {
					params: adminUserParamsSchema
				}
			},
			async (req, res) => {
				const adminUser = req.authUser!;
				const email = readEmailParam(req.params.email);
				const target = await queryUser(db, { email });
				if (!target) {
					return notFound('用户不存在', res);
				}

				if (target.email === adminUser.email) {
					return illegalArgument('不能删除自己的账号', res);
				}

				await removeUser(db, target.email);
				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
