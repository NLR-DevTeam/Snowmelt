import '../sober-components';
import { PAGE_URLS } from '../constants';
import { apiJson, getSiteConfig } from '../api';
import { applyTheme } from '../theme';
import {
	addPasswordToggle,
	bindEnterSubmit,
	configureField,
	setPasswordVisibility,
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
const content = byId('forgot-content');
const emailStep = byId('forgot-step-email');
const resetStep = byId('forgot-step-reset');
const successBlock = byId('forgot-success');
const loginLinks = byId('forgot-login-links');

const emailForm = byId<HTMLFormElement>('forgot-email-form');
const emailField = byId<SoberTextFieldElement>('forgot-email');
const emailError = byId('forgot-email-error');
const emailAlert = byId('forgot-email-alert');
const sendButton = byId<HTMLElement & { disabled: boolean }>('forgot-send-button');

const resetForm = byId<HTMLFormElement>('reset-form');
const codeField = byId<SoberTextFieldElement>('reset-code');
const codeError = byId('reset-code-error');
const passwordField = byId<SoberTextFieldElement>('reset-password');
const passwordError = byId('reset-password-error');
const confirmField = byId<SoberTextFieldElement>('reset-password-confirm');
const confirmError = byId('reset-password-confirm-error');
const sentAlert = byId('forgot-sent-alert');
const resetAlert = byId('reset-alert');
const resetSubmit = byId<HTMLElement & { disabled: boolean }>('reset-submit');
const changeEmailButton = byId<HTMLElement>('forgot-change-email');
const successLoginLink = byId<HTMLElement>('forgot-success-login');

const passwordToggle = addPasswordToggle(passwordField);
const confirmToggle = addPasswordToggle(confirmField);

let resetEmail = '';
let passwordTouched = false;
let confirmTouched = false;

function validateResetPassword(showError: boolean) {
	if (!passwordField.value) {
		if (showError) {
			setTextFieldError(passwordField, passwordError, '不能为空');
		}

		return false;
	}

	if (passwordField.value.length < 8) {
		if (showError) {
			setTextFieldError(passwordField, passwordError, '密码至少需要 8 个字符');
		}

		return false;
	}

	setTextFieldError(passwordField, passwordError);
	return true;
}

function validateResetConfirm(showError: boolean) {
	const value = confirmField.value;
	if (!value) {
		if (showError) {
			setTextFieldError(confirmField, confirmError, '不能为空');
		}

		return false;
	}

	if (value !== passwordField.value) {
		if (showError) {
			setTextFieldError(confirmField, confirmError, '两次输入的密码不一致');
		}

		return false;
	}

	setTextFieldError(confirmField, confirmError);
	return true;
}

function clearResetErrors() {
	setTextFieldError(codeField, codeError);
	setTextFieldError(passwordField, passwordError);
	setTextFieldError(confirmField, confirmError);
	passwordTouched = false;
	confirmTouched = false;
}

function resetPasswordToggles() {
	setPasswordVisibility(passwordField, passwordToggle, false);
	setPasswordVisibility(confirmField, confirmToggle, false);
}

function showEmailStep() {
	resetStep.hidden = true;
	successBlock.hidden = true;
	emailStep.hidden = false;
	loginLinks.hidden = false;
	clearResetErrors();
	clearAlert(resetAlert);
	setTextFieldError(codeField, codeError);
	codeField.value = '';
	passwordField.value = '';
	confirmField.value = '';
	resetPasswordToggles();
	emailField.native.focus();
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
	} catch (error) {
		loadingIndicator.hidden = true;
		errorBlock.hidden = false;
		setAlert(errorAlert, 'error', `无法读取站点配置：${errorMessage(error)}`);
	}
}

configureField(emailField, '邮箱', 'email');
configureField(codeField, '8 位数字验证码', 'one-time-code');
configureField(passwordField, '新密码', 'new-password');
configureField(confirmField, '确认新密码', 'new-password');

codeField.native.setAttribute('inputmode', 'numeric');
codeField.native.setAttribute('maxlength', '8');
codeField.native.setAttribute('pattern', '\\d{8}');
codeField.native.setAttribute('spellcheck', 'false');
codeField.native.setAttribute('aria-label', '8 位数字验证码');

