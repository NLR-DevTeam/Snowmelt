import './sober-components';
import { PAGE_URLS } from './constants';
import { applyTheme } from './theme';
import { byId, errorMessage, initShell, loadSiteState, setAlert } from './ui';

async function enterSite() {
	byId('boot-status').hidden = false;
	byId('boot-error').hidden = true;

	try {
		const { config, user } = await loadSiteState();
		initShell('boot', user, config);

		if (!config.hasAdmin) {
			location.replace(PAGE_URLS.setup);
			return;
		}

		location.replace(user ? PAGE_URLS.account : PAGE_URLS.login);
	} catch (error) {
		byId('boot-status').hidden = true;
		byId('boot-error').hidden = false;
		setAlert(byId('boot-error-alert'), 'error', `无法检查站点状态：${errorMessage(error)}`);
	}
}

await applyTheme();
initShell('boot', null, null);
byId('boot-retry').addEventListener('click', () => {
	void enterSite();
});
await enterSite();
