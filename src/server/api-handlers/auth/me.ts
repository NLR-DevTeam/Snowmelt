import { toPublicUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';

export default {
	privillege: 'user',
	fastifyRegistrar: app => {
		app.get('/auth/me', async req => toPublicUser(req.authUser!));
	}
} satisfies ApiHandler;
