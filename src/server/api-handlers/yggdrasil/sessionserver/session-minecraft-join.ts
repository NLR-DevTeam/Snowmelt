import { joinBodySchema } from '../../../api-schema.ts';
import { sessions } from '../../../data.ts';
import { db } from '../../../db/connection.ts';
import { queryToken } from '../../../db/table/access-tokens.ts';
import { isPlayerAllowed } from '../../../db/table/player-access.ts';
import { queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { accessDenied, invalidToken } from '../../../utils/api-error.ts';
import { toSignedUUID } from '../../../utils/uuid.ts';

interface JoinBody {
	accessToken: string;
	selectedProfile: string;
	serverId: string;
}

export default {
	fastifyRegistrar: app => {
		app.post(
			'/yggdrasil/sessionserver/session/minecraft/join',
			{
				schema: {
					body: joinBodySchema
				}
			},
			async (req, res) => {
				const body = req.body as JoinBody;
				const selectedProfile = toSignedUUID(body.selectedProfile);

				const targetToken = await queryToken(db, body.accessToken);
				if (!targetToken) {
					return invalidToken(res);
				}

				const user = await queryUser(db, { email: targetToken.user });
				if (!user || user.suspended || user.profile_uuid != selectedProfile) {
					return invalidToken(res);
				}

				const access = await isPlayerAllowed(db, 'snowmelt', user.email);
				if (!access.allowed) {
					return accessDenied(res);
				}

				sessions.set(`id=${body.serverId}&user=${user.profile_name}`, user.email);
				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
