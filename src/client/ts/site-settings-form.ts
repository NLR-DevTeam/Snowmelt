import type { SetupDefaults, SiteSettingsPayload } from './api';
import {
	addPasswordToggle,
	bindEnterSubmit,
	configureField,
	keepFieldLabelFloating,
	setTextFieldError,
	type SoberTextFieldElement
} from './sober-field';
import { bindChoiceRow, byId, validateEmailFormat } from './ui';
import { isIntranetHostname } from './url-utils';

type CoreFieldKey =
	| 'appName'
	| 'appUrl'
	| 'suffixes'
	| 'smtpHost'
	| 'smtpPort'
	| 'smtpUsername'
	| 'smtpPassword'
	| 'fromName'
	| 'fromEmail'
	| 'mineskinKey'
	| 'mojangSessionserverOverride'
	| 'mojangMinecraftServicesOverride'
	| 'mojangApiOverride'
	| 'mineskinApiOverride';

type ExtendedFieldKey = 'selfNameChangeInterval';

type DatabaseFieldKey = 'pgHost' | 'pgPort' | 'pgUsername' | 'pgPassword' | 'pgDatabase';

type SoberToggle = HTMLElement & { checked: boolean };

interface ExtendedFields {
	selfNameChangeInterval: SoberTextFieldElement;
}

interface ExtendedErrors {
	selfNameChangeInterval: HTMLElement;
}

interface DatabaseFields {
	pgHost: SoberTextFieldElement;
	pgPort: SoberTextFieldElement;
	pgUsername: SoberTextFieldElement;
	pgPassword: SoberTextFieldElement;
	pgDatabase: SoberTextFieldElement;
}

interface DatabaseErrors {
	pgHost: HTMLElement;
	pgPort: HTMLElement;
	pgUsername: HTMLElement;
	pgPassword: HTMLElement;
	pgDatabase: HTMLElement;
}

interface ExtendedToggles {
	trustProxy: SoberToggle;
	selfSkinChangeAllowed: SoberToggle;
	selfNameChangeAllowed: SoberToggle;
	selfNameChangeAllowDuplicate: SoberToggle;
	selfDataDeletionRequestAllowed: SoberToggle;
}

export interface SiteSettingsController {
	fill(defaults: SetupDefaults): void;
	validate(): { payload: SiteSettingsPayload | null; firstInvalid: SoberTextFieldElement | null };
	clearErrors(): void;
}

const DURATION_PATTERN = /^\d+(?:\.\d+)?\s*(?:ms|s|m|h|d|w|mo|y)?$/i;

const OVERRIDE_FIELD_KEYS = [
	'mojangSessionserverOverride',
	'mojangMinecraftServicesOverride',
	'mojangApiOverride',
	'mineskinApiOverride'
] as const satisfies readonly CoreFieldKey[];

function isValidServiceBaseUrl(value: string) {
	if (value.includes('?') || value.includes('#')) {
		return false;
	}

	try {
		const parsed = new URL(value);
		return parsed.protocol === 'http:' || parsed.protocol === 'https:';
	} catch {
		return false;
	}
}

function wireRow(control: HTMLElement) {
	const row = control.closest<HTMLElement>('.choice-row, .switch-row');
	if (row) {
		bindChoiceRow(row, control);
	}
}

function fieldError(field: SoberTextFieldElement, element: HTMLElement, message?: string) {
	setTextFieldError(field, element, message);
}

