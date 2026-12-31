import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parse as parseEnv } from 'dotenv';
import { CONFIG_KEYS, validateConfig } from '../../config/validator.ts';
import { getConfBoolean, getConfString } from '../../config/getter.ts';
import { updateEnvFile } from '../../config/env-file.ts';
import { repoRoot } from '../../paths.ts';
import { getRegistrationEmailSuffixes } from './email-suffix.ts';
import { applyFaviconChange, getFaviconUrl } from './site-favicon.ts';

export interface SiteSettingsBody {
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

export interface SiteSettingsDefaults {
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

const CONFIG_ERROR_MESSAGES: Record<string, string> = {
	APP_NAME: '站点名称不能为空',
	APP_URL: '站点地址必须是 http 或 https 开头的完整地址，不能包含查询参数、片段或登录凭据',
	SELF_REGISTRATION_EMAIL_SUFFIXES: '邮箱后缀格式不正确，请使用逗号分隔的域名',
	SMTP_HOST: 'SMTP 主机不能为空',
	SMTP_PORT: 'SMTP 端口必须是数字',
	SMTP_TLS: 'SMTP TLS 配置不能为空',
	SMTP_USERNAME: 'SMTP 用户名不能为空',
	SMTP_PASSWORD: 'SMTP 密码不能为空',
	EMAIL_FROM_NAME: '发件人名称不能为空',
	EMAIL_FROM_EMAIL: '发件人邮箱不能为空',
	MINESKIN_API_KEY: '开启正版回退时必须填写 Mineskin API Key',
	MOJANG_SESSIONSERVER_OVERRIDE: '正版会话服务器地址必须是 http 或 https 开头的完整地址，不能包含查询参数或片段',
	MOJANG_MINECRAFTSERVICES_OVERRIDE: 'Minecraft Services API 地址必须是 http 或 https 开头的完整地址，不能包含查询参数或片段',
	MOJANG_API_OVERRIDE: 'Mojang 账号 API 地址必须是 http 或 https 开头的完整地址，不能包含查询参数或片段',
	MINESKIN_API_OVERRIDE: 'Mineskin API 地址必须是 http 或 https 开头的完整地址，不能包含查询参数或片段',
	PG_HOST: '数据库主机不能为空',
	PG_PORT: '数据库端口必须是数字',
	PG_USERNAME: '数据库用户名不能为空',
	PG_PASSWORD: '数据库密码不能为空',
	PG_DATABASE: '数据库名不能为空',
	JWT_SECRET: 'JWT 密钥不能为空且长度至少为 32 个字符',
	DATA_DIR: '数据目录不能为空',
	MAX_BODY: '最大请求体必须是合法的大小，例如 1MB',
	MAX_FILE_SIZE: '最大上传文件必须是合法的大小，例如 10KB',
	MEMORY_CACHE_MAX: '内存缓存条目数必须是数字',
	SELF_NAME_CHANGE_INTERVAL: '名字修改间隔格式不正确，例如 7d 或 12h'
};

function formatConfigError(error: string) {
	const [key] = error.split(' ');
	return CONFIG_ERROR_MESSAGES[key] ?? error;
}

function readEnvFileKeys() {
	try {
		const content = readFileSync(path.join(repoRoot, '.env'), 'utf8');
		return new Set(Object.keys(parseEnv(content)));
	} catch {
		return new Set<string>();
	}
}

let envFileKeys = readEnvFileKeys();

export function readSiteSettings(): SiteSettingsDefaults {
	return {
		appName: getConfString('APP_NAME'),
		appUrl: getConfString('APP_URL'),
		faviconUrl: getFaviconUrl(),
		selfRegistrationAllowed: getConfBoolean('SELF_REGISTRATION_ALLOWED'),
		selfRegistrationEmailSuffixes: getRegistrationEmailSuffixes().join(','),
		smtpHost: getConfString('SMTP_HOST'),
		smtpPort: getConfString('SMTP_PORT'),
		smtpTls: getConfBoolean('SMTP_TLS'),
		emailFromName: getConfString('EMAIL_FROM_NAME'),
		emailFromEmail: getConfString('EMAIL_FROM_EMAIL'),
		mojangFallbackEnabled: getConfBoolean('MOJANG_FALLBACK_ENABLED'),
		mojangFallbackCopyUuid: getConfBoolean('MOJANG_FALLBACK_COPY_UUID'),
		mojangFallbackRememberUuid: getConfBoolean('MOJANG_FALLBACK_REMEMBER_UUID'),
		mojangSessionserverOverride: getConfString('MOJANG_SESSIONSERVER_OVERRIDE'),
		mojangMinecraftServicesOverride: getConfString('MOJANG_MINECRAFTSERVICES_OVERRIDE'),
		mojangApiOverride: getConfString('MOJANG_API_OVERRIDE'),
		mineskinApiOverride: getConfString('MINESKIN_API_OVERRIDE'),
		hasSmtpUsername: getConfString('SMTP_USERNAME') !== '',
		hasSmtpPassword: getConfString('SMTP_PASSWORD') !== '',
		hasMineskinApiKey: getConfString('MINESKIN_API_KEY') !== '',
		trustProxy: getConfBoolean('TRUST_PROXY'),
		pgHost: getConfString('PG_HOST'),
		pgPort: getConfString('PG_PORT'),
		pgUsername: getConfString('PG_USERNAME'),
		pgDatabase: getConfString('PG_DATABASE'),
		hasPgPassword: getConfString('PG_PASSWORD') !== '',
		selfSkinChangeAllowed: getConfBoolean('SELF_SKIN_CHANGE_ALLOWED'),
		selfNameChangeAllowed: getConfBoolean('SELF_NAME_CHANGE_ALLOWED'),
		selfNameChangeInterval: getConfString('SELF_NAME_CHANGE_INTERVAL'),
		selfNameChangeAllowDuplicate: getConfBoolean('SELF_NAME_CHANGE_ALLOW_DUPLICATE'),
		selfDataDeletionRequestAllowed: getConfBoolean('SELF_DATA_DELETION_REQUEST_ALLOWED')
	};
}

export async function saveSiteSettings(
	body: SiteSettingsBody
): Promise<{ ok: true } | { ok: false; errorMessage: string }> {
	const appName = body.appName.trim();
	if (!appName) {
		return { ok: false, errorMessage: '站点名称不能为空' };
	}

	const appUrl = body.appUrl.trim();
	let parsedAppUrl: URL;
	try {
		parsedAppUrl = new URL(appUrl);
	} catch {
		return { ok: false, errorMessage: '站点地址必须是 http 或 https 开头的完整地址' };
	}

	if (parsedAppUrl.protocol !== 'http:' && parsedAppUrl.protocol !== 'https:') {
		return { ok: false, errorMessage: '站点地址必须是 http 或 https 开头的完整地址' };
	}

	const smtpHost = body.smtpHost.trim();
	if (!smtpHost) {
		return { ok: false, errorMessage: 'SMTP 主机不能为空' };
	}

	const smtpPort = body.smtpPort.trim();
	const portNumber = Number(smtpPort);
	if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
		return { ok: false, errorMessage: 'SMTP 端口必须在 1 到 65535 之间' };
	}

