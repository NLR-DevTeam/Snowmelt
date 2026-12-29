import { signoutBodySchema, type SignoutBody } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { revokeAllTokenFrom } from '../../../db/table/access-tokens.ts';
import { queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { invalidCredentials } from '../../../utils/errors/api-error.ts';
import { verifyPassword } from '../../../utils/auth/password.ts';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: SignoutBody }>(
			'/yggdrasil/authserver/signout',
			{
				schema: {
					body: signoutBodySchema
				},
				config: {
					rateLimit: {
						keyGenerator(req) {
							const body = req.body;
							if (body && typeof body === 'object' && 'username' in body) {
								const username = body.username;
								if (typeof username === 'string' && username) {
									return username;
								}
							}

							return req.ip;
						},
						max: 3,
						timeWindow: '1m',
						errorResponseBuilder: () => invalidCredentials()
					}
				}
			},
			async (req, res) => {
				const body = req.body;
				const targetUser = await queryUser(db, { email: body.username });
				if (!targetUser || targetUser.suspended || !(await verifyPassword(body.password, targetUser.password!))) {
					return invalidCredentials(res);
				}

				await revokeAllTokenFrom(db, targetUser.email);
				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
