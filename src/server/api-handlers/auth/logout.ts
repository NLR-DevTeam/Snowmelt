import type { ApiHandler } from '../../types.ts';
import { clearAuthCookie } from '../../utils/auth/auth.ts';

export default {
	fastifyRegistrar: app => {
		app.post('/auth/logout', async (_req, res) => {
			clearAuthCookie(res);
			res.code(204).send();
		});
	}
} satisfies ApiHandler;
