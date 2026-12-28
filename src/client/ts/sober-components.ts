import 'sober/alert';
import 'sober/button';
import 'sober/checkbox';
import 'sober/dialog';
import 'sober/divider';
import 'sober/field';
import 'sober/icon-button';
import 'sober/page';
import 'sober/popup';
import 'sober/popup-menu';
import 'sober/radio-button';
import 'sober/ripple';
import 'sober/snackbar';
import 'sober/switch';
import 'sober/tab';
import 'sober/table';
import 'sober/text-field';
import 'sober/tooltip';
import { hydratePhosphorIcons } from './phosphor-icons';

const CONTROL_SELECTOR = 's-button, s-icon-button, s-checkbox, s-radio-button, s-switch, s-tab-item, s-popup-menu-item';

function syncControlState(element: HTMLElement) {
	const tag = element.tagName.toLowerCase();
	const disabled =
		element.hasAttribute('disabled') &&
		element.getAttribute('disabled') !== 'false';

	if (tag === 's-button' || tag === 's-icon-button') {
		element.setAttribute('role', 'button');
		if (disabled) {
			element.setAttribute('aria-disabled', 'true');
		} else {
			element.removeAttribute('aria-disabled');
		}
	} else if (tag === 's-checkbox') {
		element.setAttribute('role', 'checkbox');
		element.setAttribute('aria-checked', String((element as HTMLElement & { checked: boolean }).checked));
	} else if (tag === 's-radio-button') {
		element.setAttribute('role', 'radio');
		element.setAttribute('aria-checked', String((element as HTMLElement & { checked: boolean }).checked));
	} else if (tag === 's-switch') {
		element.setAttribute('role', 'switch');
		element.setAttribute('aria-checked', String((element as HTMLElement & { checked: boolean }).checked));
	} else if (tag === 's-tab-item') {
		element.setAttribute('role', 'tab');
		element.setAttribute('aria-selected', String(element.hasAttribute('selected')));
	} else if (tag === 's-popup-menu-item') {
		element.setAttribute('role', 'menuitem');
	}

	element.setAttribute('tabindex', disabled ? '-1' : '0');
}

function enhanceSoberControl(element: HTMLElement) {
	if (element.dataset.soberControl === 'true') {
		syncControlState(element);
		return;
	}

	element.dataset.soberControl = 'true';
	syncControlState(element);
	element.addEventListener('keydown', event => {
		if (event.key !== 'Enter' && event.key !== ' ') {
			return;
		}

		if (element.getAttribute('aria-disabled') === 'true') {
			return;
		}

		event.preventDefault();
		element.click();
	});
	if (element.tagName === 'S-TAB') {
		element.setAttribute('role', 'tablist');
	}
}

function enhanceSoberTree(root: ParentNode) {
	if (root instanceof HTMLElement && root.matches(CONTROL_SELECTOR)) {
		enhanceSoberControl(root);
	}

	root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR).forEach(enhanceSoberControl);
	root.querySelectorAll<HTMLElement>('s-tab').forEach(element => {
		element.setAttribute('role', 'tablist');
	});
}

hydratePhosphorIcons(document);
enhanceSoberTree(document);

new MutationObserver(mutations => {
	for (const mutation of mutations) {
		if (mutation.type === 'attributes' && mutation.target instanceof HTMLElement) {
			syncControlState(mutation.target);
			continue;
		}

		for (const node of mutation.addedNodes) {
			if (node instanceof HTMLElement) {
				enhanceSoberTree(node);
			}
		}
	}
}).observe(document.documentElement, {
	childList: true,
	subtree: true,
	attributes: true,
	attributeFilter: ['checked', 'selected', 'disabled']
});

document.addEventListener(
	'keydown',
	event => {
		if (event.key !== 'Escape') {
			return;
		}

		const openDialog = [...document.querySelectorAll<HTMLElement & { showed: boolean }>('s-dialog')]
			.reverse()
			.find(dialog => dialog.showed);
		if (!openDialog) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();
		openDialog.showed = false;
	},
	true
);
