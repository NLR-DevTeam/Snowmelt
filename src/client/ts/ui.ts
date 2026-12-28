import { Snackbar } from 'sober/snackbar';
import { apiRequest, getCurrentUser, getSiteConfig, type SiteConfig, type User } from './api';
import { PAGE_URLS, PLAYER_NAME_PATTERN, type PageKey } from './constants';
import { createPhosphorIcon } from './phosphor-icons';

export type AlertType = 'info' | 'success' | 'warning' | 'error';

export interface SoberDialogElement extends HTMLElement {
	showed: boolean;
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
	const element = document.getElementById(id);
	if (!element) {
		throw new Error(`页面缺少元素 #${id}`);
	}

	return element as T;
}

export function errorMessage(error: unknown) {
	return error instanceof Error ? error.message : '发生未知错误，请稍后重试';
}

export function validateEmailFormat(email: string) {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePlayerName(name: string) {
	return PLAYER_NAME_PATTERN.test(name);
}

export function setFieldError(input: HTMLInputElement | HTMLSelectElement, errorElement: HTMLElement, message?: string) {
	if (message) {
		input.setAttribute('aria-invalid', 'true');
		errorElement.textContent = message;
		errorElement.hidden = false;
		return;
	}

	input.removeAttribute('aria-invalid');
	errorElement.textContent = '';
	errorElement.hidden = true;
}

function animateAlertIn(element: HTMLElement) {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		return;
	}

	const style = getComputedStyle(element);
	const targetHeight = element.getBoundingClientRect().height;
	if (!targetHeight) {
		return;
	}

	const parent = element.parentElement;
	const parentStyle = parent ? getComputedStyle(parent) : null;
	const gap = parentStyle && parentStyle.display.includes('flex') && parentStyle.flexDirection === 'column'
		? Number.parseFloat(parentStyle.rowGap)
		: 0;

	element.animate(
		[
			{
				height: '0px',
				minHeight: '0px',
				paddingTop: '0px',
				paddingBottom: '0px',
				marginBottom: `${Number.isFinite(gap) ? -gap : 0}px`,
				overflow: 'hidden'
			},
			{
				height: `${targetHeight}px`,
				minHeight: style.minHeight,
				paddingTop: style.paddingTop,
				paddingBottom: style.paddingBottom,
				marginBottom: style.marginBottom,
				overflow: 'hidden'
			}
		],
		{
			duration: 220,
			easing: 'cubic-bezier(0.2, 0, 0, 1)'
		}
	);
}

export function setAlert(element: HTMLElement, type: AlertType, message: string) {
	const wasHidden = element.hidden;
	element.setAttribute('type', type);
	element.setAttribute('role', type === 'error' ? 'alert' : 'status');
	element.textContent = message;
	element.hidden = false;
	if (wasHidden) {
		animateAlertIn(element);
	}
}

export function clearAlert(element: HTMLElement) {
	element.hidden = true;
	element.textContent = '';
	element.removeAttribute('role');
}

export function showSnackbar(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
	Snackbar.builder({ text: message, type, duration: 3200 });
}

export function setButtonBusy(button: HTMLElement & { disabled: boolean }, busy: boolean, busyText = '处理中…') {
	if (busy) {
		if (!button.dataset.idleText) {
			button.dataset.idleText = button.textContent ?? '';
		}

		button.disabled = true;
		button.setAttribute('aria-busy', 'true');
		button.textContent = busyText;
		return;
	}

	button.disabled = false;
	button.removeAttribute('aria-busy');
	if (button.dataset.idleText) {
		button.textContent = button.dataset.idleText;
		delete button.dataset.idleText;
	}
}

export function bindChoiceRow(row: HTMLElement, control: HTMLElement) {
	row.addEventListener('click', event => {
		const target = event.target as Node | null;
		if (target && (target === control || control.contains(target))) {
			return;
		}

		if (
			control.hasAttribute('disabled') ||
			control.getAttribute('aria-disabled') === 'true' ||
			(control as HTMLElement & { disabled?: boolean }).disabled === true
		) {
			return;
		}

		control.click();
	});
}

export function formatDateTime(value: string | Date | null | undefined) {
	if (!value) {
		return '未记录';
	}

	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) {
		return '未知时间';
	}

	return new Intl.DateTimeFormat('zh-CN', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	}).format(date);
}

export function setSiteName(name: string) {
	document.querySelectorAll<HTMLElement>('[data-site-name]').forEach(element => {
		element.textContent = name;
	});
}

const SITE_FAVICON_ID = 'site-favicon';

export function applySiteFavicon(url: string | null | undefined) {
	const existing = document.getElementById(SITE_FAVICON_ID) as HTMLLinkElement | null;
	const value = (url ?? '').trim();
	const valid = value !== '' && (/^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value));
	if (!valid) {
		existing?.remove();
		return;
	}

	const link = existing ?? document.createElement('link');
	link.id = SITE_FAVICON_ID;
	link.rel = 'icon';
	link.setAttribute('href', value);
	if (!existing) {
		document.head.appendChild(link);
	}
}

