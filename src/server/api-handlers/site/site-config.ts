import { getConfBoolean, getConfDuration, getConfString } from '../../config/getter.ts';
import { db } from '../../db/connection.ts';
import { hasAdmin } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { getRegistrationEmailSuffixes } from '../../utils/site/email-suffix.ts';
import { getFaviconUrl } from '../../utils/site/site-favicon.ts';

export default {
	fastifyRegistrar: app => {
		app.get('/site-config', async () => {
			return {
				name: getConfString('APP_NAME'),
				url: getConfString('APP_URL'),
				faviconUrl: getFaviconUrl(),
				hasAdmin: await hasAdmin(db),
				selfRegistrationAllowed: getConfBoolean('SELF_REGISTRATION_ALLOWED'),
				selfRegistrationEmailSuffixes: getRegistrationEmailSuffixes(),
				selfSkinChangeAllowed: getConfBoolean('SELF_SKIN_CHANGE_ALLOWED'),
				selfNameChangeAllowed: getConfBoolean('SELF_NAME_CHANGE_ALLOWED'),
				selfNameChangeInterval: getConfDuration('SELF_NAME_CHANGE_INTERVAL'),
				selfNameChangeAllowDuplicate: getConfBoolean('SELF_NAME_CHANGE_ALLOW_DUPLICATE'),
				selfDataDeletionRequestAllowed: getConfBoolean('SELF_DATA_DELETION_REQUEST_ALLOWED')
			};
		});
	}
} satisfies ApiHandler;