	const emailFromName = body.emailFromName.trim();
	if (!emailFromName) {
		return { ok: false, errorMessage: '发件人名称不能为空' };
	}

	const emailFromEmail = body.emailFromEmail.trim().toLowerCase();
	const suffixes = body.selfRegistrationEmailSuffixes
		.split(',')
		.map(it => it.trim().replace(/^@/, '').toLowerCase())
		.filter(Boolean);

	const updates: Record<string, string> = {
		APP_NAME: appName,
		APP_URL: appUrl,
		SELF_REGISTRATION_ALLOWED: String(body.selfRegistrationAllowed),
		SELF_REGISTRATION_EMAIL_SUFFIXES: suffixes.join(','),
		SMTP_HOST: smtpHost,
		SMTP_PORT: smtpPort,
		SMTP_TLS: String(body.smtpTls),
		EMAIL_FROM_NAME: emailFromName,
		EMAIL_FROM_EMAIL: emailFromEmail,
		MOJANG_FALLBACK_ENABLED: String(body.mojangFallbackEnabled),
		MOJANG_FALLBACK_COPY_UUID: String(body.mojangFallbackCopyUuid),
		MOJANG_FALLBACK_REMEMBER_UUID: String(body.mojangFallbackCopyUuid ? false : body.mojangFallbackRememberUuid),
		MOJANG_SESSIONSERVER_OVERRIDE: body.mojangSessionserverOverride.trim(),
		MOJANG_MINECRAFTSERVICES_OVERRIDE: body.mojangMinecraftServicesOverride.trim(),
		MOJANG_API_OVERRIDE: body.mojangApiOverride.trim(),
		MINESKIN_API_OVERRIDE: body.mineskinApiOverride.trim()
	};

	const smtpUsername = body.smtpUsername.trim();
	if (smtpUsername) {
		updates.SMTP_USERNAME = smtpUsername;
	}

	if (body.smtpPassword !== '') {
		updates.SMTP_PASSWORD = body.smtpPassword;
	}

	const mineskinApiKey = body.mineskinApiKey.trim();
	if (mineskinApiKey) {
		updates.MINESKIN_API_KEY = mineskinApiKey;
	}