export function setupNavigation(current: PageKey, user: User | null) {
	const nav = document.getElementById('site-nav');
	if (!nav) {
		return;
	}

	nav.replaceChildren();
	const addLink = (page: PageKey, label: string) => {
		const link = document.createElement('a');
		link.href = PAGE_URLS[page];
		link.className = 'nav-link';
		link.textContent = label;
		const isCurrentPage = current === page;
		if (isCurrentPage) {
			link.setAttribute('aria-current', 'page');
		}

		link.addEventListener('click', event => {
			if (isCurrentPage || new URL(link.href, location.href).pathname === location.pathname) {
				event.preventDefault();
			}
		});

		nav.appendChild(link);
	};

	if (!user) {
		return;
	}

	addLink('account', '账号资料');
	if (user.isAdmin) {
		addLink('admin', '管理后台');
	}

	const logoutButton = document.createElement('s-icon-button') as HTMLElement & { disabled: boolean };
	logoutButton.className = 'nav-logout';
	logoutButton.setAttribute('aria-label', '退出登录');
	logoutButton.title = '退出登录';
	logoutButton.append(createPhosphorIcon('sign-out', { 'aria-hidden': 'true' }));
	logoutButton.addEventListener('click', async () => {
		const confirmed = await openConfirmDialog({
			title: '退出登录',
			message: '确定要退出当前账号吗？',
			confirmText: '退出登录'
		});
		if (!confirmed) {
			return;
		}

		logoutButton.disabled = true;
		try {
			await apiRequest('/api/auth/logout', { method: 'POST' });
			location.assign(PAGE_URLS.login);
		} catch (error) {
			logoutButton.disabled = false;
			await openAlertDialog({ title: '退出登录失败', message: errorMessage(error) });
		}
	});
	nav.appendChild(logoutButton);
}

export function initShell(current: PageKey, user: User | null, config: SiteConfig | null) {
	if (config) {
		setSiteName(config.name || 'Snowmelt');
	}

	setupNavigation(current, user);
}

export async function loadSiteState() {
	const config = await getSiteConfig();
	applySiteFavicon(config.faviconUrl);
	const user = config.hasAdmin ? await getCurrentUser() : null;
	return { config, user };
}

let dialogCounter = 0;

function buildDialog(title: string, message: string) {
	const dialog = document.createElement('s-dialog') as SoberDialogElement;
	const titleId = `dialog-title-${++dialogCounter}`;
	const messageId = `dialog-message-${dialogCounter}`;
	dialog.setAttribute('aria-labelledby', titleId);
	dialog.setAttribute('aria-describedby', messageId);

	const heading = document.createElement('h2');
	heading.id = titleId;
	heading.slot = 'headline';
	heading.className = 'dialog-headline';
	heading.textContent = title;

	const content = document.createElement('div');
	content.className = 'dialog-content';
	const text = document.createElement('p');
	text.id = messageId;
	text.className = 'dialog-text';
	text.textContent = message;
	const actions = document.createElement('div');
	actions.className = 'dialog-actions';
	content.append(text, actions);
	dialog.append(heading, content);
	return { dialog, actions };
}

function appendDialog(dialog: SoberDialogElement) {
	const container = document.querySelector('s-page') ?? document.body;
	container.appendChild(dialog);
	dialog.showed = true;
}

export function openAlertDialog({
	title,
	message,
	buttonText = '关闭'
}: {
	title: string;
	message: string;
	buttonText?: string;
}) {
	const { promise, resolve } = Promise.withResolvers<void>();
	const { dialog, actions } = buildDialog(title, message);
	const button = document.createElement('s-button');
	button.setAttribute('type', 'filled');
	button.textContent = buttonText;
	button.addEventListener('click', () => {
		dialog.showed = false;
	});
	actions.appendChild(button);
	dialog.addEventListener('closed', () => {
		dialog.remove();
		resolve();
	});
	appendDialog(dialog);
	button.focus();
	return promise;
}

export function openConfirmDialog({
	title,
	message,
	confirmText,
	cancelText = '取消',
	danger = false
}: {
	title: string;
	message: string;
	confirmText: string;
	cancelText?: string;
	danger?: boolean;
}) {
	const { promise, resolve } = Promise.withResolvers<boolean>();
	const { dialog, actions } = buildDialog(title, message);
	let confirmed = false;
	const cancelButton = document.createElement('s-button');
	cancelButton.setAttribute('type', 'text');
	cancelButton.textContent = cancelText;
	cancelButton.addEventListener('click', () => {
		dialog.showed = false;
	});
	const confirmButton = document.createElement('s-button');
	confirmButton.setAttribute('type', 'text');
	confirmButton.className = danger ? 'danger-button' : '';
	confirmButton.textContent = confirmText;
	confirmButton.addEventListener('click', () => {
		confirmed = true;
		dialog.showed = false;
	});
	actions.append(cancelButton, confirmButton);
	dialog.addEventListener('closed', () => {
		dialog.remove();
		resolve(confirmed);
	});
	appendDialog(dialog);
	cancelButton.focus();
	return promise;
}
