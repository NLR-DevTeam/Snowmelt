import { profilesBodySchema, type ProfilesBody } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { db } from '../../../db/connection.ts';
import { queryUsersByNames } from '../../../db/table/users.ts';
import { type ApiHandler, type ProfileDetail } from '../../../types.ts';
import { queryDetailsByNames } from '../../../utils/minecraft/mojang-api.ts';

export default {
	fastifyRegistrar: app => {
		['/yggdrasil/api/profiles/minecraft', '/yggdrasil/minecraftservices/minecraft/profile/lookup/bulk/byname'].forEach(
			route => {
				app.post<{ Body: ProfilesBody }>(
					route,
					{
						schema: {
							body: profilesBodySchema
						}
					},
					async req => {
						const names = req.body;
						const result: ProfileDetail[] = [];

						const users = await queryUsersByNames(db, names);
						users.forEach(user => {
							result.push({
								name: user.profile_name!,
								id: user.profile_uuid!.replaceAll('-', '')
							});
						});

						const remaining = names.filter(name => !result.some(profile => profile.name == name));
						if (remaining.length > 0 && getConfBoolean('MOJANG_FALLBACK_ENABLED')) {
							const officialUsers = await queryDetailsByNames(remaining);
							officialUsers.forEach(user => result.push(user));
						}

						return result;
					}
				);
			}
		);
	}
} satisfies ApiHandler;
