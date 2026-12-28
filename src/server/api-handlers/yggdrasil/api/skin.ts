import { skinParamsSchema } from '../../../api-schema.ts';
import { type ApiHandler } from '../../../types.ts';
import { readCache } from '../../../utils/skin-cache.ts';

interface SkinParams {
	sha: string;
}

export default {
	fastifyRegistrar: app => {
		app.get(
			'/yggdrasil/api/skin/:sha',
			{
				schema: {
					params: skinParamsSchema
				}
			},
			async (req, res) => {
				const { sha } = req.params as SkinParams;
				const skin = await readCache(sha);
				if (!skin) {
					return res.code(404).send({ error: 'Skin not found.' });
				}

				return res.type('image/png').send(Buffer.from(skin.imageB64, 'base64'));
			}
		);
	}
} satisfies ApiHandler;
