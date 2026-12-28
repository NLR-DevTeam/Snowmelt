import { singleProfileParamsSchema } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { db } from '../../../db/connection.ts';
import { getUserProfile, queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { queryFullProfile } from '../../../utils/mojang-api.ts';
import { toSignedUUID } from '../../../utils/uuid.ts';

interface SingleProfileParams {
	uuid: string;
}

export default {
	fastifyRegistrar: app => {
		app.get(
			'/yggdrasil/sessionserver/session/minecraft/profile/:uuid',
			{
				schema: {
					params: singleProfileParamsSchema
				}
			},
			async (req, res) => {
				const { uuid } = req.params as SingleProfileParams;
				const user = await queryUser(db, { profile_uuid: toSignedUUID(uuid) });
				if (!user) {
					if (!getConfBoolean('MOJANG_FALLBACK_ENABLED')) {
						return res.code(204).send();
					}

					const officialProfile = await queryFullProfile(uuid);
					if (!officialProfile) {
						return res.code(204).send();
					}

					return officialProfile;
				}

				return await getUserProfile(user);
			}
		);
	}
} satisfies ApiHandler;
