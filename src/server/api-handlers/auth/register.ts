import { registerBodySchema } from '../../api-schema.ts';
import { getConfBoolean } from '../../config/getter.ts';
import { db } from '../../db/connection.ts';
import { insertUser, queryUser, toPublicUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { conflict, forbidden, illegalArgument } from '../../utils/api-error.ts';
import { setAuthCookie } from '../../utils/auth.ts';
import { isUniqueViolation } from '../../utils/db-error.ts';
import { getRegistrationEmailSuffixes, isEmailAllowedByRegistrationSuffixes } from '../../utils/email-suffix.ts';
import { hashPassword } from '../../utils/password.ts';

interface RegisterBody {
	email: string;
	password: string;
}

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: RegisterBody }>(
			'/auth/register',
			{
				schema: {
					body: registerBodySchema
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
				if (!getConfBoolean('SELF_REGISTRATION_ALLOWED')) {
					return forbidden('站点当前未开放自助注册', res);
				}

				const body = req.body;
				const email = body.email.trim().toLowerCase();

				const suffixes = getRegistrationEmailSuffixes();
				if (!isEmailAllowedByRegistrationSuffixes(email, suffixes)) {
					return illegalArgument('该邮箱后缀不在站点允许的注册范围内', res);
				}

				const existing = await queryUser(db, { email });
				if (existing) {
					return conflict('该邮箱已注册', res);
				}

				try {
					const user = await insertUser(db, {
						email,
						password: await hashPassword(body.password),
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
