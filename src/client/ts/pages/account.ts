import '../sober-components';
import { PAGE_URLS } from '../constants';
import {
	ApiError,
	apiForm,
	apiJson,
	apiRequest,
	type SiteConfig,
	type User
} from '../api';
import { applyTheme } from '../theme';
import {
	addPasswordToggle,
	bindEnterSubmit,
	configureField,
	setTextFieldError,
	type SoberTextFieldElement
} from '../sober-field';
import {
	bindChoiceRow,
	byId,
	clearAlert,
	errorMessage,
	formatDateTime,
	initShell,
	loadSiteState,
	openConfirmDialog,
	setAlert,
	showSnackbar,
	setButtonBusy,
	validatePlayerName,
	type SoberDialogElement
} from '../ui';
import { inferModelType } from 'skinview-utils';
import {
	isSkinAnimationPaused,
	renderSkinCanvas,
	setSkinAnimationPaused,
	updateSkinCanvasAccessibility
} from '../skin-renderer';

type BusyButton = HTMLElement & { disabled: boolean };
type SoberToggle = HTMLElement & { checked: boolean };

let siteConfig: SiteConfig;
let currentUser: User;
let nameCooldownTimer: number | undefined;
let wizardStep = 1;

const loadingCard = byId('account-loading');
const errorCard = byId('account-error');
const errorAlert = byId('account-error-alert');
const content = byId('account-content');

const forcePasswordPanel = byId('force-password-panel');
const forcePasswordForm = byId<HTMLFormElement>('force-password-form');
const forcePasswordAlert = byId('force-password-alert');
const forceNewPasswordField = byId<SoberTextFieldElement>('force-new-password');
const forceNewPasswordError = byId('force-new-password-error');
const forceConfirmPasswordField = byId<SoberTextFieldElement>('force-confirm-password');
const forceConfirmPasswordError = byId('force-confirm-password-error');
const forcePasswordSubmit = byId<BusyButton>('force-password-submit');

const profileView = byId('account-profile-view');
const wizardPanel = byId('profile-wizard');
const skinCanvas = byId<HTMLCanvasElement>('skin-canvas');
const skinAnimationToggle = byId('skin-animation-toggle');
const skinAnimationTooltip = byId('skin-animation-tooltip');

const actionSkin = byId('action-skin');
const actionName = byId('action-name');
const actionManage = byId('action-manage');

const skinDialog = byId<SoberDialogElement>('skin-dialog');
const skinForm = byId<HTMLFormElement>('skin-form');
const skinAlert = byId('skin-alert');
const skinFileInput = byId<HTMLInputElement>('skin-file');
const skinPickButton = byId('skin-pick');
const skinFilename = byId('skin-filename');
const skinFileError = byId('skin-file-error');
const skinModelRadios = [...document.querySelectorAll<SoberToggle & { value: string }>('s-radio-button[name="skin-model"]')];
const skinRemoveButton = byId<BusyButton>('skin-remove-button');
const skinCancelButton = byId('skin-cancel');
const skinUploadButton = byId<BusyButton>('skin-upload-submit');
const skinDialogPreview = byId('skin-dialog-preview');
const skinDialogCanvas = byId<HTMLCanvasElement>('skin-dialog-canvas');

let skinDialogPreviewUrl: string | null = null;
let skinDialogPreviewToken = 0;

const nameDialog = byId<SoberDialogElement>('name-dialog');
const nameForm = byId<HTMLFormElement>('name-form');
const nameAlert = byId('name-alert');
const nameCurrent = byId('name-current');
const nameInput = byId<SoberTextFieldElement>('name-input');
const nameInputError = byId('name-input-error');
const nameAvailability = byId('name-availability');
const nameCooldownHint = byId('name-cooldown-hint');
const nameCancelButton = byId('name-cancel');
const nameSubmitButton = byId<BusyButton>('name-submit');

const manageDialog = byId<SoberDialogElement>('manage-dialog');
const passwordForm = byId<HTMLFormElement>('password-form');
const currentPasswordField = byId<SoberTextFieldElement>('current-password');
const newPasswordField = byId<SoberTextFieldElement>('new-password');
const confirmPasswordField = byId<SoberTextFieldElement>('confirm-password');
const currentPasswordError = byId('current-password-error');
const newPasswordError = byId('new-password-error');
const confirmPasswordError = byId('confirm-password-error');
const passwordAlert = byId('password-alert');
const passwordSubmit = byId<BusyButton>('password-submit');
const manageClose = byId('manage-close');

