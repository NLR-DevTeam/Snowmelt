import { refreshBodySchema } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { queryToken, updateToken } from '../../../db/table/access-tokens.ts';
import { isPlayerAllowed } from '../../../db/table/player-access.ts';
import { getUserInfo, getUserProfile, queryUser } from '../../../db/table/users.ts';
import { type ApiHandler, type GameProfile } from '../../../types.ts';
import { accessDenied, invalidProfile, invalidToken } from '../../../utils/api-error.ts';
import { randomAccessToken } from '../../../utils/token-generator.ts';

interface RefreshBody {
	accessToken: string;
	clientToken?: string;
	requestUser?: boolean;
	selectedProfile?: GameProfile;
}

export default {
	fastifyRegistrar: app => {
		app.post(
			'/yggdrasil/authserver/refresh',
			{
				schema: {
					body: refreshBodySchema
				}
			},
			async (req, res) => {
				const body = req.body as RefreshBody;
				const targetToken = await queryToken(db, body.accessToken);
				if (!targetToken || (body.clientToken && body.clientToken != targetToken.clientToken)) {
					return invalidToken(res);
				}

				const targetUser = await queryUser(db, { email: targetToken.user });
				if (!targetUser || targetUser.suspended) {
					return invalidToken(res);
				}

				const access = await isPlayerAllowed(db, 'snowmelt', targetUser.email);
				if (!access.allowed) {
					return accessDenied(res);
				}

				let selectedProfile: GameProfile | undefined;
				if (body.selectedProfile) {
					if (
						body.selectedProfile.id != targetUser.profile_uuid?.replaceAll('-', '') ||
						body.selectedProfile.name != targetUser.profile_name
					) {
						return invalidProfile(res);
					}

					selectedProfile = await getUserProfile(targetUser);
				}

				const newToken = randomAccessToken();
				await updateToken(db, body.accessToken, { token: newToken });

				return {
					accessToken: newToken,
					clientToken: targetToken.clientToken,
					selectedProfile,
					user: body.requestUser ? getUserInfo(targetUser) : undefined
				};
			}
		);
	}
} satisfies ApiHandler;
