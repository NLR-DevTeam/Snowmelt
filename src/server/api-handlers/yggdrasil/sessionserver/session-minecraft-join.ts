import { joinBodySchema, type JoinBody } from '../../../api-schema.ts';
import { makeSessionKey, setUserSession } from '../../../data.ts';
import { db } from '../../../db/connection.ts';
import { queryToken } from '../../../db/table/access-tokens.ts';
import { isPlayerAllowed } from '../../../db/table/player-access.ts';
import { queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { accessDenied, invalidToken } from '../../../utils/errors/api-error.ts';
import { toSignedUUID } from '../../../utils/minecraft/uuid.ts';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: JoinBody }>(
			'/yggdrasil/sessionserver/session/minecraft/join',
			{
				schema: {
					body: joinBodySchema
				}
			},
			async (req, res) => {
				const body = req.body;
				const selectedProfile = toSignedUUID(body.selectedProfile);

				const targetToken = await queryToken(db, body.accessToken);
				if (!targetToken) {
					return invalidToken(res);
				}

				const user = await queryUser(db, { email: targetToken.user });
				if (
					!user ||
					user.suspended ||
					!user.email_verified ||
					!user.profile_uuid ||
					!user.profile_name ||
					user.profile_uuid != selectedProfile
				) {
					return invalidToken(res);
				}

				const access = await isPlayerAllowed(db, 'snowmelt', user.email);
				if (!access.allowed) {
					return accessDenied(res);
				}

				setUserSession(user.email, makeSessionKey(body.serverId, user.profile_name));
				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
