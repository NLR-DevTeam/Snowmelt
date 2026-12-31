export const THEME_COLOR = '#afc6ff';
export const PLAYER_NAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export const PAGE_URLS = {
	boot: '/',
	login: '/login',
	register: '/register',
	verifyEmail: '/verify-email',
	forgotPassword: '/forgot-password',
	setup: '/setup',
	account: '/account',
	admin: '/admin'
} as const;

export type PageKey = keyof typeof PAGE_URLS;
