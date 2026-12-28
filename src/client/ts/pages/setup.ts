import '../sober-components';
import { PAGE_URLS } from '../constants';
import {
	ApiError,
	apiJson,
	getSetupDefaults,
	getSiteConfig,
	type SetupDefaults,
	type SetupPayload,
	type User
} from '../api';
import { applyTheme } from '../theme';
import {
	addPasswordToggle,
	configureField,
	setTextFieldError,
	type SoberTextFieldElement
} from '../sober-field';
import {
	applySiteFavicon,
	byId,
	clearAlert,
	errorMessage,
	setAlert,
	setButtonBusy,
	validateEmailFormat
} from '../ui';
import { createSiteSettingsController } from '../site-settings-form';
import { siteSettingsSectionsHtml } from '../site-settings-markup';

const form = byId<HTMLFormElement>('setup-form');
const loadingIndicator = byId('auth-loading');
const errorBlock = byId('auth-error');
const errorAlert = byId('auth-error-alert');
const doneBlock = byId('setup-done');
const alertElement = byId('setup-alert');
const submitButton = byId<HTMLElement & { disabled: boolean }>('setup-submit');
const settingsSections = byId('settings-sections');
settingsSections.innerHTML = siteSettingsSectionsHtml({ database: true });

const emailField = byId<SoberTextFieldElement>('setup-email');
const passwordField = byId<SoberTextFieldElement>('setup-password');
const passwordConfirmField = byId<SoberTextFieldElement>('setup-password-confirm');
const emailError = byId('setup-email-error');
const passwordError = byId('setup-password-error');
const passwordConfirmError = byId('setup-password-confirm-error');

let passwordTouched = false;
let confirmTouched = false;

const siteSettings = createSiteSettingsController({
	form,
	mode: 'setup',
	database: true,
	onChange: () => clearAlert(alertElement)
});

configureField(emailField, '邮箱', 'email');
configureField(passwordField, '密码', 'new-password');
configureField(passwordConfirmField, '确认密码', 'new-password');
addPasswordToggle(passwordField);
addPasswordToggle(passwordConfirmField);

function validateAdminPassword(showError: boolean) {
	if (!passwordField.value) {
		if (showError) {
			setTextFieldError(passwordField, passwordError, '不能为空');
		}

		return false;
	}

	setTextFieldError(passwordField, passwordError);
	return true;
}

function validateAdminConfirm(showError: boolean) {
	const value = passwordConfirmField.value;
	if (!value) {
		if (showError) {
			setTextFieldError(passwordConfirmField, passwordConfirmError, '不能为空');
		}

		return false;
	}

	if (value !== passwordField.value) {
		if (showError) {
			setTextFieldError(passwordConfirmField, passwordConfirmError, '两次输入的密码不一致');
		}

		return false;
	}

	setTextFieldError(passwordConfirmField, passwordConfirmError);
	return true;
}

function fillForm(defaults: SetupDefaults) {
	siteSettings.fill(defaults);
	emailField.value = '';
	passwordField.value = '';
	passwordConfirmField.value = '';
	passwordTouched = false;
	confirmTouched = false;
}

async function loadPage() {
	loadingIndicator.hidden = false;
	errorBlock.hidden = true;
	doneBlock.hidden = true;
	form.hidden = true;

	try {
		const config = await getSiteConfig();
		applySiteFavicon(config.faviconUrl);
		if (config.hasAdmin) {
			loadingIndicator.hidden = true;
			doneBlock.hidden = false;
			return;
		}

		const defaults = await getSetupDefaults();
		fillForm(defaults);
		loadingIndicator.hidden = true;
		form.hidden = false;
	} catch (error) {
		loadingIndicator.hidden = true;
		errorBlock.hidden = false;
		setAlert(errorAlert, 'error', `无法读取初始化配置：${errorMessage(error)}`);
	}
}

emailField.native.addEventListener('input', () => {
	clearAlert(alertElement);
	setTextFieldError(emailField, emailError);
});

passwordField.native.addEventListener('blur', () => {
	passwordTouched = true;
	validateAdminPassword(true);
});

passwordField.native.addEventListener('input', () => {
	clearAlert(alertElement);
	if (passwordTouched) {
		validateAdminPassword(true);
	} else if (passwordField.value) {
		setTextFieldError(passwordField, passwordError);
	}

	if (confirmTouched) {
		validateAdminConfirm(true);
	}
});

passwordConfirmField.native.addEventListener('blur', () => {
	confirmTouched = true;
	validateAdminConfirm(true);
});

passwordConfirmField.native.addEventListener('input', () => {
	clearAlert(alertElement);
	if (confirmTouched) {
		validateAdminConfirm(true);
	}
});

submitButton.addEventListener('click', () => form.requestSubmit());

form.addEventListener('submit', async event => {
	event.preventDefault();
	clearAlert(alertElement);

	const settingsResult = siteSettings.validate();
	let firstInvalid: SoberTextFieldElement | null = settingsResult.firstInvalid;

	setTextFieldError(emailField, emailError);
	setTextFieldError(passwordField, passwordError);
	setTextFieldError(passwordConfirmField, passwordConfirmError);

	const email = emailField.value.trim();
	if (!email) {
		setTextFieldError(emailField, emailError, '请输入邮箱');
		firstInvalid ??= emailField;
	} else if (!validateEmailFormat(email)) {
		setTextFieldError(emailField, emailError, '邮箱格式不正确');
		firstInvalid ??= emailField;
	}

	passwordTouched = true;
	if (!validateAdminPassword(true)) {
		firstInvalid ??= passwordField;
	}

	confirmTouched = true;
	if (!validateAdminConfirm(true)) {
		firstInvalid ??= passwordConfirmField;
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	if (!settingsResult.payload) {
		return;
	}

	const payload: SetupPayload = {
		...settingsResult.payload,
		email,
		password: passwordField.value
	};

	setButtonBusy(submitButton, true, '正在初始化…');
	try {
		await apiJson<User>('POST', '/api/setup', payload);
		location.assign(PAGE_URLS.account);
	} catch (error) {
		if (error instanceof ApiError && error.status === 409) {
			location.assign(PAGE_URLS.login);
			return;
		}

		setAlert(alertElement, 'error', errorMessage(error));
		setButtonBusy(submitButton, false);
	}
});

byId('auth-retry').addEventListener('click', () => {
	void loadPage();
});

byId('setup-go-login').addEventListener('click', () => {
	location.assign(PAGE_URLS.login);
});

await applyTheme();
await loadPage();
