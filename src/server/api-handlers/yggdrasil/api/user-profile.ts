import { userProfileParamsSchema, type UserProfileParams } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { db } from '../../../db/connection.ts';
import { updateUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { invalidSkin, malformedRequest, skinChangeNotAllowed, unauthorized } from '../../../utils/errors/api-error.ts';
import { authorize } from '../../../utils/auth/bearer-token-validator.ts';
import { createCache } from '../../../utils/minecraft/skin-cache.ts';
import { toValidatedSkin } from '../../../utils/minecraft/skin-validator.ts';

export default {
	fastifyRegistrar: app => {
		app.put<{ Params: UserProfileParams }>(
			'/yggdrasil/api/user/profile/:uuid/skin',
			{
				schema: {
					params: userProfileParamsSchema
				},
				config: {
					multipartOptions: {
						limits: { files: 1 }
					}
				}
			},
			async (req, res) => {
				const { uuid } = req.params;

				const result = await authorize(req, uuid);
				if (!result) {
					return unauthorized(res);
				}

				if (!getConfBoolean('SELF_SKIN_CHANGE_ALLOWED')) {
					return skinChangeNotAllowed(res);
				}

				if (!req.isMultipart()) {
					return malformedRequest(res);
				}

				const data: Record<string, unknown> = {};
				const fileData: Buffer[] = [];

				const parts = req.parts();
				for await (const part of parts) {
					if (part.type === 'file') {
						fileData.push(await part.toBuffer());
					} else {
						data[part.fieldname] = part.value;
					}
				}

				const model = typeof data.model === 'string' ? data.model : null;
				if ((model !== '' && model !== 'slim') || fileData.length === 0) {
					return malformedRequest(res);
				}

				const skin = await toValidatedSkin(fileData[0]);
				if (!skin) {
					return invalidSkin(res);
				}

				const variant = model === 'slim' ? 'slim' : 'classic';
				const hash = await createCache(skin, variant);
				await updateUser(db, result.user.email, {
					skin_hash: hash,
					skin_slim: variant === 'slim',
					updated_at: new Date()
				});

				return res.code(204).send();
			}
		);

		app.delete<{ Params: UserProfileParams }>(
			'/yggdrasil/api/user/profile/:uuid/skin',
			{
				schema: {
					params: userProfileParamsSchema
				}
			},
			async (req, res) => {
				const { uuid } = req.params;

				const result = await authorize(req, uuid);
				if (!result) {
					return unauthorized(res);
				}

				if (!getConfBoolean('SELF_SKIN_CHANGE_ALLOWED')) {
					return skinChangeNotAllowed(res);
				}

				await updateUser(db, result.user.email, {
					skin_hash: null,
					skin_slim: false,
					updated_at: new Date()
				});

				return res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
