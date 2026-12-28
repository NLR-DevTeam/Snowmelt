import { createScheme } from 'sober-theme';
import { THEME_COLOR } from './constants';

export async function applyTheme() {
	const page = document.querySelector('s-page');
	if (!page) {
		document.body.style.removeProperty('display');
		return;
	}

	page.setAttribute('theme', 'auto');
	await createScheme(THEME_COLOR, { page });
	document.body.style.removeProperty('display');
}
