import '../sober-components';
import { PAGE_URLS } from '../constants';
import { apiJson, type SiteConfig, type User } from '../api';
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
	byId,
	clearAlert,
	errorMessage,
	loadSiteState,
	setAlert,
	setButtonBusy,
	validateEmailFormat
} from '../ui';

const MODE_COPY = {
	login: {
		title: '登录 Snowmelt',
		switchText: '还没有账号？',
		switchAction: '注册',
		documentTitle: '登录 - Snowmelt'
	},
	register: {
		title: '注册账号',
		switchText: '已有账号？',
		switchAction: '返回登录',
		documentTitle: '注册 - Snowmelt'
	}
} as const;

let siteConfig: SiteConfig;
let mode: keyof typeof MODE_COPY = 'login';
let loginPasswordTouched = false;
let registerPasswordTouched = false;
let registerConfirmTouched = false;

const authTitle = byId('auth-title');
const authLoading = byId('auth-loading');
const authError = byId('auth-error');
const authErrorAlert = byId('auth-error-alert');
const authContent = byId('auth-content');
const authLinks = byId('auth-links');
const modeSwitchRow = byId('mode-switch-row');
const modeSwitchText = byId('mode-switch-text');
const modeSwitchButton = byId<HTMLElement>('mode-switch-button');
const modeSwitchButtonLabel = byId('mode-switch-button-label');
const registerEmailHint = byId('register-email-hint');

const loginForm = byId<HTMLFormElement>('login-form');
const loginEmail = byId<SoberTextFieldElement>('login-email');
const loginPassword = byId<SoberTextFieldElement>('login-password');
const loginEmailError = byId('login-email-error');
const loginPasswordError = byId('login-password-error');
const loginSubmit = byId<HTMLElement & { disabled: boolean }>('login-submit');
const loginAlert = byId('login-alert');

const registerForm = byId<HTMLFormElement>('register-form');
const registerEmail = byId<SoberTextFieldElement>('register-email');
const registerPassword = byId<SoberTextFieldElement>('register-password');
const registerConfirm = byId<SoberTextFieldElement>('register-password-confirm');
const registerEmailError = byId('register-email-error');
const registerPasswordError = byId('register-password-error');
const registerConfirmError = byId('register-password-confirm-error');
const registerSubmit = byId<HTMLElement & { disabled: boolean }>('register-submit');
const registerAlert = byId('register-alert');

const loginPasswordToggle = addPasswordToggle(loginPassword);
const registerPasswordToggle = addPasswordToggle(registerPassword);
const registerConfirmToggle = addPasswordToggle(registerConfirm);
const resetPasswordToggles = () => {
	setPasswordVisibility(loginPassword, loginPasswordToggle, false);
	setPasswordVisibility(registerPassword, registerPasswordToggle, false);
	setPasswordVisibility(registerConfirm, registerConfirmToggle, false);
};

function validatePasswordPresence(field: SoberTextFieldElement, errorElement: HTMLElement, showError: boolean) {
	if (!field.value) {
		if (showError) {
			setTextFieldError(field, errorElement, '不能为空');
		}

		return false;
	}

	setTextFieldError(field, errorElement);
	return true;
}

function validateRegisterConfirm(showError: boolean) {
	const value = registerConfirm.value;
	if (!value) {
		if (showError) {
			setTextFieldError(registerConfirm, registerConfirmError, '不能为空');
		}

		return false;
	}

	if (value !== registerPassword.value) {
		if (showError) {
			setTextFieldError(registerConfirm, registerConfirmError, '两次输入的密码不一致');
		}

		return false;
	}

	setTextFieldError(registerConfirm, registerConfirmError);
	return true;
}

function clearFormErrors() {
	setTextFieldError(loginEmail, loginEmailError);
	setTextFieldError(loginPassword, loginPasswordError);
	setTextFieldError(registerEmail, registerEmailError);
	setTextFieldError(registerPassword, registerPasswordError);
	setTextFieldError(registerConfirm, registerConfirmError);
	loginPasswordTouched = false;
	registerPasswordTouched = false;
	registerConfirmTouched = false;
}

interface ViewTransitionDocument extends Document {
	startViewTransition(callback: () => void): { finished: Promise<void> };
}