const deletionStatus = byId('deletion-status');
const deletionAlert = byId('deletion-alert');
const deletionNote = byId('deletion-note');
const deletionRequestButton = byId<BusyButton>('deletion-request-button');
const deletionCancelButton = byId<BusyButton>('deletion-cancel-button');
const deletionConfirmDialog = byId<SoberDialogElement>('deletion-confirm-dialog');
const deletionConfirmForm = byId<HTMLFormElement>('deletion-confirm-form');
const deletionConfirmAlert = byId('deletion-confirm-alert');
const deletionPasswordField = byId<SoberTextFieldElement>('deletion-password');
const deletionPasswordError = byId('deletion-password-error');
const deletionConfirmCancel = byId('deletion-confirm-cancel');
const deletionConfirmSubmit = byId<BusyButton>('deletion-confirm-submit');

const wizardDots = [...document.querySelectorAll<HTMLElement>('[data-wizard-dot]')];
const wizardKicker = byId('wizard-kicker');
const wizardTitle = byId('wizard-title');
const wizardAlert = byId('wizard-alert');
const wizardNameForm = byId<HTMLFormElement>('wizard-name-form');
const wizardNameField = byId<SoberTextFieldElement>('wizard-name');
const wizardNameError = byId('wizard-name-error');
const wizardNext = byId<BusyButton>('wizard-next');
const wizardSkinForm = byId<HTMLFormElement>('wizard-skin-form');
const wizardSkinFile = byId<HTMLInputElement>('wizard-skin-file');
const wizardSkinPick = byId('wizard-skin-pick');
const wizardSkinFilename = byId('wizard-skin-filename');
const wizardSkinError = byId('wizard-skin-error');
const wizardSkinRadios = [...document.querySelectorAll<SoberToggle & { value: string }>('s-radio-button[name="wizard-skin-model"]')];
const wizardSkinSkip = byId('wizard-skin-skip');
const wizardSkinFinish = byId<BusyButton>('wizard-skin-finish');

function fieldError(field: SoberTextFieldElement, element: HTMLElement, message?: string) {
	setTextFieldError(field, element, message);
}

function redirectIfUnauthorized(error: unknown) {
	if (error instanceof ApiError && error.status === 401) {
		location.assign(PAGE_URLS.login);
		return true;
	}

	return false;
}

function hasProfile(user: User) {
	return Boolean(user.profileUuid && user.profileName);
}

function wireRadioRows(name: string) {
	document.querySelectorAll<SoberToggle & { value: string }>(`s-radio-button[name="${name}"]`).forEach(radio => {
		const row = radio.closest<HTMLElement>('.choice-row');
		if (row) {
			bindChoiceRow(row, radio);
		}
	});
}

function selectedRadio(name: string) {
	const radios = [...document.querySelectorAll<SoberToggle & { value: string }>(`s-radio-button[name="${name}"]`)];
	return radios.find(radio => radio.checked)?.value ?? 'classic';
}

function setSkinModel(name: string, slim: boolean) {
	const value = slim ? 'slim' : 'classic';
	document.querySelectorAll<SoberToggle & { value: string }>(`s-radio-button[name="${name}"]`).forEach(radio => {
		radio.checked = radio.value === value;
	});
}

function updateSkinAnimationToggle() {
	const paused = isSkinAnimationPaused(skinCanvas);
	const label = paused ? '播放动画' : '暂停动画';
	skinAnimationToggle.classList.toggle('is-paused', paused);
	skinAnimationToggle.setAttribute('aria-label', label);
	skinAnimationTooltip.textContent = label;
}

async function refreshSkinCanvas() {
	const hasSkin = Boolean(currentUser.skinHash && currentUser.skinUrl);
	updateSkinCanvasAccessibility(skinCanvas, currentUser.profileName, hasSkin);
	const rendered = await renderSkinCanvas(skinCanvas, hasSkin ? currentUser.skinUrl : null, currentUser.skinSlim);
	if (!rendered) {
		skinCanvas.setAttribute('aria-label', '当前浏览器无法显示 3D 皮肤预览');
	}
	updateSkinAnimationToggle();
}

async function detectSkinSlim(file: File): Promise<boolean | null> {
	try {
		const bitmap = await createImageBitmap(file);
		try {
			const canvas = document.createElement('canvas');
			canvas.width = bitmap.width;
			canvas.height = bitmap.height;
			const context = canvas.getContext('2d', { willReadFrequently: true });
			if (!context) {
				return null;
			}

			context.drawImage(bitmap, 0, 0);
			return inferModelType(canvas) === 'slim';
		} finally {
			bitmap.close();
		}
	} catch {
		return null;
	}
}

