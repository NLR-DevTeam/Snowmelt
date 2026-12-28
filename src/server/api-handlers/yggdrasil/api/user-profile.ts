import { userProfileParamsSchema } from '../../../api-schema.ts';
import { getConfBoolean } from '../../../config/getter.ts';
import { db } from '../../../db/connection.ts';
import { updateUser } from '../../../db/table/users.ts';
import { type ApiHandler } from '../../../types.ts';
import { invalidSkin, malformedRequest, skinChangeNotAllowed, unauthorized } from '../../../utils/api-error.ts';
import { authorize } from '../../../utils/bearer-token-validator.ts';
import { createCache } from '../../../utils/skin-cache.ts';
import { toValidatedSkin } from '../../../utils/skin-validator.ts';

interface UserProfileParams {
	uuid: string;
}

export default {
	fastifyRegistrar: app => {
		app.put(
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
				const { uuid } = req.params as UserProfileParams;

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

				const data: any = {};
				const fileData: Buffer[] = [];

				const parts = req.parts();
				for await (let part of parts) {
					if (part.type == 'file') {
						fileData.push(await part.toBuffer());
					} else {
						data[part.fieldname] = part.value;
					}
				}

				if (!['', 'slim'].includes(data.model) || !fileData.length) {
					return malformedRequest(res);
				}

				const skin = await toValidatedSkin(fileData[0]);
				if (!skin) {
					return invalidSkin(res);
				}

				const hash = await createCache(skin, data.model == 'slim' ? 'slim' : 'classic');
				await updateUser(db, result.user.email, {
					skin_hash: hash,
					skin_slim: data.model == 'slim',
					updated_at: new Date()
				});

				return res.code(204).send();
			}
		);

		app.delete(
			'/yggdrasil/api/user/profile/:uuid/skin',
			{
				schema: {
					params: userProfileParamsSchema
				}
			},
			async (req, res) => {
				const { uuid } = req.params as UserProfileParams;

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