function updateModeDom() {
	const copy = MODE_COPY[mode];
	authTitle.textContent = copy.title;
	document.title = copy.documentTitle;
	loginForm.hidden = mode !== 'login';
	registerForm.hidden = mode !== 'register';
	clearAlert(loginAlert);
	clearAlert(registerAlert);
	clearFormErrors();
	resetPasswordToggles();
	modeSwitchText.textContent = copy.switchText;
	modeSwitchButtonLabel.textContent = copy.switchAction;
	const showRegisterSwitch = mode === 'register' || siteConfig.selfRegistrationAllowed;
	authLinks.hidden = !showRegisterSwitch;
	if (showRegisterSwitch) {
		if (!modeSwitchRow.isConnected) {
			authLinks.prepend(modeSwitchRow);
		}

		modeSwitchRow.hidden = false;
	} else {
		modeSwitchRow.remove();
	}

	const targetPath = mode === 'register' ? PAGE_URLS.register : PAGE_URLS.login;
	if (location.pathname !== targetPath) {
		history.replaceState(null, '', targetPath);
	}
}

function setMode(nextMode: keyof typeof MODE_COPY, moveFocus = true) {
	if (nextMode === 'register' && !siteConfig.selfRegistrationAllowed) {
		return;
	}

	mode = nextMode;
	const targetForm = mode === 'login' ? loginForm : registerForm;
	const targetInput = mode === 'login' ? loginEmail : registerEmail;
	const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const transitionDocument = document as Partial<ViewTransitionDocument>;
	if (moveFocus && transitionDocument.startViewTransition && !prefersReducedMotion) {
		const transition = transitionDocument.startViewTransition(() => {
			updateModeDom();
		});
		void transition.finished.then(() => {
			targetInput.native.focus();
		});
		return;
	}

	updateModeDom();
	if (moveFocus) {
		targetInput.native.focus();
		if (!transitionDocument.startViewTransition && !prefersReducedMotion) {
			targetForm.classList.remove('auth-form-enter');
			void targetForm.offsetWidth;
			targetForm.classList.add('auth-form-enter');
		}
	}
}

async function loadPage() {
	authLoading.hidden = false;
	authError.hidden = true;
	authContent.hidden = true;

	try {
		const { config, user } = await loadSiteState();
		if (!config.hasAdmin) {
			location.replace(PAGE_URLS.setup);
			return;
		}

		if (user) {
			location.replace(PAGE_URLS.account);
			return;
		}

		siteConfig = config;
		if (config.selfRegistrationEmailSuffixes.length > 0) {
			registerEmailHint.textContent = `当前只允许以下邮箱后缀注册：${config.selfRegistrationEmailSuffixes
				.map(suffix => '@' + suffix)
				.join('、')}`;
			registerEmailHint.hidden = false;
		} else {
			registerEmailHint.hidden = true;
		}

		authLoading.hidden = true;
		authContent.hidden = false;
		const wantsRegister =
			location.pathname === PAGE_URLS.register || new URLSearchParams(location.search).get('mode') === 'register';
		setMode(wantsRegister && config.selfRegistrationAllowed ? 'register' : 'login', false);
	} catch (error) {
		authLoading.hidden = true;
		authError.hidden = false;
		setAlert(authErrorAlert, 'error', `无法读取站点配置：${errorMessage(error)}`);
	}
}

configureField(loginEmail, '邮箱', 'username');
configureField(loginPassword, '密码', 'current-password');
configureField(registerEmail, '邮箱', 'email');
configureField(registerPassword, '密码', 'new-password');
configureField(registerConfirm, '确认密码', 'new-password');

bindEnterSubmit(loginEmail, loginForm);
bindEnterSubmit(loginPassword, loginForm);
bindEnterSubmit(registerEmail, registerForm);
bindEnterSubmit(registerPassword, registerForm);
bindEnterSubmit(registerConfirm, registerForm);

loginEmail.native.addEventListener('input', () => {
	clearAlert(loginAlert);
	setTextFieldError(loginEmail, loginEmailError);
});

loginPassword.native.addEventListener('blur', () => {
	loginPasswordTouched = true;
	validatePasswordPresence(loginPassword, loginPasswordError, true);
});

loginPassword.native.addEventListener('input', () => {
	clearAlert(loginAlert);
	if (loginPasswordTouched) {
		validatePasswordPresence(loginPassword, loginPasswordError, true);
	} else if (loginPassword.value) {
		setTextFieldError(loginPassword, loginPasswordError);
	}
});

