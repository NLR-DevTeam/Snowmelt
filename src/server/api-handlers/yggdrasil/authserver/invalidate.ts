import { invalidateBodySchema, type InvalidateBody } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { queryToken, revokeToken } from '../../../db/table/access-tokens.ts';
import { type ApiHandler } from '../../../types.ts';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: InvalidateBody }>(
			'/yggdrasil/authserver/invalidate',
			{
				schema: {
					body: invalidateBodySchema
				}
			},
			async (req, res) => {
				const body = req.body;
				const targetToken = await queryToken(db, body.accessToken);
				if (targetToken) {
					await revokeToken(db, targetToken.token);
				}

				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