export function createSiteSettingsController(options: {
	form: HTMLFormElement;
	mode: 'setup' | 'admin';
	extended?: boolean;
	database?: boolean;
	onChange?: () => void;
}): SiteSettingsController {
	const faviconFileInput = byId<HTMLInputElement>('settings-favicon-file');
	const faviconPickButton = byId('settings-favicon-pick');
	const faviconPreview = byId('settings-favicon-preview');
	const faviconPreviewImage = byId<HTMLImageElement>('settings-favicon-image');
	const faviconFilename = byId('settings-favicon-filename');
	const faviconRemoveButton = byId('settings-favicon-remove');
	const faviconError = byId('settings-favicon-error');
	let pendingFaviconDataUrl: string | null = null;
	let removeFavicon = false;

	function setFaviconError(message?: string) {
		faviconError.hidden = !message;
		faviconError.textContent = message ?? '';
	}

	function resetFaviconPreview(url: string) {
		pendingFaviconDataUrl = null;
		removeFavicon = false;
		faviconFileInput.value = '';
		faviconFilename.textContent = '未选择文件';
		setFaviconError();
		if (url) {
			faviconPreviewImage.src = url;
			faviconPreview.hidden = false;
			faviconRemoveButton.hidden = false;
		} else {
			faviconPreviewImage.removeAttribute('src');
			faviconPreview.hidden = true;
			faviconRemoveButton.hidden = true;
		}
	}

	const fields: Record<CoreFieldKey, SoberTextFieldElement> = {
		appName: byId<SoberTextFieldElement>('settings-app-name'),
		appUrl: byId<SoberTextFieldElement>('settings-app-url'),
		suffixes: byId<SoberTextFieldElement>('settings-registration-suffixes'),
		smtpHost: byId<SoberTextFieldElement>('settings-smtp-host'),
		smtpPort: byId<SoberTextFieldElement>('settings-smtp-port'),
		smtpUsername: byId<SoberTextFieldElement>('settings-smtp-username'),
		smtpPassword: byId<SoberTextFieldElement>('settings-smtp-password'),
		fromName: byId<SoberTextFieldElement>('settings-from-name'),
		fromEmail: byId<SoberTextFieldElement>('settings-from-email'),
		mineskinKey: byId<SoberTextFieldElement>('settings-mineskin-key'),
		mojangSessionserverOverride: byId<SoberTextFieldElement>('settings-mojang-sessionserver-override'),
		mojangMinecraftServicesOverride: byId<SoberTextFieldElement>('settings-mojang-minecraft-services-override'),
		mojangApiOverride: byId<SoberTextFieldElement>('settings-mojang-api-override'),
		mineskinApiOverride: byId<SoberTextFieldElement>('settings-mineskin-api-override')
	};

	const errors: Record<CoreFieldKey, HTMLElement> = {
		appName: byId('settings-app-name-error'),
		appUrl: byId('settings-app-url-error'),
		suffixes: byId('settings-registration-suffixes-error'),
		smtpHost: byId('settings-smtp-host-error'),
		smtpPort: byId('settings-smtp-port-error'),
		smtpUsername: byId('settings-smtp-username-error'),
		smtpPassword: byId('settings-smtp-password-error'),
		fromName: byId('settings-from-name-error'),
		fromEmail: byId('settings-from-email-error'),
		mineskinKey: byId('settings-mineskin-key-error'),
		mojangSessionserverOverride: byId('settings-mojang-sessionserver-override-error'),
		mojangMinecraftServicesOverride: byId('settings-mojang-minecraft-services-override-error'),
		mojangApiOverride: byId('settings-mojang-api-override-error'),
		mineskinApiOverride: byId('settings-mineskin-api-override-error')
	};

	const extendedFields: ExtendedFields | null = options.extended
		? {
				selfNameChangeInterval: byId<SoberTextFieldElement>('settings-self-name-interval')
			}
		: null;

	const extendedErrors: ExtendedErrors | null = options.extended
		? {
				selfNameChangeInterval: byId('settings-self-name-interval-error')
			}
		: null;

	const databaseFields: DatabaseFields | null = options.database
		? {
				pgHost: byId<SoberTextFieldElement>('settings-pg-host'),
				pgPort: byId<SoberTextFieldElement>('settings-pg-port'),
				pgUsername: byId<SoberTextFieldElement>('settings-pg-username'),
				pgPassword: byId<SoberTextFieldElement>('settings-pg-password'),
				pgDatabase: byId<SoberTextFieldElement>('settings-pg-database')
			}
		: null;

	const databaseErrors: DatabaseErrors | null = options.database
		? {
				pgHost: byId('settings-pg-host-error'),
				pgPort: byId('settings-pg-port-error'),
				pgUsername: byId('settings-pg-username-error'),
				pgPassword: byId('settings-pg-password-error'),
				pgDatabase: byId('settings-pg-database-error')
			}
		: null;

	const extendedToggles: ExtendedToggles | null = options.extended
		? {
				trustProxy: byId<SoberToggle>('settings-trust-proxy'),
				selfSkinChangeAllowed: byId<SoberToggle>('settings-self-skin-change'),
				selfNameChangeAllowed: byId<SoberToggle>('settings-self-name-change'),
				selfNameChangeAllowDuplicate: byId<SoberToggle>('settings-self-name-duplicate'),
				selfDataDeletionRequestAllowed: byId<SoberToggle>('settings-self-data-deletion')
			}
		: null;

	const pgPasswordHint = options.database ? byId('settings-pg-password-hint') : null;
	const registrationAllowed = byId<SoberToggle>('settings-registration-allowed');
	const smtpTls = byId<SoberToggle>('settings-smtp-tls');
	const fallbackEnabled = byId<SoberToggle>('settings-fallback-enabled');
	const fallbackRegion = byId<HTMLElement>('settings-fallback-region');
	const smtpUsernameHint = byId('settings-smtp-username-hint');
	const smtpPasswordHint = byId('settings-smtp-password-hint');
	const mineskinKeyStatus = byId('settings-mineskin-key-status');
	const strategyRadios = [...document.querySelectorAll<SoberToggle & { value: string }>('s-radio-button[name="settings-uuid-strategy"]')];

	let defaults: SetupDefaults;

	const fieldKeys = Object.keys(fields) as CoreFieldKey[];

	function setFallbackExpanded(expanded: boolean) {
		fallbackRegion.classList.toggle('is-collapsed', !expanded);
		if (expanded) {
			fallbackRegion.removeAttribute('inert');
		} else {
			fallbackRegion.setAttribute('inert', '');
		}
	}

	function clearErrors() {
		setFaviconError();
		for (const key of fieldKeys) {
			fieldError(fields[key], errors[key]);
		}

		if (extendedFields && extendedErrors) {
			for (const key of Object.keys(extendedFields) as ExtendedFieldKey[]) {
				fieldError(extendedFields[key], extendedErrors[key]);
			}
		}

		if (databaseFields && databaseErrors) {
			for (const key of Object.keys(databaseFields) as DatabaseFieldKey[]) {
				fieldError(databaseFields[key], databaseErrors[key]);
			}
		}
	}

	function clearFieldError(key: CoreFieldKey) {
		fieldError(fields[key], errors[key]);
	}

	function clearExtendedFieldError(key: ExtendedFieldKey) {
		if (extendedFields && extendedErrors) {
			fieldError(extendedFields[key], extendedErrors[key]);
		}
	}

	function clearDatabaseFieldError(key: DatabaseFieldKey) {
		if (databaseFields && databaseErrors) {
			fieldError(databaseFields[key], databaseErrors[key]);
		}
	}

	function fail(key: CoreFieldKey, message: string, firstInvalid: { value: SoberTextFieldElement | null }) {
		fieldError(fields[key], errors[key], message);
		if (!firstInvalid.value) {
			firstInvalid.value = fields[key];
		}
	}

	function failExtended(key: ExtendedFieldKey, message: string, firstInvalid: { value: SoberTextFieldElement | null }) {
		if (!extendedFields || !extendedErrors) {
			return;
		}

		fieldError(extendedFields[key], extendedErrors[key], message);
		if (!firstInvalid.value) {
			firstInvalid.value = extendedFields[key];
		}
	}

	function failDatabase(key: DatabaseFieldKey, message: string, firstInvalid: { value: SoberTextFieldElement | null }) {
		if (!databaseFields || !databaseErrors) {
			return;
		}

		fieldError(databaseFields[key], databaseErrors[key], message);
		if (!firstInvalid.value) {
			firstInvalid.value = databaseFields[key];
		}
	}

	configureField(fields.appName, '站点名称', 'off');
	configureField(fields.appUrl, '站点地址', 'url');
	faviconPickButton.addEventListener('click', () => {
		faviconFileInput.click();
	});
	faviconFileInput.addEventListener('change', () => {
		setFaviconError();
		const file = faviconFileInput.files?.[0];
		if (!file) {
			return;
		}

		if (file.size > 512 * 1024) {
			faviconFileInput.value = '';
			setFaviconError('图标源文件不能超过 512KB');
			return;
		}

		const reader = new FileReader();
		reader.addEventListener('load', () => {
			if (typeof reader.result !== 'string') {
				return;
			}

			pendingFaviconDataUrl = reader.result;
			removeFavicon = false;
			faviconFilename.textContent = file.name;
			faviconPreviewImage.src = reader.result;
			faviconPreview.hidden = false;
			faviconRemoveButton.hidden = false;
			setFaviconError();
			options.onChange?.();
		});
		reader.addEventListener('error', () => {
			faviconFileInput.value = '';
			setFaviconError('无法读取图标文件，请重试');
		});
		reader.readAsDataURL(file);
	});
	faviconRemoveButton.addEventListener('click', () => {
		pendingFaviconDataUrl = null;
		removeFavicon = true;
		faviconFileInput.value = '';
		faviconFilename.textContent = '未选择文件';
		faviconPreviewImage.removeAttribute('src');
		faviconPreview.hidden = true;
		faviconRemoveButton.hidden = true;
		setFaviconError();
		options.onChange?.();
	});
	configureField(fields.suffixes, '允许的邮箱后缀', 'off');
	configureField(fields.smtpHost, 'SMTP 主机', 'off');
	configureField(fields.smtpPort, 'SMTP 端口', 'off');
	configureField(fields.smtpUsername, 'SMTP 用户名', 'off');
	configureField(fields.smtpPassword, 'SMTP 密码', 'new-password');
	configureField(fields.fromName, '发件人名称', 'off');
	configureField(fields.fromEmail, '发件人邮箱', 'email');
	configureField(fields.mineskinKey, 'Mineskin API Key', 'off');
	configureField(fields.mojangSessionserverOverride, '正版会话服务器地址', 'url');
	configureField(fields.mojangMinecraftServicesOverride, 'Minecraft Services API 地址', 'url');
	configureField(fields.mojangApiOverride, 'Mojang 账号 API 地址', 'url');
	configureField(fields.mineskinApiOverride, 'Mineskin API 地址', 'url');
	addPasswordToggle(fields.smtpPassword);
	addPasswordToggle(fields.mineskinKey);

	for (const key of fieldKeys) {
		bindEnterSubmit(fields[key], options.form);
		fields[key].native.addEventListener('input', () => {
			clearFieldError(key);
			options.onChange?.();
		});
	}

	if (extendedFields && extendedErrors && extendedToggles) {
		configureField(extendedFields.selfNameChangeInterval, '玩家名修改间隔', 'off');

		for (const key of Object.keys(extendedFields) as ExtendedFieldKey[]) {
			bindEnterSubmit(extendedFields[key], options.form);
			extendedFields[key].native.addEventListener('input', () => {
				clearExtendedFieldError(key);
				options.onChange?.();
			});
		}

		for (const control of Object.values(extendedToggles)) {
			wireRow(control);
			control.addEventListener('change', () => {
				options.onChange?.();
			});
		}
	}

	if (databaseFields && databaseErrors) {
		configureField(databaseFields.pgHost, '数据库主机', 'off');
		configureField(databaseFields.pgPort, '数据库端口', 'off');
		configureField(databaseFields.pgUsername, '数据库用户名', 'off');
		configureField(databaseFields.pgPassword, '数据库密码', 'new-password');
		configureField(databaseFields.pgDatabase, '数据库名', 'off');
		addPasswordToggle(databaseFields.pgPassword);

		for (const key of Object.keys(databaseFields) as DatabaseFieldKey[]) {
			bindEnterSubmit(databaseFields[key], options.form);
			databaseFields[key].native.addEventListener('input', () => {
				clearDatabaseFieldError(key);
				options.onChange?.();
			});
		}
	}

	for (const control of [registrationAllowed, smtpTls, fallbackEnabled, ...strategyRadios]) {
		wireRow(control);
		control.addEventListener('change', () => {
			options.onChange?.();
		});
	}

	fallbackEnabled.addEventListener('change', () => {
		setFallbackExpanded(fallbackEnabled.checked);
		if (!fallbackEnabled.checked) {
			clearFieldError('mineskinKey');
		}
	});

	return {
		fill(nextDefaults: SetupDefaults) {
			defaults = nextDefaults;
			clearErrors();

			fields.appName.value = nextDefaults.appName;
			if (options.mode === 'setup') {
				fields.appUrl.value = isIntranetHostname(location.hostname) ? '' : location.origin;
			} else {
				fields.appUrl.value = nextDefaults.appUrl;
			}
			keepFieldLabelFloating(fields.appUrl);
			resetFaviconPreview(nextDefaults.faviconUrl);

			registrationAllowed.checked = nextDefaults.selfRegistrationAllowed;
			fields.suffixes.value = nextDefaults.selfRegistrationEmailSuffixes;
			fields.smtpHost.value = nextDefaults.smtpHost;
			fields.smtpPort.value = nextDefaults.smtpPort;
			smtpTls.checked = nextDefaults.smtpTls;
			fields.smtpUsername.value = '';
			fields.smtpPassword.value = '';
			fields.fromName.value = nextDefaults.emailFromName;
			fields.fromEmail.value = nextDefaults.emailFromEmail;
			smtpUsernameHint.textContent = nextDefaults.hasSmtpUsername ? '留空则保留当前配置值' : '当前未配置，必须填写';
			smtpPasswordHint.textContent = nextDefaults.hasSmtpPassword ? '留空则保留当前配置值' : '当前未配置，必须填写';

			fallbackEnabled.checked = nextDefaults.mojangFallbackEnabled;
			setFallbackExpanded(nextDefaults.mojangFallbackEnabled);
			const strategy = nextDefaults.mojangFallbackCopyUuid
				? 'copy'
				: nextDefaults.mojangFallbackRememberUuid
					? 'offline-remember'
					: 'offline';
			for (const radio of strategyRadios) {
				radio.checked = radio.value === strategy;
			}

			fields.mineskinKey.value = '';
			mineskinKeyStatus.textContent = nextDefaults.hasMineskinApiKey
				? '当前已配置，留空则保留现有密钥；'
				: '开启正版回退时必填，用于生成正版皮肤签名；';
			fields.mojangSessionserverOverride.value = nextDefaults.mojangSessionserverOverride;
			fields.mojangMinecraftServicesOverride.value = nextDefaults.mojangMinecraftServicesOverride;
			fields.mojangApiOverride.value = nextDefaults.mojangApiOverride;
			fields.mineskinApiOverride.value = nextDefaults.mineskinApiOverride;
			for (const key of OVERRIDE_FIELD_KEYS) {
				keepFieldLabelFloating(fields[key]);
			}

			if (extendedFields && extendedToggles) {
				extendedFields.selfNameChangeInterval.value = nextDefaults.selfNameChangeInterval;
				extendedToggles.trustProxy.checked = nextDefaults.trustProxy;
				extendedToggles.selfSkinChangeAllowed.checked = nextDefaults.selfSkinChangeAllowed;
				extendedToggles.selfNameChangeAllowed.checked = nextDefaults.selfNameChangeAllowed;
				extendedToggles.selfNameChangeAllowDuplicate.checked = nextDefaults.selfNameChangeAllowDuplicate;
				extendedToggles.selfDataDeletionRequestAllowed.checked = nextDefaults.selfDataDeletionRequestAllowed;
			}

			if (databaseFields && pgPasswordHint) {
				databaseFields.pgHost.value = nextDefaults.pgHost;
				databaseFields.pgPort.value = nextDefaults.pgPort;
				databaseFields.pgUsername.value = nextDefaults.pgUsername;
				databaseFields.pgPassword.value = '';
				databaseFields.pgDatabase.value = nextDefaults.pgDatabase;
				pgPasswordHint.textContent = nextDefaults.hasPgPassword
					? '当前已配置，留空则保留现有密码'
					: '当前未配置，必须填写';
			}
		},

		clearErrors,

		validate() {
			clearErrors();
			const firstInvalid: { value: SoberTextFieldElement | null } = { value: null };

			const appName = fields.appName.value.trim();
			if (!appName) {
				fail('appName', '请输入站点名称', firstInvalid);
			}

			const appUrl = fields.appUrl.value.trim();
			if (!appUrl) {
				fail('appUrl', '请输入站点地址', firstInvalid);
			} else {
				try {
					const parsed = new URL(appUrl);
					if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
						fail('appUrl', '请输入合法的 http 或 https 地址', firstInvalid);
					}
				} catch {
					fail('appUrl', '请输入合法的 http 或 https 地址', firstInvalid);
				}
			}

			const suffixTokens = fields.suffixes.value
				.split(',')
				.map(token => token.trim())
				.filter(Boolean);
			if (suffixTokens.some(token => !/^@?[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/.test(token))) {
				fail('suffixes', '邮箱后缀格式不正确，请用逗号分隔域名', firstInvalid);
			}

			const smtpHost = fields.smtpHost.value.trim();
			if (!smtpHost) {
				fail('smtpHost', '请输入 SMTP 主机', firstInvalid);
			}

			const smtpPort = fields.smtpPort.value.trim();
			const portNumber = Number(smtpPort);
			if (!/^\d{1,5}$/.test(smtpPort) || portNumber < 1 || portNumber > 65535) {
				fail('smtpPort', '请输入 1 到 65535 之间的端口', firstInvalid);
			}

			const smtpUsername = fields.smtpUsername.value.trim();
			if (!smtpUsername && !defaults.hasSmtpUsername) {
				fail('smtpUsername', '不能为空', firstInvalid);
			}

			const smtpPassword = fields.smtpPassword.value;
			if (!smtpPassword && !defaults.hasSmtpPassword) {
				fail('smtpPassword', '不能为空', firstInvalid);
			}

			const fromName = fields.fromName.value.trim();
			if (!fromName) {
				fail('fromName', '请输入发件人名称', firstInvalid);
			}

			const fromEmail = fields.fromEmail.value.trim();
			if (!fromEmail) {
				fail('fromEmail', '请输入发件人邮箱', firstInvalid);
			} else if (!validateEmailFormat(fromEmail)) {
				fail('fromEmail', '邮箱格式不正确', firstInvalid);
			}

			const fallback = fallbackEnabled.checked;
			const mineskinKey = fields.mineskinKey.value.trim();
			if (fallback && !mineskinKey && !defaults.hasMineskinApiKey) {
				fail('mineskinKey', '不能为空', firstInvalid);
			}

			for (const key of OVERRIDE_FIELD_KEYS) {
				const value = fields[key].value.trim();
				if (value && !isValidServiceBaseUrl(value)) {
					fail(key, '请输入 http 或 https 开头的完整地址，不要包含查询参数或片段', firstInvalid);
				}
			}

			if (extendedFields && extendedErrors && extendedToggles) {
				const interval = extendedFields.selfNameChangeInterval.value.trim();
				if (!interval) {
					failExtended('selfNameChangeInterval', '请输入玩家名修改间隔', firstInvalid);
				} else if (!DURATION_PATTERN.test(interval)) {
					failExtended('selfNameChangeInterval', '格式不正确，例如 7d、12h 或 0', firstInvalid);
				}
			}

			if (databaseFields) {
				const pgHost = databaseFields.pgHost.value.trim();
				if (!pgHost) {
					failDatabase('pgHost', '请输入数据库主机', firstInvalid);
				}

				const pgPort = databaseFields.pgPort.value.trim();
				const pgPortNumber = Number(pgPort);
				if (!/^\d{1,5}$/.test(pgPort) || pgPortNumber < 1 || pgPortNumber > 65535) {
					failDatabase('pgPort', '请输入 1 到 65535 之间的端口', firstInvalid);
				}

				const pgUsername = databaseFields.pgUsername.value.trim();
				if (!pgUsername) {
					failDatabase('pgUsername', '请输入数据库用户名', firstInvalid);
				}

				const pgPassword = databaseFields.pgPassword.value;
				if (!pgPassword && !defaults.hasPgPassword) {
					failDatabase('pgPassword', '不能为空', firstInvalid);
				}

				const pgDatabase = databaseFields.pgDatabase.value.trim();
				if (!pgDatabase) {
					failDatabase('pgDatabase', '请输入数据库名', firstInvalid);
				}
			}

			if (firstInvalid.value) {
				return { payload: null, firstInvalid: firstInvalid.value };
			}

			const strategy = strategyRadios.find(radio => radio.checked)?.value ?? 'copy';
			const payload: SiteSettingsPayload = {
				appName,
				appUrl,
				selfRegistrationAllowed: registrationAllowed.checked,
				selfRegistrationEmailSuffixes: fields.suffixes.value.trim(),
				smtpHost,
				smtpPort,
				smtpTls: smtpTls.checked,
				smtpUsername,
				smtpPassword,
				emailFromName: fromName,
				emailFromEmail: fromEmail,
				mojangFallbackEnabled: fallback,
				mojangFallbackCopyUuid: strategy === 'copy',
				mojangFallbackRememberUuid: strategy === 'offline-remember',
				mineskinApiKey: mineskinKey,
				mojangSessionserverOverride: fields.mojangSessionserverOverride.value.trim(),
				mojangMinecraftServicesOverride: fields.mojangMinecraftServicesOverride.value.trim(),
				mojangApiOverride: fields.mojangApiOverride.value.trim(),
				mineskinApiOverride: fields.mineskinApiOverride.value.trim()
			};
			if (pendingFaviconDataUrl) {
				payload.faviconDataUrl = pendingFaviconDataUrl;
			}
			if (removeFavicon) {
				payload.removeFavicon = true;
			}

			if (extendedFields && extendedToggles) {
				payload.trustProxy = extendedToggles.trustProxy.checked;
				payload.selfSkinChangeAllowed = extendedToggles.selfSkinChangeAllowed.checked;
				payload.selfNameChangeAllowed = extendedToggles.selfNameChangeAllowed.checked;
				payload.selfNameChangeInterval = extendedFields.selfNameChangeInterval.value.trim();
				payload.selfNameChangeAllowDuplicate = extendedToggles.selfNameChangeAllowDuplicate.checked;
				payload.selfDataDeletionRequestAllowed = extendedToggles.selfDataDeletionRequestAllowed.checked;
			}

			if (databaseFields) {
				payload.pgHost = databaseFields.pgHost.value.trim();
				payload.pgPort = databaseFields.pgPort.value.trim();
				payload.pgUsername = databaseFields.pgUsername.value.trim();
				payload.pgPassword = databaseFields.pgPassword.value;
				payload.pgDatabase = databaseFields.pgDatabase.value.trim();
			}

			return { payload, firstInvalid: null };
		}
	};
}
