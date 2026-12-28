import { loginBodySchema } from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import { queryUser, toPublicUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { forbidden, unauthorizedMessage } from '../../utils/api-error.ts';
import { setAuthCookie } from '../../utils/auth.ts';
import { verifyPassword } from '../../utils/password.ts';

interface LoginBody {
	email: string;
	password: string;
}

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: LoginBody }>(
			'/auth/login',
			{
				schema: {
					body: loginBodySchema
				},
				config: {
					rateLimit: {
						max: 10,
						timeWindow: '1m',
						errorResponseBuilder: () => ({
							error: 'TooManyRequests',
							errorMessage: '登录尝试过于频繁，请稍后再试'
						})
					}
				}
			},
			async (req, res) => {
				const body = req.body;
				const email = body.email.trim().toLowerCase();
				const user = await queryUser(db, { email });
				if (!user || !user.password) {
					return unauthorizedMessage('邮箱或密码错误', res);
				}

				if (!(await verifyPassword(body.password, user.password))) {
					return unauthorizedMessage('邮箱或密码错误', res);
				}

				if (user.suspended) {
					return forbidden('账号已被暂停，请联系管理员', res);
				}

				await setAuthCookie(res, user.email, user.session_version);
				return toPublicUser(user);
			}
		);
	}
} satisfies ApiHandler;
