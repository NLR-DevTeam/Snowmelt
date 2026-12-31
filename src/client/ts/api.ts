export interface SiteConfig {
	name: string;
	url: string;
	faviconUrl: string;
	hasAdmin: boolean;
	selfRegistrationAllowed: boolean;
	selfRegistrationEmailSuffixes: string[];
	selfSkinChangeAllowed: boolean;
	selfNameChangeAllowed: boolean;
	selfNameChangeInterval: number;
	selfNameChangeAllowDuplicate: boolean;
	selfDataDeletionRequestAllowed: boolean;
}

export interface User {
	uid: number;
	email: string;
	emailVerified: boolean;
	isAdmin: boolean;
	suspended: boolean;
	profileUuid: string | null;
	profileName: string | null;
	skinHash: string | null;
	skinUrl: string | null;
	skinSlim: boolean;
	mustChangePassword: boolean;
	createdAt: string;
	nameChangedAt: string | null;
	deletionRequestedAt: string | null;
}

export class ApiError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

function extractErrorMessage(data: unknown, status: number) {
	if (data && typeof data === 'object') {
		if ('errorMessage' in data && typeof data.errorMessage === 'string' && data.errorMessage) {
			return data.errorMessage;
		}

		if ('message' in data && typeof data.message === 'string' && data.message) {
			return data.message;
		}

		if ('error' in data && typeof data.error === 'string' && data.error) {
			return data.error;
		}
	}

	return `请求失败（HTTP ${status}）`;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
	let resp: Response;
	try {
		resp = await fetch(path, { credentials: 'same-origin', ...init });
	} catch {
		throw new ApiError(0, '无法连接到服务器，请检查网络或稍后重试');
	}

	if (resp.status === 204) {
		return undefined as T;
	}

	const text = await resp.text();
	let data: unknown = null;
	if (text) {
		try {
			data = JSON.parse(text);
		} catch {
			data = null;
		}
	}

	if (!resp.ok) {
		throw new ApiError(resp.status, extractErrorMessage(data, resp.status));
	}

	return data as T;
}

export function apiJson<T>(method: string, path: string, body: unknown) {
	return apiRequest<T>(path, {
		method,
		headers: {
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(body)
	});
}

export function apiForm<T>(method: string, path: string, formData: FormData) {
	return apiRequest<T>(path, { method, body: formData });
}

export interface SetupDefaults {
	appName: string;
	appUrl: string;
	faviconUrl: string;
	selfRegistrationAllowed: boolean;
	selfRegistrationEmailSuffixes: string;
	smtpHost: string;
	smtpPort: string;
	smtpTls: boolean;
	emailFromName: string;
	emailFromEmail: string;
	mojangFallbackEnabled: boolean;
	mojangFallbackCopyUuid: boolean;
	mojangFallbackRememberUuid: boolean;
	mojangSessionserverOverride: string;
	mojangMinecraftServicesOverride: string;
	mojangApiOverride: string;
	mineskinApiOverride: string;
	hasSmtpUsername: boolean;
	hasSmtpPassword: boolean;
	hasMineskinApiKey: boolean;
	trustProxy: boolean;
	pgHost: string;
	pgPort: string;
	pgUsername: string;
	pgDatabase: string;
	hasPgPassword: boolean;
	selfSkinChangeAllowed: boolean;
	selfNameChangeAllowed: boolean;
	selfNameChangeInterval: string;
	selfNameChangeAllowDuplicate: boolean;
	selfDataDeletionRequestAllowed: boolean;
}

export interface SiteSettingsPayload {
	appName: string;
	appUrl: string;
	faviconDataUrl?: string;
	removeFavicon?: boolean;
	selfRegistrationAllowed: boolean;
	selfRegistrationEmailSuffixes: string;
	smtpHost: string;
	smtpPort: string;
	smtpTls: boolean;
	smtpUsername: string;
	smtpPassword: string;
	emailFromName: string;
	emailFromEmail: string;
	mojangFallbackEnabled: boolean;
	mojangFallbackCopyUuid: boolean;
	mojangFallbackRememberUuid: boolean;
	mineskinApiKey: string;
	mojangSessionserverOverride: string;
	mojangMinecraftServicesOverride: string;
	mojangApiOverride: string;
	mineskinApiOverride: string;
	trustProxy?: boolean;
	pgHost?: string;
	pgPort?: string;
	pgUsername?: string;
	pgPassword?: string;
	pgDatabase?: string;
	selfSkinChangeAllowed?: boolean;
	selfNameChangeAllowed?: boolean;
	selfNameChangeInterval?: string;
	selfNameChangeAllowDuplicate?: boolean;
	selfDataDeletionRequestAllowed?: boolean;
}

export interface SetupPayload extends SiteSettingsPayload {
	email: string;
	password: string;
}

export interface AccessListEntry {
	id: string;
	listType: 'whitelist' | 'blacklist';
	playerType: 'mojang' | 'snowmelt';
	identifier: string;
	playerName: string | null;
	createdAt: string;
}

export interface AccessList {
	enabled: boolean;
	entries: AccessListEntry[];
}

export interface AccessLists {
	whitelist: AccessList;
	blacklist: AccessList;
}

export interface AdminCreateUserPayload {
	email: string;
	profileName?: string;
}

export interface AdminUsersQuery {
	page: number;
	pageSize: number;
	sort: string;
	order: string;
	filter: string;
	query?: string;
}

export interface AdminUsersPage {
	users: User[];
	total: number;
	filteredTotal: number;
	page: number;
	pageSize: number;
}

export function createAdminUser(payload: AdminCreateUserPayload) {
	return apiJson<User & { generatedPassword: string }>('POST', '/api/admin/users', payload);
}

export function getAdminUsers(params: AdminUsersQuery) {
	const search = new URLSearchParams({
		page: String(params.page),
		pageSize: String(params.pageSize),
		sort: params.sort,
		order: params.order,
		filter: params.filter
	});
	if (params.query) {
		search.set('query', params.query);
	}
	return apiRequest<AdminUsersPage>(`/api/admin/users?${search.toString()}`);
}

export function getSiteConfig() {
	return apiRequest<SiteConfig>('/api/site-config');
}

export function getSetupDefaults() {
	return apiRequest<SetupDefaults>('/api/setup');
}

export function getAdminSettings() {
	return apiRequest<SetupDefaults>('/api/admin/settings');
}

export function updateAdminSettings(payload: SiteSettingsPayload) {
	return apiJson<SetupDefaults>('PUT', '/api/admin/settings', payload);
}

export function reloadAdminSettings() {
	return apiRequest<SetupDefaults>('/api/admin/settings/reload', { method: 'POST' });
}

export function getAccessLists() {
	return apiRequest<AccessLists>('/api/admin/access-list');
}

export function setAccessListEnabled(type: 'whitelist' | 'blacklist', enabled: boolean) {
	return apiJson<{ enabled: boolean }>('PUT', `/api/admin/access-list/${type}`, { enabled });
}

export function addAccessListEntry(type: 'whitelist' | 'blacklist', playerType: 'mojang' | 'snowmelt', identifier: string) {
	return apiJson<AccessListEntry>('POST', `/api/admin/access-list/${type}/entries`, { playerType, identifier });
}

export function removeAccessListEntry(type: 'whitelist' | 'blacklist', id: string) {
	return apiRequest<void>(`/api/admin/access-list/${type}/entries/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function getCurrentUser(): Promise<User | null> {
	try {
		return await apiRequest<User>('/api/auth/me');
	} catch (error) {
		if (error instanceof ApiError && error.status === 401) {
			return null;
		}

		throw error;
	}
}
