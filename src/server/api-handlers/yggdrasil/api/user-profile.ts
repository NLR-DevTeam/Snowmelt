import { userProfileParamsSchema, type UserProfileParams } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { RATE_LIMIT_WINDOW, SKIN_UPLOAD_RATE_LIMIT_MAX } from '../../../config/rate-limit.ts';
import { db } from '../../../db/connection.ts';
import { updateUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { invalidSkin, malformedRequest, skinChangeNotAllowed, unauthorized } from '../../../utils/errors/api-error.ts';
import { authorize } from '../../../utils/auth/bearer-token-validator.ts';
import { createCache } from '../../../utils/minecraft/skin-cache.ts';
import { isMultipartFileTooLarge, readSkinMultipart } from '../../../utils/minecraft/skin-upload.ts';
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
					rateLimit: {
						max: SKIN_UPLOAD_RATE_LIMIT_MAX,
						timeWindow: RATE_LIMIT_WINDOW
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

				let upload;
				try {
					upload = await readSkinMultipart(req);
				} catch (error) {
					if (isMultipartFileTooLarge(error)) {
						return malformedRequest(res);
					}

					throw error;
				}

				const { model, file } = upload;
				if ((model !== '' && model !== 'slim') || !file) {
					return malformedRequest(res);
				}

				const skin = await toValidatedSkin(file);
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
