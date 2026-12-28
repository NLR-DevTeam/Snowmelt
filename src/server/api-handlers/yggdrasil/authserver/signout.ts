import { signoutBodySchema } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { revokeAllTokenFrom } from '../../../db/table/access-tokens.ts';
import { queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { invalidCredentials } from '../../../utils/api-error.ts';
import { verifyPassword } from '../../../utils/password.ts';

interface SignoutBody {
	username: string;
	password: string;
}

export default {
	fastifyRegistrar: app => {
		app.post(
			'/yggdrasil/authserver/signout',
			{
				schema: {
					body: signoutBodySchema
				},
				config: {
					rateLimit: {
						keyGenerator(req) {
							return (req.body as SignoutBody).username || req.ip;
						},
						max: 3,
						timeWindow: '1m',
						errorResponseBuilder: () => invalidCredentials()
					}
				}
			},
			async (req, res) => {
				const body = req.body as SignoutBody;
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
