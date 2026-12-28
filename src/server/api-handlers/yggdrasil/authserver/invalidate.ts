import { invalidateBodySchema } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { queryToken, revokeToken } from '../../../db/table/access-tokens.ts';
import { type ApiHandler } from '../../../types.ts';

interface InvalidateBody {
	accessToken: string;
}

export default {
	fastifyRegistrar: app => {
		app.post(
			'/yggdrasil/authserver/invalidate',
			{
				schema: {
					body: invalidateBodySchema
				}
			},
			async (req, res) => {
				const body = req.body as InvalidateBody;
				const targetToken = await queryToken(db, body.accessToken);
				if (targetToken) {
					await revokeToken(db, targetToken.token);
				}

				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