bindEnterSubmit(emailField, emailForm);
bindEnterSubmit(codeField, resetForm);
bindEnterSubmit(passwordField, resetForm);
bindEnterSubmit(confirmField, resetForm);

emailField.native.addEventListener('input', () => {
	clearAlert(emailAlert);
	setTextFieldError(emailField, emailError);
});

codeField.native.addEventListener('input', () => {
	clearAlert(resetAlert);
	setTextFieldError(codeField, codeError);
});

passwordField.native.addEventListener('blur', () => {
	passwordTouched = true;
	validateResetPassword(true);
});

passwordField.native.addEventListener('input', () => {
	clearAlert(resetAlert);
	if (passwordTouched) {
		validateResetPassword(true);
	} else if (passwordField.value) {
		setTextFieldError(passwordField, passwordError);
	}

	if (confirmTouched) {
		validateResetConfirm(true);
	}
});

confirmField.native.addEventListener('blur', () => {
	confirmTouched = true;
	validateResetConfirm(true);
});

confirmField.native.addEventListener('input', () => {
	clearAlert(resetAlert);
	if (confirmTouched) {
		validateResetConfirm(true);
	}
});

emailForm.addEventListener('submit', async event => {
	event.preventDefault();
	clearAlert(emailAlert);
	setTextFieldError(emailField, emailError);

	const email = emailField.value.trim();
	if (!email) {
		setTextFieldError(emailField, emailError, '请输入邮箱');
		emailField.native.focus();
		return;
	}

	if (!validateEmailFormat(email)) {
		setTextFieldError(emailField, emailError, '邮箱格式不正确');
		emailField.native.focus();
		return;
	}

	setButtonBusy(sendButton, true, '正在发送…');
	try {
		await apiJson<{ ok: boolean }>('POST', '/api/auth/forgot-password', { email });
		resetEmail = email;
		resetAlert.hidden = true;
		sentAlert.textContent = '如果您的账号存在，那么我们已把代码发送至您的邮箱，如果无法找到请检查垃圾箱';
		sentAlert.hidden = false;
		emailStep.hidden = true;
		resetStep.hidden = false;
		clearResetErrors();
		resetPasswordToggles();
		codeField.value = '';
		passwordField.value = '';
		confirmField.value = '';
		codeField.native.focus();
		setButtonBusy(sendButton, false);
	} catch (error) {
		setAlert(emailAlert, 'error', errorMessage(error));
		setButtonBusy(sendButton, false);
	}
});

resetForm.addEventListener('submit', async event => {
	event.preventDefault();
	clearAlert(resetAlert);
	setTextFieldError(codeField, codeError);

	let firstInvalid: SoberTextFieldElement | null = null;
	const code = codeField.value.trim();
	if (!/^\d{8}$/.test(code)) {
		setTextFieldError(codeField, codeError, '请输入 8 位数字验证码');
		firstInvalid = codeField;
	}

	passwordTouched = true;
	if (!validateResetPassword(true)) {
		firstInvalid ??= passwordField;
	}

	confirmTouched = true;
	if (!validateResetConfirm(true)) {
		firstInvalid ??= confirmField;
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	setButtonBusy(resetSubmit, true, '正在重置…');
	try {
		await apiJson<void>('POST', '/api/auth/reset-password', {
			email: resetEmail,
			code,
			newPassword: passwordField.value
		});
		setButtonBusy(resetSubmit, false);
		resetStep.hidden = true;
		loginLinks.hidden = true;
		successBlock.hidden = false;
		clearResetErrors();
		resetPasswordToggles();
		codeField.value = '';
		passwordField.value = '';
		confirmField.value = '';
		successLoginLink.focus();
	} catch (error) {
		setAlert(resetAlert, 'error', errorMessage(error));
		setButtonBusy(resetSubmit, false);
	}
});

changeEmailButton.addEventListener('click', showEmailStep);
sendButton.addEventListener('click', () => emailForm.requestSubmit());
resetSubmit.addEventListener('click', () => resetForm.requestSubmit());
successLoginLink.addEventListener('click', () => {
	location.assign(PAGE_URLS.login);
});

byId('auth-retry').addEventListener('click', () => {
	void loadPage();
});

await applyTheme();
await loadPage();
