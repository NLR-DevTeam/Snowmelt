import { hasJoinedQuerySchema, type HasJoinedQuery } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { EXTERNAL_RATE_LIMIT_MAX, RATE_LIMIT_WINDOW } from '../../../config/rate-limit.ts';
import { getSessionEmail, makeSessionKey } from '../../../data.ts';
import { db } from '../../../db/connection.ts';
import { isPlayerAllowed } from '../../../db/table/player-access.ts';
import { getUserProfile, queryUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { resolveMinecraftServiceUrl } from '../../../utils/minecraft/service-url.ts';
import { toSignedUUID } from '../../../utils/minecraft/uuid.ts';

export default {
	fastifyRegistrar: app => {
		app.get<{ Querystring: HasJoinedQuery }>(
			'/yggdrasil/sessionserver/session/minecraft/hasJoined',
			{
				schema: {
					querystring: hasJoinedQuerySchema
				},
				config: {
					rateLimit: {
						max: EXTERNAL_RATE_LIMIT_MAX,
						timeWindow: RATE_LIMIT_WINDOW
					}
				}
			},
			async (req, res) => {
				const query = req.query;
				const searched = await queryUser(db, { profile_name: query.username });
				if (!searched) {
					if (!getConfBoolean('MOJANG_FALLBACK_ENABLED')) {
						return res.code(204).send();
					}

					try {
						const resp = await fetch(
							resolveMinecraftServiceUrl(
								'sessionserver',
								'session/minecraft/hasJoined?username=' +
									encodeURIComponent(query.username) +
									'&serverId=' +
									encodeURIComponent(query.serverId)
							),
							{ signal: AbortSignal.timeout(8000) }
						);

						const code = resp.status;
						const contentType = resp.headers.get('content-type');
						const data = await resp.text();

						if (resp.ok) {
							let officialUuid = '';
							try {
								const profile = JSON.parse(data);
								if (profile && typeof profile.id === 'string') {
									const hex = profile.id.replaceAll('-', '').toLowerCase();
									if (/^[0-9a-f]{32}$/.test(hex)) {
										officialUuid = toSignedUUID(hex);
									}
								}
							} catch {
								officialUuid = '';
							}

							const access = await isPlayerAllowed(db, 'mojang', officialUuid);
							if (!access.allowed) {
								return res.code(204).send();
							}
						}

						return res
							.code(code)
							.type(contentType || 'application/json')
							.send(data);
					} catch (error) {
						console.warn('Failed to request official API', error);
						return res.code(204).send();
					}
				}

				const email = getSessionEmail(makeSessionKey(query.serverId, query.username));
				if (!email) {
					return res.code(204).send();
				}

				const user = await queryUser(db, { email });
				if (!user || user.suspended || !user.email_verified) {
					return res.code(204).send();
				}

				const access = await isPlayerAllowed(db, 'snowmelt', user.email);
				if (!access.allowed) {
					return res.code(204).send();
				}

				return await getUserProfile(user);
			}
		);
	}
} satisfies ApiHandler;