async function autoSelectSkinModel(input: HTMLInputElement, file: File, radioName: string) {
	const initialValue = selectedRadio(radioName);
	const slim = await detectSkinSlim(file);
	if (slim === null || input.files?.[0] !== file || selectedRadio(radioName) !== initialValue) {
		return;
	}

	setSkinModel(radioName, slim);
}

function renderIdentity() {
	byId('account-email').textContent = currentUser.email;
	byId('account-profile-name').textContent = currentUser.profileName ?? '未设置';
	byId('account-uuid').textContent = currentUser.profileUuid ?? '未设置';
	byId('account-role').textContent = currentUser.isAdmin ? '管理员' : '普通用户';
	byId('account-created-at').textContent = formatDateTime(currentUser.createdAt);

	const statusRow = byId('account-status-row');
	if (currentUser.deletionRequestedAt) {
		statusRow.hidden = false;
		byId('account-status').textContent = `已申请删除账号（${formatDateTime(currentUser.deletionRequestedAt)}）`;
	} else {
		statusRow.hidden = true;
		byId('account-status').textContent = '';
	}
}

function renderProfileView() {
	profileView.hidden = false;
	wizardPanel.hidden = true;
	renderIdentity();
	void refreshSkinCanvas();
}

function clearForcePasswordErrors() {
	fieldError(forceNewPasswordField, forceNewPasswordError);
	fieldError(forceConfirmPasswordField, forceConfirmPasswordError);
	clearAlert(forcePasswordAlert);
}

function showForcePasswordPanel() {
	profileView.hidden = true;
	wizardPanel.hidden = true;
	forcePasswordPanel.hidden = false;
	forceNewPasswordField.value = '';
	forceConfirmPasswordField.value = '';
	clearForcePasswordErrors();
}