	if (body.trustProxy !== undefined) {
		const selfNameChangeInterval = (body.selfNameChangeInterval ?? '').trim();
		if (!selfNameChangeInterval) {
			return { ok: false, errorMessage: '名字修改间隔不能为空，例如 7d 或 12h' };
		}

		updates.TRUST_PROXY = String(body.trustProxy);
		updates.SELF_SKIN_CHANGE_ALLOWED = String(body.selfSkinChangeAllowed === true);
		updates.SELF_NAME_CHANGE_ALLOWED = String(body.selfNameChangeAllowed === true);
		updates.SELF_NAME_CHANGE_INTERVAL = selfNameChangeInterval;
		updates.SELF_NAME_CHANGE_ALLOW_DUPLICATE = String(body.selfNameChangeAllowDuplicate === true);
		updates.SELF_DATA_DELETION_REQUEST_ALLOWED = String(body.selfDataDeletionRequestAllowed === true);
	}

	if (body.pgHost !== undefined) {
		const pgHost = (body.pgHost ?? '').trim();
		if (!pgHost) {
			return { ok: false, errorMessage: '数据库主机不能为空' };
		}

		const pgPort = (body.pgPort ?? '').trim();
		const pgPortNumber = Number(pgPort);
		if (!/^\d{1,5}$/.test(pgPort) || pgPortNumber < 1 || pgPortNumber > 65535) {
			return { ok: false, errorMessage: '数据库端口必须在 1 到 65535 之间' };
		}

		const pgUsername = (body.pgUsername ?? '').trim();
		if (!pgUsername) {
			return { ok: false, errorMessage: '数据库用户名不能为空' };
		}

		const pgDatabase = (body.pgDatabase ?? '').trim();
		if (!pgDatabase) {
			return { ok: false, errorMessage: '数据库名不能为空' };
		}

		const pgPassword = body.pgPassword ?? '';
		if (pgPassword === '' && getConfString('PG_PASSWORD') === '') {
			return { ok: false, errorMessage: '数据库密码不能为空' };
		}

		updates.PG_HOST = pgHost;
		updates.PG_PORT = pgPort;
		updates.PG_USERNAME = pgUsername;
		updates.PG_DATABASE = pgDatabase;
		if (pgPassword !== '') {
			updates.PG_PASSWORD = pgPassword;
		}
	}

	const candidate: Record<string, string> = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined) {
			candidate[key] = value;
		}
	}

	Object.assign(candidate, updates);
	const configErrors = validateConfig(candidate);
	if (configErrors.length > 0) {
		return {
			ok: false,
			errorMessage: `配置校验失败：${configErrors.map(formatConfigError).join('；')}`
		};
	}

	const faviconResult = await applyFaviconChange({
		faviconDataUrl: body.faviconDataUrl,
		removeFavicon: body.removeFavicon
	});
	if (!faviconResult.ok) {
		return { ok: false, errorMessage: faviconResult.errorMessage };
	}

	await updateEnvFile(path.join(repoRoot, '.env'), updates);
	for (const [key, value] of Object.entries(updates)) {
		process.env[key] = value;
		envFileKeys.add(key);
	}

	return { ok: true };
}

export async function reloadSiteSettings(): Promise<
	{ ok: true; settings: SiteSettingsDefaults } | { ok: false; errorMessage: string }
> {
	const envPath = path.join(repoRoot, '.env');
	let content: string;
	try {
		content = await fs.readFile(envPath, 'utf8');
	} catch {
		return { ok: false, errorMessage: '无法读取 .env 文件' };
	}

	const parsed = parseEnv(content);
	const parsedConfig: Record<string, string> = {};
	for (const [key, value] of Object.entries(parsed)) {
		if (CONFIG_KEYS.includes(key)) {
			parsedConfig[key] = value;
		}
	}

	const candidate: Record<string, string> = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined) {
			candidate[key] = value;
		}
	}

	for (const key of envFileKeys) {
		if (CONFIG_KEYS.includes(key) && !(key in parsedConfig)) {
			delete candidate[key];
		}
	}
	Object.assign(candidate, parsedConfig);
	const configErrors = validateConfig(candidate);
	if (configErrors.length > 0) {
		return {
			ok: false,
			errorMessage: `配置校验失败：${configErrors.map(formatConfigError).join('；')}`
		};
	}

	for (const key of envFileKeys) {
		if (CONFIG_KEYS.includes(key) && !(key in parsedConfig)) {
			delete process.env[key];
		}
	}
	for (const [key, value] of Object.entries(parsedConfig)) {
		process.env[key] = value;
	}
	envFileKeys = new Set(Object.keys(parsedConfig));

	return { ok: true, settings: readSiteSettings() };
}
