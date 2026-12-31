import { singleProfileParamsSchema, type SingleProfileParams } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { EXTERNAL_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW } from '../../../config/rate-limit.ts';
import { db } from '../../../db/connection.ts';
import { getUserProfile, queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { queryFullProfile } from '../../../utils/minecraft/mojang-api.ts';
import { toSignedUUID } from '../../../utils/minecraft/uuid.ts';

export default {
	fastifyRegistrar: app => {
		app.get<{ Params: SingleProfileParams }>(
			'/yggdrasil/sessionserver/session/minecraft/profile/:uuid',
			{
				schema: {
					params: singleProfileParamsSchema
				},
				config: {
					rateLimit: {
						max: EXTERNAL_RATE_LIMIT_MAX,
						timeWindow: RATE_LIMIT_WINDOW
					}
				}
			},
			async (req, res) => {
				const { uuid } = req.params;
				const user = await queryUser(db, { profile_uuid: toSignedUUID(uuid) });
				if (user) {
					if (user.suspended || !user.email_verified) {
						return res.code(204).send();
					}

					return await getUserProfile(user);
				}

				if (!getConfBoolean('MOJANG_FALLBACK_ENABLED')) {
					return res.code(204).send();
				}

				const officialProfile = await queryFullProfile(uuid);
				if (!officialProfile) {
					return res.code(204).send();
				}

				return officialProfile;
			}
		);
	}
} satisfies ApiHandler;
