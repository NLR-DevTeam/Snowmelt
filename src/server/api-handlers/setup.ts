import { setupBodySchema } from '../api-schema.ts';
import { db } from '../db/connection.ts';
import { hasAdmin, insertUser, queryUser, toPublicUser } from '../db/table/users.ts';
import type { ApiHandler } from '../types.ts';
import { conflict, illegalArgument } from '../utils/api-error.ts';
import { setAuthCookie } from '../utils/auth.ts';
import { isUniqueViolation } from '../utils/db-error.ts';
import { hashPassword } from '../utils/password.ts';
import { readSiteSettings, saveSiteSettings, type SiteSettingsBody } from '../utils/site-settings.ts';

interface SetupBody extends SiteSettingsBody {
	email: string;
	password: string;
}

export default {
	fastifyRegistrar: app => {
		app.get('/setup', async (_req, res) => {
			if (await hasAdmin(db)) {
				return conflict('站点已完成初始化，请直接登录', res);
			}

			return readSiteSettings();
		});

		app.post<{ Body: SetupBody }>(
			'/setup',
			{
				schema: {
					body: setupBodySchema
				},
				config: {
					rateLimit: {
						max: 5,
						timeWindow: '1m',
						errorResponseBuilder: () => ({
							error: 'TooManyRequests',
							errorMessage: '请求过于频繁，请稍后再试'
						})
					}
				}
			},
			async (req, res) => {
				if (await hasAdmin(db)) {
					return conflict('站点已完成初始化，请直接登录', res);
				}

				const body = req.body;
				const email = body.email.trim().toLowerCase();
				const existing = await queryUser(db, { email });
				if (existing) {
					return conflict('该邮箱已注册', res);
				}

				const saved = await saveSiteSettings(body);
				if (!saved.ok) {
					return illegalArgument(saved.errorMessage, res);
				}

				try {
					const user = await insertUser(db, {
						email,
						password: await hashPassword(body.password),
						is_admin: true,
						profile_name: null,
						profile_uuid: null
					});
					await setAuthCookie(res, user.email, user.session_version);
					return toPublicUser(user);
				} catch (error) {
					if (isUniqueViolation(error)) {
						return conflict('该邮箱已注册', res);
					}

					throw error;
				}
			}
		);
	}
} satisfies ApiHandler;
