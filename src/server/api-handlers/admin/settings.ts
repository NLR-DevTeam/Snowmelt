import { adminSettingsBodySchema } from '../../api-schema.ts';
import type { ApiHandler } from '../../types.ts';
import { illegalArgument } from '../../utils/api-error.ts';
import {
	readSiteSettings,
	reloadSiteSettings,
	saveSiteSettings,
	type SiteSettingsBody
} from '../../utils/site-settings.ts';

interface AdminSettingsBody extends SiteSettingsBody {}

export default {
	privillege: 'admin',
	fastifyRegistrar: app => {
		app.get('/admin/settings', async () => readSiteSettings());

		app.put<{ Body: AdminSettingsBody }>(
			'/admin/settings',
			{
				schema: {
					body: adminSettingsBodySchema
				}
			},
			async (req, res) => {
				const saved = await saveSiteSettings(req.body);
				if (!saved.ok) {
					return illegalArgument(saved.errorMessage, res);
				}

				return readSiteSettings();
			}
		);

		app.post('/admin/settings/reload', async (_req, res) => {
			const result = await reloadSiteSettings();
			if (!result.ok) {
				return illegalArgument(result.errorMessage, res);
			}

			return result.settings;
		});
	}
} satisfies ApiHandler;