async function handleForcePasswordSubmit() {
	clearForcePasswordErrors();

	const newPassword = forceNewPasswordField.value;
	const confirmPassword = forceConfirmPasswordField.value;
	let firstInvalid: SoberTextFieldElement | null = null;
	const fail = (field: SoberTextFieldElement, element: HTMLElement, message: string) => {
		fieldError(field, element, message);
		firstInvalid ??= field;
	};

	if (!newPassword) {
		fail(forceNewPasswordField, forceNewPasswordError, '请输入新密码');
	}

	if (!confirmPassword) {
		fail(forceConfirmPasswordField, forceConfirmPasswordError, '请再次输入新密码');
	} else if (newPassword && confirmPassword !== newPassword) {
		fail(forceConfirmPasswordField, forceConfirmPasswordError, '两次输入的新密码不一致');
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	setButtonBusy(forcePasswordSubmit, true, '正在修改…');
	try {
		const updated = await apiJson<User>('PUT', '/api/user/password/forced', { newPassword });
		currentUser = updated;
		forcePasswordPanel.hidden = true;
		forceNewPasswordField.value = '';
		forceConfirmPasswordField.value = '';
		setButtonBusy(forcePasswordSubmit, false);

		if (hasProfile(currentUser)) {
			renderProfileView();
		} else {
			openWizard();
		}
	} catch (error) {
		setButtonBusy(forcePasswordSubmit, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		const message = errorMessage(error);
		if (message.includes('初始密码')) {
			fieldError(forceNewPasswordField, forceNewPasswordError, message);
			forceNewPasswordField.native.focus();
		} else {
			setAlert(forcePasswordAlert, 'error', message);
		}
	}
}

function clearWizardErrors() {
	fieldError(wizardNameField, wizardNameError);
	clearAlert(wizardAlert);
	wizardSkinError.hidden = true;
	wizardSkinError.textContent = '';
	wizardSkinFile.removeAttribute('aria-invalid');
}

function updateWizardHeader() {
	const totalSteps = siteConfig.selfSkinChangeAllowed ? 2 : 1;
	wizardKicker.textContent = `第 ${wizardStep} 步，共 ${totalSteps} 步`;
	wizardDots.forEach(dot => {
		const step = Number(dot.dataset.wizardDot);
		dot.hidden = step > totalSteps;
		dot.classList.toggle('is-active', step <= wizardStep);
	});
	const stepTwoActive = wizardStep === 2;
	wizardTitle.textContent = stepTwoActive ? '设置皮肤' : '创建游戏档案';
}

function setWizardStep(step: number) {
	wizardStep = step;
	wizardNameForm.hidden = step !== 1;
	wizardSkinForm.hidden = step !== 2;
	clearWizardErrors();
	updateWizardHeader();
}

function openWizard() {
	profileView.hidden = true;
	wizardPanel.hidden = false;
	wizardNameField.value = '';
	wizardSkinFile.value = '';
	wizardSkinFilename.textContent = '尚未选择文件';
	wizardSkinError.hidden = true;
	setSkinModel('wizard-skin-model', false);
	setWizardStep(1);
}

function finishWizard() {
	setButtonBusy(wizardNext, false);
	setButtonBusy(wizardSkinFinish, false);
	renderProfileView();
	wizardNameField.value = '';
	wizardSkinFile.value = '';
}

function renderDeletionState() {
	const requested = Boolean(currentUser.deletionRequestedAt);
	if (requested) {
		deletionRequestButton.hidden = true;
		deletionCancelButton.hidden = false;
		deletionCancelButton.disabled = false;
		deletionNote.hidden = true;
		setAlert(
			deletionStatus,
			'warning',
			`已于 ${formatDateTime(currentUser.deletionRequestedAt)} 提交删除请求，在管理员处理前可以撤销`
		);
		return;
	}

	deletionCancelButton.hidden = true;
	clearAlert(deletionStatus);
	if (!siteConfig.selfDataDeletionRequestAllowed) {
		deletionRequestButton.hidden = true;
		deletionNote.textContent = '站点当前未开放自助删除请求';
		deletionNote.hidden = false;
		return;
	}

	deletionRequestButton.hidden = false;
	deletionRequestButton.disabled = false;
	deletionNote.hidden = true;
}

function formatNameChangeInterval(ms: number) {
	if (ms < 60_000) {
		return `${Math.max(1, Math.round(ms / 1000))} 秒`;
	}

	const totalMinutes = Math.round(ms / 60_000);
	if (totalMinutes < 60) {
		return `${totalMinutes} 分钟`;
	}

	const totalHours = Math.floor(totalMinutes / 60);
	if (totalHours < 24) {
		const minutes = totalMinutes % 60;
		return minutes > 0 ? `${totalHours} 小时 ${minutes} 分钟` : `${totalHours} 小时`;
	}

	const days = Math.floor(totalHours / 24);
	const hours = totalHours % 24;
	return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`;
}

function renderNameAvailability() {
	window.clearTimeout(nameCooldownTimer);
	nameCooldownTimer = undefined;

	const interval = siteConfig.selfNameChangeInterval;
	const hasCooldown = siteConfig.selfNameChangeAllowed && Number.isFinite(interval) && interval > 0;
	if (hasCooldown) {
		nameCooldownHint.textContent = `改名后，需要 ${formatNameChangeInterval(interval)}才能再次改名`;
		nameCooldownHint.hidden = false;
	} else {
		nameCooldownHint.textContent = '';
		nameCooldownHint.hidden = true;
	}

	if (!siteConfig.selfNameChangeAllowed) {
		nameInput.native.disabled = true;
		nameSubmitButton.disabled = true;
		nameAvailability.textContent = '站点当前不允许自行修改玩家名';
		nameAvailability.hidden = false;
		return;
	}

	if (hasCooldown && currentUser.nameChangedAt) {
		const baseline = new Date(currentUser.nameChangedAt);
		const nextAllowed = new Date(baseline.getTime() + interval);
		if (Date.now() < nextAllowed.getTime()) {
			nameInput.native.disabled = true;
			nameSubmitButton.disabled = true;
			nameAvailability.textContent = `下次可改名时间：${formatDateTime(nextAllowed)}`;
			nameAvailability.hidden = false;
			const delay = Math.min(Math.max(250, nextAllowed.getTime() - Date.now() + 250), 2_147_483_647);
			nameCooldownTimer = window.setTimeout(() => {
				renderNameAvailability();
			}, delay);
			return;
		}
	}

	nameInput.native.disabled = false;
	nameSubmitButton.disabled = false;
	nameAvailability.hidden = true;
	nameAvailability.textContent = '';
}

function syncSkinDialog() {
	const allowed = siteConfig.selfSkinChangeAllowed;
	const hasFile = Boolean(skinFileInput.files && skinFileInput.files.length > 0);
	skinFileInput.disabled = !allowed;
	(skinPickButton as BusyButton).disabled = !allowed;
	skinUploadButton.disabled = !allowed || !hasFile;
	skinRemoveButton.hidden = !currentUser.skinHash;
	skinRemoveButton.disabled = !allowed;
	skinModelRadios.forEach(radio => {
		(radio as SoberToggle & { disabled: boolean }).disabled = !allowed;
	});

	if (!allowed) {
		setAlert(skinAlert, 'info', '站点当前不允许自行修改皮肤');
	} else {
		clearAlert(skinAlert);
	}
}

function clearSkinDialogPreview() {
	skinDialogPreviewToken += 1;
	if (skinDialogPreviewUrl) {
		URL.revokeObjectURL(skinDialogPreviewUrl);
		skinDialogPreviewUrl = null;
	}
	skinDialogPreview.hidden = true;
	skinForm.classList.remove('has-preview');
}

async function updateSkinDialogPreview() {
	const token = ++skinDialogPreviewToken;
	const file = skinFileInput.files?.[0];
	if (!file) {
		if (skinDialogPreviewUrl) {
			URL.revokeObjectURL(skinDialogPreviewUrl);
			skinDialogPreviewUrl = null;
		}
		skinDialogPreview.hidden = true;
		skinForm.classList.remove('has-preview');
		return;
	}

	const objectUrl = URL.createObjectURL(file);
	const previousUrl = skinDialogPreviewUrl;
	skinDialogPreviewUrl = objectUrl;
	skinDialogPreview.hidden = false;
	skinForm.classList.add('has-preview');
	const rendered = await renderSkinCanvas(
		skinDialogCanvas,
		objectUrl,
		selectedRadio('skin-model') === 'slim',
		{ animate: false }
	);
	if (token !== skinDialogPreviewToken) {
		if (skinDialogPreviewUrl !== objectUrl) {
			URL.revokeObjectURL(objectUrl);
		}
		return;
	}

	if (previousUrl && previousUrl !== objectUrl) {
		URL.revokeObjectURL(previousUrl);
	}

	skinDialogCanvas.setAttribute(
		'aria-label',
		rendered ? '待上传皮肤预览' : '当前浏览器无法显示 3D 皮肤预览'
	);
}

function openSkinDialog() {
	clearAlert(skinAlert);
	skinFileError.hidden = true;
	skinFileError.textContent = '';
	skinFileInput.value = '';
	skinFilename.textContent = '尚未选择文件';
	setSkinModel('skin-model', currentUser.skinSlim);
	clearSkinDialogPreview();
	syncSkinDialog();
	skinDialog.showed = true;
}

function openNameDialog() {
	clearAlert(nameAlert);
	fieldError(nameInput, nameInputError);
	nameInput.value = '';
	nameCurrent.textContent = `当前玩家名：${currentUser.profileName ?? '未设置'}`;
	renderNameAvailability();
	nameDialog.showed = true;
	nameInput.native.focus();
}

function openManageDialog() {
	clearAlert(passwordAlert);
	fieldError(currentPasswordField, currentPasswordError);
	fieldError(newPasswordField, newPasswordError);
	fieldError(confirmPasswordField, confirmPasswordError);
	currentPasswordField.value = '';
	newPasswordField.value = '';
	confirmPasswordField.value = '';
	clearAlert(deletionAlert);
	renderDeletionState();
	manageDialog.showed = true;
}

async function handleSkinUpload() {
	clearAlert(skinAlert);
	skinFileError.hidden = true;
	skinFileError.textContent = '';

	const file = skinFileInput.files?.[0];
	if (!file) {
		skinFileInput.setAttribute('aria-invalid', 'true');
		skinFileError.textContent = '请选择一张 PNG 皮肤文件';
		skinFileError.hidden = false;
		return;
	}

	const formData = new FormData();
	formData.append('model', selectedRadio('skin-model'));
	formData.append('file', file);

	setButtonBusy(skinUploadButton, true, '正在上传…');
	try {
		currentUser = await apiForm<User>('PUT', '/api/user/skin', formData);
		setButtonBusy(skinUploadButton, false);
		clearSkinDialogPreview();
		skinDialog.showed = false;
		renderProfileView();
		showSnackbar('皮肤上传成功', 'success');
	} catch (error) {
		setButtonBusy(skinUploadButton, false);
		syncSkinDialog();
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(skinAlert, 'error', errorMessage(error));
	}
}

async function handleSkinRemove() {
	clearAlert(skinAlert);
	const confirmed = await openConfirmDialog({
		title: '移除皮肤',
		message: '移除后，Minecraft 中会恢复为默认皮肤',
		confirmText: '移除皮肤',
		danger: true
	});
	if (!confirmed) {
		return;
	}

	setButtonBusy(skinRemoveButton, true, '正在移除…');
	try {
		currentUser = await apiRequest<User>('/api/user/skin', { method: 'DELETE' });
		setButtonBusy(skinRemoveButton, false);
		clearSkinDialogPreview();
		skinDialog.showed = false;
		renderProfileView();
		showSnackbar('皮肤已移除', 'success');
	} catch (error) {
		setButtonBusy(skinRemoveButton, false);
		syncSkinDialog();
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(skinAlert, 'error', errorMessage(error));
	}
}

async function handleNameSubmit() {
	clearAlert(nameAlert);
	fieldError(nameInput, nameInputError);

	const name = nameInput.value.trim();
	if (!name) {
		fieldError(nameInput, nameInputError, '请输入新的玩家名');
		nameInput.native.focus();
		return;
	}

	if (!validatePlayerName(name)) {
		fieldError(nameInput, nameInputError, '玩家名只能包含字母、数字和下划线，长度为 3 到 16 个字符');
		nameInput.native.focus();
		return;
	}

	if (name === currentUser.profileName) {
		fieldError(nameInput, nameInputError, '新玩家名与当前玩家名相同');
		nameInput.native.focus();
		return;
	}

	setButtonBusy(nameSubmitButton, true, '正在保存…');
	try {
		currentUser = await apiJson<User>('PUT', '/api/user/profile/name', { name });
		setButtonBusy(nameSubmitButton, false);
		nameDialog.showed = false;
		renderProfileView();
	} catch (error) {
		setButtonBusy(nameSubmitButton, false);
		renderNameAvailability();
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(nameAlert, 'error', errorMessage(error));
	}
}

async function handlePasswordSubmit() {
	clearAlert(passwordAlert);
	fieldError(currentPasswordField, currentPasswordError);
	fieldError(newPasswordField, newPasswordError);
	fieldError(confirmPasswordField, confirmPasswordError);

	const currentPassword = currentPasswordField.value;
	const newPassword = newPasswordField.value;
	const confirmPassword = confirmPasswordField.value;
	let firstInvalid: SoberTextFieldElement | null = null;
	const fail = (field: SoberTextFieldElement, element: HTMLElement, message: string) => {
		fieldError(field, element, message);
		firstInvalid ??= field;
	};

	if (!currentPassword) {
		fail(currentPasswordField, currentPasswordError, '请输入当前密码');
	}

	if (!newPassword) {
		fail(newPasswordField, newPasswordError, '请输入新密码');
	} else if (newPassword === currentPassword) {
		fail(newPasswordField, newPasswordError, '新密码不能与当前密码相同');
	}

	if (!confirmPassword) {
		fail(confirmPasswordField, confirmPasswordError, '请再次输入新密码');
	} else if (newPassword && confirmPassword !== newPassword) {
		fail(confirmPasswordField, confirmPasswordError, '两次输入的新密码不一致');
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	setButtonBusy(passwordSubmit, true, '正在修改…');
	try {
		await apiJson<void>('PUT', '/api/user/password', { currentPassword, newPassword });
		currentPasswordField.value = '';
		newPasswordField.value = '';
		confirmPasswordField.value = '';
		setButtonBusy(passwordSubmit, false);
		setAlert(passwordAlert, 'success', '密码已更新，之前签发给 Minecraft 启动器的登录凭证已失效');
	} catch (error) {
		setButtonBusy(passwordSubmit, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(passwordAlert, 'error', errorMessage(error));
	}
}

function openDeletionConfirmDialog() {
	clearAlert(deletionConfirmAlert);
	fieldError(deletionPasswordField, deletionPasswordError);
	deletionPasswordField.value = '';
	deletionConfirmDialog.showed = true;
	deletionPasswordField.native.focus();
}

async function submitDeletionRequest() {
	clearAlert(deletionConfirmAlert);
	fieldError(deletionPasswordField, deletionPasswordError);
	const password = deletionPasswordField.value;
	if (!password) {
		fieldError(deletionPasswordField, deletionPasswordError, '请输入当前密码');
		deletionPasswordField.native.focus();
		return;
	}

	setButtonBusy(deletionConfirmSubmit, true, '正在提交…');
	try {
		currentUser = await apiJson<User>('POST', '/api/user/deletion-request', { password });
		setButtonBusy(deletionConfirmSubmit, false);
		deletionConfirmDialog.showed = false;
		deletionPasswordField.value = '';
		renderDeletionState();
		renderIdentity();
		setAlert(deletionAlert, 'success', '删除请求已提交');
	} catch (error) {
		setButtonBusy(deletionConfirmSubmit, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		const message = errorMessage(error);
		if (message.includes('密码')) {
			fieldError(deletionPasswordField, deletionPasswordError, message);
			deletionPasswordField.native.focus();
			return;
		}

		setAlert(deletionConfirmAlert, 'error', message);
	}
}

async function handleDeletionCancel() {
	clearAlert(deletionAlert);
	const confirmed = await openConfirmDialog({
		title: '撤销删除请求',
		message: '撤销后，账号会继续保留',
		confirmText: '撤销请求'
	});
	if (!confirmed) {
		return;
	}

	setButtonBusy(deletionCancelButton, true, '正在撤销…');
	try {
		currentUser = await apiRequest<User>('/api/user/deletion-request', { method: 'DELETE' });
		setButtonBusy(deletionCancelButton, false);
		renderDeletionState();
		renderIdentity();
		setAlert(deletionAlert, 'success', '删除请求已撤销');
	} catch (error) {
		setButtonBusy(deletionCancelButton, false);
		renderDeletionState();
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(deletionAlert, 'error', errorMessage(error));
	}
}

async function handleWizardNext() {
	clearAlert(wizardAlert);
	fieldError(wizardNameField, wizardNameError);
	const name = wizardNameField.value.trim();
	if (!name) {
		fieldError(wizardNameField, wizardNameError, '玩家名不能为空');
		wizardNameField.native.focus();
		return;
	}

	if (!validatePlayerName(name)) {
		fieldError(wizardNameField, wizardNameError, '玩家名只能包含字母、数字和下划线，长度为 3 到 16 个字符');
		wizardNameField.native.focus();
		return;
	}

	setButtonBusy(wizardNext, true, '正在创建…');
	try {
		currentUser = await apiJson<User>('POST', '/api/user/profile', { name });
		setButtonBusy(wizardNext, false);
		if (siteConfig.selfSkinChangeAllowed) {
			setWizardStep(2);
		} else {
			finishWizard();
		}
	} catch (error) {
		setButtonBusy(wizardNext, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(wizardAlert, 'error', errorMessage(error));
	}
}

async function handleWizardFinish() {
	clearAlert(wizardAlert);
	const file = wizardSkinFile.files?.[0];
	if (!file) {
		finishWizard();
		return;
	}

	const formData = new FormData();
	formData.append('model', selectedRadio('wizard-skin-model'));
	formData.append('file', file);
	setButtonBusy(wizardSkinFinish, true, '正在上传…');
	try {
		currentUser = await apiForm<User>('PUT', '/api/user/skin', formData);
		setButtonBusy(wizardSkinFinish, false);
		finishWizard();
		showSnackbar('皮肤上传成功', 'success');
	} catch (error) {
		setButtonBusy(wizardSkinFinish, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(wizardAlert, 'error', errorMessage(error));
	}
}

configureField(forceNewPasswordField, '新密码', 'new-password');
configureField(forceConfirmPasswordField, '确认新密码', 'new-password');
addPasswordToggle(forceNewPasswordField);
addPasswordToggle(forceConfirmPasswordField);
bindEnterSubmit(forceNewPasswordField, forcePasswordForm);
bindEnterSubmit(forceConfirmPasswordField, forcePasswordForm);

for (const [field, error] of [
	[forceNewPasswordField, forceNewPasswordError],
	[forceConfirmPasswordField, forceConfirmPasswordError]
] as const) {
	field.native.addEventListener('input', () => {
		fieldError(field, error);
		clearAlert(forcePasswordAlert);
	});
}

configureField(wizardNameField, '玩家名', 'off');
configureField(nameInput, '新玩家名', 'off');
configureField(currentPasswordField, '当前密码', 'current-password');
configureField(newPasswordField, '新密码', 'new-password');
configureField(confirmPasswordField, '确认新密码', 'new-password');
configureField(deletionPasswordField, '当前密码', 'current-password');
addPasswordToggle(currentPasswordField);
addPasswordToggle(newPasswordField);
addPasswordToggle(confirmPasswordField);
addPasswordToggle(deletionPasswordField);

bindEnterSubmit(wizardNameField, wizardNameForm);
bindEnterSubmit(nameInput, nameForm);
bindEnterSubmit(currentPasswordField, passwordForm);
bindEnterSubmit(newPasswordField, passwordForm);
bindEnterSubmit(confirmPasswordField, passwordForm);
bindEnterSubmit(deletionPasswordField, deletionConfirmForm);

wireRadioRows('skin-model');
wireRadioRows('wizard-skin-model');

wizardNameField.native.addEventListener('input', () => {
	fieldError(wizardNameField, wizardNameError);
	clearAlert(wizardAlert);
});

nameInput.native.addEventListener('input', () => {
	fieldError(nameInput, nameInputError);
	clearAlert(nameAlert);
});

for (const [field, error] of [
	[currentPasswordField, currentPasswordError],
	[newPasswordField, newPasswordError],
	[confirmPasswordField, confirmPasswordError]
] as const) {
	field.native.addEventListener('input', () => {
		fieldError(field, error);
		clearAlert(passwordAlert);
	});
}

deletionPasswordField.native.addEventListener('input', () => {
	fieldError(deletionPasswordField, deletionPasswordError);
	clearAlert(deletionConfirmAlert);
});

skinPickButton.addEventListener('click', () => skinFileInput.click());
skinAnimationToggle.addEventListener('click', () => {
	setSkinAnimationPaused(skinCanvas, !isSkinAnimationPaused(skinCanvas));
	updateSkinAnimationToggle();
});
skinFileInput.addEventListener('change', () => {
	clearAlert(skinAlert);
	skinFileError.hidden = true;
	skinFileError.textContent = '';
	skinFileInput.removeAttribute('aria-invalid');
	const file = skinFileInput.files?.[0];
	skinFilename.textContent = file?.name ?? '尚未选择文件';
	syncSkinDialog();
	void updateSkinDialogPreview();
	if (file) {
		void autoSelectSkinModel(skinFileInput, file, 'skin-model').then(() => {
			if (skinFileInput.files?.[0] === file) {
				void updateSkinDialogPreview();
			}
		});
	}
});

for (const radio of skinModelRadios) {
	radio.addEventListener('change', () => {
		if (skinFileInput.files?.length) {
			void updateSkinDialogPreview();
		}
	});
}
skinUploadButton.addEventListener('click', () => void handleSkinUpload());
skinRemoveButton.addEventListener('click', () => void handleSkinRemove());
skinCancelButton.addEventListener('click', () => {
	clearSkinDialogPreview();
	skinDialog.showed = false;
});
skinDialog.addEventListener('closed', clearSkinDialogPreview);
skinForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleSkinUpload();
});

nameCancelButton.addEventListener('click', () => {
	nameDialog.showed = false;
});
nameForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleNameSubmit();
});
nameSubmitButton.addEventListener('click', () => void handleNameSubmit());

manageClose.addEventListener('click', () => {
	manageDialog.showed = false;
});
forcePasswordForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleForcePasswordSubmit();
});
forcePasswordSubmit.addEventListener('click', () => void handleForcePasswordSubmit());
passwordForm.addEventListener('submit', event => {
	event.preventDefault();
	void handlePasswordSubmit();
});
passwordSubmit.addEventListener('click', () => void handlePasswordSubmit());
deletionRequestButton.addEventListener('click', openDeletionConfirmDialog);
deletionCancelButton.addEventListener('click', () => void handleDeletionCancel());
deletionConfirmCancel.addEventListener('click', () => {
	deletionConfirmDialog.showed = false;
});
deletionConfirmForm.addEventListener('submit', event => {
	event.preventDefault();
	void submitDeletionRequest();
});
deletionConfirmSubmit.addEventListener('click', () => void submitDeletionRequest());
deletionConfirmDialog.addEventListener('closed', () => {
	clearAlert(deletionConfirmAlert);
	fieldError(deletionPasswordField, deletionPasswordError);
	deletionPasswordField.value = '';
});

wizardSkinPick.addEventListener('click', () => wizardSkinFile.click());
wizardSkinFile.addEventListener('change', () => {
	wizardSkinError.hidden = true;
	wizardSkinError.textContent = '';
	wizardSkinFile.removeAttribute('aria-invalid');
	const file = wizardSkinFile.files?.[0];
	wizardSkinFilename.textContent = file?.name ?? '尚未选择文件';
	if (file) {
		void autoSelectSkinModel(wizardSkinFile, file, 'wizard-skin-model');
	}
});
wizardNameForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleWizardNext();
});
wizardNext.addEventListener('click', () => void handleWizardNext());
wizardSkinSkip.addEventListener('click', () => finishWizard());
wizardSkinFinish.addEventListener('click', () => void handleWizardFinish());
wizardSkinForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleWizardFinish();
});

actionSkin.addEventListener('click', openSkinDialog);
actionName.addEventListener('click', openNameDialog);
actionManage.addEventListener('click', openManageDialog);

async function loadAccount() {
	loadingCard.hidden = false;
	errorCard.hidden = true;
	content.hidden = true;

	try {
		const { config, user } = await loadSiteState();
		if (!config.hasAdmin) {
			location.replace(PAGE_URLS.setup);
			return;
		}

		if (!user) {
			location.replace(PAGE_URLS.login);
			return;
		}

		siteConfig = config;
		currentUser = user;
		initShell('account', currentUser, siteConfig);
		loadingCard.hidden = true;
		content.hidden = false;

		if (currentUser.mustChangePassword) {
			showForcePasswordPanel();
			return;
		}

		forcePasswordPanel.hidden = true;
		if (hasProfile(currentUser)) {
			renderProfileView();
		} else {
			openWizard();
		}
	} catch (error) {
		loadingCard.hidden = true;
		errorCard.hidden = false;
		setAlert(errorAlert, 'error', `无法读取账号信息：${errorMessage(error)}`);
	}
}

byId('account-retry').addEventListener('click', () => {
	void loadAccount();
});

await applyTheme();
initShell('account', null, null);
await loadAccount();
