import '../sober-components';
import { PAGE_URLS } from '../constants';
import { apiJson, getSiteConfig } from '../api';
import { applyTheme } from '../theme';
import {
	bindEnterSubmit,
	configureField,
	keepFieldLabelFloating,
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

const loadingIndicator = byId('auth-loading');
const errorBlock = byId('auth-error');
const errorAlert = byId('auth-error-alert');
const content = byId('verify-content');
const formWrap = byId('verify-form-wrap');
const successBlock = byId('verify-success');

const form = byId<HTMLFormElement>('verify-form');
const formAlert = byId('verify-alert');
const infoAlert = byId('verify-info');
const emailField = byId<SoberTextFieldElement>('verify-email');
const emailError = byId('verify-email-error');
const codeField = byId<SoberTextFieldElement>('verify-code');
const codeError = byId('verify-code-error');
const submitButton = byId<HTMLElement & { disabled: boolean }>('verify-submit');
const resendButton = byId<HTMLElement & { disabled: boolean }>('verify-resend');
const successLoginButton = byId<HTMLElement>('verify-success-login');

function getPrefilledEmail() {
	try {
		return sessionStorage.getItem('snowmelt-verify-email') ?? '';
	} catch {
		return '';
	}
}

function clearPrefilledEmail() {
	try {
		sessionStorage.removeItem('snowmelt-verify-email');
	} catch {
		// sessionStorage may be unavailable in restrictive browser modes
	}
}

async function loadPage() {
	loadingIndicator.hidden = false;
	errorBlock.hidden = true;
	content.hidden = true;

	try {
		const config = await getSiteConfig();
		applySiteFavicon(config.faviconUrl);
		if (!config.hasAdmin) {
			location.replace(PAGE_URLS.setup);
			return;
		}

		loadingIndicator.hidden = true;
		content.hidden = false;
		if (!emailField.value) {
			emailField.value = getPrefilledEmail();
		}

		if (emailField.value) {
			codeField.native.focus();
		} else {
			emailField.native.focus();
		}
	} catch (error) {
		loadingIndicator.hidden = true;
		errorBlock.hidden = false;
		setAlert(errorAlert, 'error', `无法读取站点配置：${errorMessage(error)}`);
	}
}

function validateEmail(showError: boolean) {
	const email = emailField.value.trim();
	if (!email) {
		if (showError) {
			setTextFieldError(emailField, emailError, '请输入邮箱');
		}

		return null;
	}

	if (!validateEmailFormat(email)) {
		if (showError) {
			setTextFieldError(emailField, emailError, '邮箱格式不正确');
		}

		return null;
	}

	setTextFieldError(emailField, emailError);
	return email;
}

function validateCode(showError: boolean) {
	const code = codeField.value.trim();
	if (!/^\d{8}$/.test(code)) {
		if (showError) {
			setTextFieldError(codeField, codeError, '请输入 8 位数字验证码');
		}

		return null;
	}

	setTextFieldError(codeField, codeError);
	return code;
}

configureField(emailField, '邮箱', 'email');
configureField(codeField, '8 位数字验证码', 'one-time-code');
keepFieldLabelFloating(emailField);

codeField.native.setAttribute('inputmode', 'numeric');
codeField.native.setAttribute('maxlength', '8');
codeField.native.setAttribute('pattern', '\\d{8}');
codeField.native.setAttribute('spellcheck', 'false');
codeField.native.setAttribute('aria-label', '8 位数字验证码');

bindEnterSubmit(emailField, form);
bindEnterSubmit(codeField, form);

emailField.native.addEventListener('input', () => {
	clearAlert(formAlert);
	setTextFieldError(emailField, emailError);
});

codeField.native.addEventListener('input', () => {
	clearAlert(formAlert);
	setTextFieldError(codeField, codeError);
});

submitButton.addEventListener('click', () => form.requestSubmit());

form.addEventListener('submit', async event => {
	event.preventDefault();
	clearAlert(formAlert);

	const email = validateEmail(true);
	const code = validateCode(true);
	if (!email || !code) {
		(emailField.value.trim() && validateEmailFormat(emailField.value.trim()) ? codeField : emailField).native.focus();
		return;
	}

	setButtonBusy(submitButton, true, '正在验证…');
	try {
		await apiJson<{ ok: boolean; message: string }>('POST', '/api/auth/verify-email', { email, code });
		clearPrefilledEmail();
		setButtonBusy(submitButton, false);
		formWrap.hidden = true;
		successBlock.hidden = false;
		successLoginButton.focus();
	} catch (error) {
		setAlert(formAlert, 'error', errorMessage(error));
		setButtonBusy(submitButton, false);
	}
});

resendButton.addEventListener('click', async () => {
	clearAlert(formAlert);
	clearAlert(infoAlert);

	const email = validateEmail(true);
	if (!email) {
		emailField.native.focus();
		return;
	}

	setButtonBusy(resendButton, true, '正在发送…');
	try {
		const result = await apiJson<{ message: string }>('POST', '/api/auth/resend-verification', { email });
		setButtonBusy(resendButton, false);
		setAlert(infoAlert, 'info', result.message);
		codeField.native.focus();
	} catch (error) {
		setButtonBusy(resendButton, false);
		setAlert(formAlert, 'error', errorMessage(error));
	}
});

successLoginButton.addEventListener('click', () => {
	location.assign(PAGE_URLS.login);
});

byId('auth-retry').addEventListener('click', () => {
	void loadPage();
});

await applyTheme();
await loadPage();
