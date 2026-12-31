import metadata from '../../package.json' with { type: 'json' };
import { getConfString } from '../../config/getter.ts';
import { signaturePubKeyStr } from '../../data.ts';
import type { ApiHandler } from '../../types.ts';

export default {
	fastifyRegistrar: app => {
		['/yggdrasil', '/yggdrasil/'].forEach(route => {
			app.get(route, () => {
				const appUrl = new URL(getConfString('APP_URL'));
				const normalizedUrl = appUrl.href.endsWith('/') ? appUrl.href : appUrl.href + '/';
				const registerUrl = new URL('register', normalizedUrl).toString();

				return {
					meta: {
						implementationName: 'Snowmelt',
						implementationVersion: metadata.version,
						serverName: getConfString('APP_NAME'),
						links: {
							homepage: normalizedUrl,
							register: registerUrl
						},
						'feature.non_email_login': false,
						'feature.legacy_skin_api': false,
						'feature.no_mojang_namespace': false,
						'feature.enable_mojang_anti_features': false,
						'feature.enable_profile_key': true,
						'feature.username_check': true
					},
					skinDomains: [appUrl.hostname],
					signaturePublickey: signaturePubKeyStr
				};
			});
		});
	}
} satisfies ApiHandler;
