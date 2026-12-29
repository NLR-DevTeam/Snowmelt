import { skinParamsSchema, type SkinParams } from '../../../api-schema.ts';
import { type ApiHandler } from '../../../types.ts';
import { readCache } from '../../../utils/minecraft/skin-cache.ts';

export default {
	fastifyRegistrar: app => {
		app.get<{ Params: SkinParams }>(
			'/yggdrasil/api/skin/:sha',
			{
				schema: {
					params: skinParamsSchema
				}
			},
			async (req, res) => {
				const { sha } = req.params;
				const skin = await readCache(sha);
				if (!skin) {
					return res.code(404).send({ error: 'Skin not found.' });
				}

				return res.type('image/png').send(Buffer.from(skin.imageB64, 'base64'));
			}
		);
	}
} satisfies ApiHandler;