registerEmail.native.addEventListener('input', () => {
	clearAlert(registerAlert);
	setTextFieldError(registerEmail, registerEmailError);
});

registerPassword.native.addEventListener('blur', () => {
	registerPasswordTouched = true;
	validatePasswordPresence(registerPassword, registerPasswordError, true);
	if (registerConfirmTouched) {
		validateRegisterConfirm(true);
	}
});

registerPassword.native.addEventListener('input', () => {
	clearAlert(registerAlert);
	if (registerPasswordTouched) {
		validatePasswordPresence(registerPassword, registerPasswordError, true);
	} else if (registerPassword.value) {
		setTextFieldError(registerPassword, registerPasswordError);
	}

	if (registerConfirmTouched) {
		validateRegisterConfirm(true);
	}
});

registerConfirm.native.addEventListener('blur', () => {
	registerConfirmTouched = true;
	validateRegisterConfirm(true);
});

registerConfirm.native.addEventListener('input', () => {
	clearAlert(registerAlert);
	if (registerConfirmTouched) {
		validateRegisterConfirm(true);
	}
});

modeSwitchButton.addEventListener('click', () => {
	setMode(mode === 'login' ? 'register' : 'login');
});

loginSubmit.addEventListener('click', () => loginForm.requestSubmit());
registerSubmit.addEventListener('click', () => registerForm.requestSubmit());

loginForm.addEventListener('submit', async event => {
	event.preventDefault();
	clearAlert(loginAlert);
	let firstInvalid: SoberTextFieldElement | null = null;

	const email = loginEmail.value.trim();
	if (!email) {
		setTextFieldError(loginEmail, loginEmailError, '请输入邮箱');
		firstInvalid = loginEmail;
	} else if (!validateEmailFormat(email)) {
		setTextFieldError(loginEmail, loginEmailError, '邮箱格式不正确');
		firstInvalid = loginEmail;
	} else {
		setTextFieldError(loginEmail, loginEmailError);
	}

	loginPasswordTouched = true;
	if (!validatePasswordPresence(loginPassword, loginPasswordError, true)) {
		firstInvalid ??= loginPassword;
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	setButtonBusy(loginSubmit, true, '正在登录…');
	try {
		await apiJson<User>('POST', '/api/auth/login', { email, password: loginPassword.value });
		location.assign(PAGE_URLS.account);
	} catch (error) {
		setAlert(loginAlert, 'error', errorMessage(error));
		setButtonBusy(loginSubmit, false);
	}
});

registerForm.addEventListener('submit', async event => {
	event.preventDefault();
	clearAlert(registerAlert);
	let firstInvalid: SoberTextFieldElement | null = null;

	const email = registerEmail.value.trim();
	if (!email) {
		setTextFieldError(registerEmail, registerEmailError, '请输入邮箱');
		firstInvalid = registerEmail;
	} else if (!validateEmailFormat(email)) {
		setTextFieldError(registerEmail, registerEmailError, '邮箱格式不正确');
		firstInvalid = registerEmail;
	} else {
		setTextFieldError(registerEmail, registerEmailError);
	}

	registerPasswordTouched = true;
	if (!validatePasswordPresence(registerPassword, registerPasswordError, true)) {
		firstInvalid ??= registerPassword;
	} else if (registerPassword.value.length < 8) {
		setTextFieldError(registerPassword, registerPasswordError, '密码至少需要 8 个字符');
		firstInvalid ??= registerPassword;
	}

	registerConfirmTouched = true;
	if (!validateRegisterConfirm(true)) {
		firstInvalid ??= registerConfirm;
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	setButtonBusy(registerSubmit, true, '正在注册…');
	try {
		await apiJson<{ message: string }>('POST', '/api/auth/register', {
			email,
			password: registerPassword.value
		});
		try {
			sessionStorage.setItem('snowmelt-verify-email', email);
		} catch {
			// sessionStorage may be unavailable in restrictive browser modes
		}

		location.assign(PAGE_URLS.verifyEmail);
	} catch (error) {
		setAlert(registerAlert, 'error', errorMessage(error));
		setButtonBusy(registerSubmit, false);
	}
});

byId('auth-retry').addEventListener('click', () => {
	void loadPage();
});

await applyTheme();
await loadPage();
