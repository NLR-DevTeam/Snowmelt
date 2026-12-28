import { validateBodySchema } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { queryToken } from '../../../db/table/access-tokens.ts';
import { queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { invalidToken } from '../../../utils/api-error.ts';

interface ValidateBody {
	accessToken: string;
	clientToken?: string;
}

export default {
	fastifyRegistrar: app => {
		app.post(
			'/yggdrasil/authserver/validate',
			{
				schema: {
					body: validateBodySchema
				}
			},
			async (req, res) => {
				const body = req.body as ValidateBody;
				const targetToken = await queryToken(db, body.accessToken);
				if (!targetToken || (body.clientToken && body.clientToken != targetToken.clientToken)) {
					return invalidToken(res);
				}

				const user = await queryUser(db, { email: targetToken.user });
				if (!user || user.suspended) {
					return invalidToken(res);
				}

				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
