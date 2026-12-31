import { authenticateBodySchema, type AuthenticateBody } from '../../../api-schema.ts';
import { db } from '../../../db/connection.ts';
import { insertToken } from '../../../db/table/access-tokens.ts';
import { isPlayerAllowed } from '../../../db/table/player-access.ts';
import { getUserInfo, getUserProfile, queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { accessDenied, invalidCredentials, noProfile } from '../../../utils/errors/api-error.ts';
import { verifyPassword } from '../../../utils/auth/password.ts';
import { randomAccessToken, randomClientToken } from '../../../utils/auth/token-generator.ts';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: AuthenticateBody }>(
			'/yggdrasil/authserver/authenticate',
			{
				schema: {
					body: authenticateBodySchema
				},
				config: {
					rateLimit: {
						max: 3,
						timeWindow: '1m',
						errorResponseBuilder: () => invalidCredentials()
					}
				}
			},
			async (req, res) => {
				const body = req.body;
				const username = body.username.trim().toLowerCase();
				const targetUser = await queryUser(db, { email: username });
				if (
					!targetUser ||
					targetUser.suspended ||
					!targetUser.email_verified ||
					!targetUser.password ||
					!(await verifyPassword(body.password, targetUser.password))
				) {
					return invalidCredentials(res);
				}

				if (targetUser.must_change_password) {
					return res.code(403).send({
						error: 'ForbiddenOperationException',
						errorMessage: '请先登录网站修改初始密码'
					});
				}

				const access = await isPlayerAllowed(db, 'snowmelt', targetUser.email);
				if (!access.allowed) {
					return accessDenied(res);
				}

				if (!targetUser.profile_uuid) {
					return noProfile(res);
				}

				const accessToken = randomAccessToken();
				const clientToken = body.clientToken?.substring(0, 255) || randomClientToken();
				await insertToken(db, { token: accessToken, user: targetUser.email, clientToken });
				const userProfile = await getUserProfile(targetUser);

				return {
					accessToken,
					clientToken,
					availableProfiles: [userProfile],
					selectedProfile: userProfile,
					user: body.requestUser ? getUserInfo(targetUser) : undefined
				};
			}
		);
	}
} satisfies ApiHandler;
