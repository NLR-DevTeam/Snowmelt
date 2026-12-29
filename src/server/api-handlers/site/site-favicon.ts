import type { ApiHandler } from '../../types.ts';
import { readFaviconFile } from '../../utils/site/site-favicon.ts';

export default {
	fastifyRegistrar: app => {
		app.get('/favicon', async (_req, res) => {
			const favicon = await readFaviconFile();
			if (!favicon) {
				return res.code(404).send();
			}

			res.header('Content-Type', favicon.contentType);
			res.header('X-Content-Type-Options', 'nosniff');
			res.header('Cache-Control', 'public, max-age=31536000, immutable');
			return res.send(favicon.buffer);
		});
	}
} satisfies ApiHandler;
