import '../sober-components';
import { PAGE_URLS } from '../constants';
import {
	ApiError,
	type AccessLists,
	type AccessListEntry,
	addAccessListEntry,
	apiJson,
	apiRequest,
	createAdminUser,
	getAdminUsers,
	getAccessLists,
	getAdminSettings,
	reloadAdminSettings,
	removeAccessListEntry,
	setAccessListEnabled,
	updateAdminSettings,
	type SetupDefaults,
	type User
} from '../api';
import { createPhosphorIcon } from '../phosphor-icons';
import { applyTheme } from '../theme';
import {
	addPasswordToggle,
	bindEnterSubmit,
	configureField,
	setTextFieldError,
	type SoberTextFieldElement
} from '../sober-field';
import {
	applySiteFavicon,
	bindChoiceRow,
	byId,
	clearAlert,
	errorMessage,
	formatDateTime,
	initShell,
	loadSiteState,
	openConfirmDialog,
	setAlert,
	setButtonBusy,
	showSnackbar,
	validateEmailFormat,
	validatePlayerName,
	type SoberDialogElement
} from '../ui';
import { createSiteSettingsController } from '../site-settings-form';
import { siteSettingsSectionsHtml } from '../site-settings-markup';

type BusyButton = HTMLElement & { disabled: boolean };
type SoberToggle = HTMLElement & { checked: boolean; disabled: boolean; value: string };
type AccessListType = 'whitelist' | 'blacklist';

let currentAdmin: User;
const USER_PAGE_SIZE = 20;
let users: User[] = [];
let totalUsers = 0;
let filteredUsers = 0;
let currentPage = 1;
let pageSize = USER_PAGE_SIZE;
let usersLoading = false;
let usersRequestId = 0;
let searchTimer: number | undefined;
let editingUser: User | null = null;
let userFilter = 'all';
type UserSortKey = 'uid' | 'player' | 'uuid' | 'status' | 'created';
type SortDirection = 'asc' | 'desc';
let userSortKey: UserSortKey = 'uid';
let userSortDirection: SortDirection = 'desc';
const SORT_LABELS: Record<UserSortKey, string> = {
	uid: 'UID',
	player: '账号',
	uuid: '档案 UUID',
	status: '身份',
	created: '注册时间'
};
let accessLists: AccessLists | null = null;
let accessLoading = false;
let settingsLoaded = false;

const loadingCard = byId('admin-loading');
const errorCard = byId('admin-error');
const errorAlert = byId('admin-error-alert');
const forbiddenCard = byId('admin-forbidden');
const content = byId('admin-content');
const pageAlert = byId('admin-alert');

const tabs = byId<HTMLElement & { value: string }>('admin-tabs');
const panels: Record<string, HTMLElement> = {
	users: byId('admin-panel-users'),
	access: byId('admin-panel-access'),
	settings: byId('admin-panel-settings')
};

const searchInput = byId<SoberTextFieldElement>('admin-search');
const filterTrigger = byId('admin-filter-trigger');
const filterItems = [...document.querySelectorAll<HTMLElement>('#admin-filter-menu s-popup-menu-item')];
const refreshButton = byId<BusyButton>('admin-refresh');
const countText = byId('admin-count');
const emptyState = byId('admin-empty');
const emptyText = byId('admin-empty-text');
const sortButtons = [...document.querySelectorAll<HTMLButtonElement>('#admin-user-table s-thead .table-sort')];
const clearFiltersButton = byId('admin-clear-filters');
const tableWrap = byId('admin-table-wrap');
const userRows = byId('admin-user-rows');
const pagination = byId('admin-pagination');
const pagePrevButton = byId<BusyButton>('admin-page-prev');
const pageNextButton = byId<BusyButton>('admin-page-next');
const pageInfo = byId('admin-page-info');

const editDialog = byId<SoberDialogElement>('edit-user-dialog');
const editForm = byId<HTMLFormElement>('edit-user-form');
const editEmail = byId('edit-user-email');
const editAlert = byId('edit-user-alert');
const editProfileInput = byId<SoberTextFieldElement>('edit-profile-name');
const editProfileError = byId('edit-profile-name-error');
const editProfileHint = byId('edit-profile-name-hint');
const editPasswordInput = byId<SoberTextFieldElement>('edit-password');
const editPasswordError = byId('edit-password-error');
const editIsAdminInput = byId<SoberToggle>('edit-is-admin');
const editSuspendedInput = byId<SoberToggle>('edit-suspended');
const editSelfHint = byId('edit-self-hint');
const editDeletionBlock = byId('edit-deletion-block');
const editDeletionStatus = byId('edit-deletion-status');
const editDismissInput = byId<SoberToggle>('edit-dismiss-deletion');
const editCancelButton = byId('edit-user-cancel');
const editSubmitButton = byId<BusyButton>('edit-user-submit');

const createUserButton = byId('admin-create-user');
const createDialog = byId<SoberDialogElement>('create-user-dialog');
const createForm = byId<HTMLFormElement>('create-user-form');
const createAlert = byId('create-user-alert');
const createEmailInput = byId<SoberTextFieldElement>('create-user-email');
const createEmailError = byId('create-user-email-error');
const createProfileInput = byId<SoberTextFieldElement>('create-user-profile-name');
const createProfileError = byId('create-user-profile-name-error');
const createCancelButton = byId('create-user-cancel');
const createSubmitButton = byId<BusyButton>('create-user-submit');

const createResultDialog = byId<SoberDialogElement>('create-user-result-dialog');
const createResultEmail = byId('create-user-result-email');
const createResultPassword = byId('create-user-result-password');
const createResultAlert = byId('create-user-result-alert');
const createResultCopy = byId('create-user-result-copy');
const createResultClose = byId('create-user-result-close');

const settingsSections = byId('admin-settings-sections');
settingsSections.innerHTML = siteSettingsSectionsHtml({ extended: true });

const settingsForm = byId<HTMLFormElement>('admin-settings-form');
const settingsAlert = byId('admin-settings-alert');
const settingsSubmit = byId<BusyButton>('admin-settings-submit');
const settingsReloadButton = byId<BusyButton>('admin-settings-reload');
const settingsController = createSiteSettingsController({
	form: settingsForm,
	mode: 'admin',
	extended: true,
	onChange: () => clearAlert(settingsAlert)
});

const accessAlert = byId('access-alert');

interface AccessListElements {
	type: AccessListType;
	switchInput: SoberToggle;
	addButton: HTMLElement;
	list: HTMLUListElement;
	count: HTMLElement;
	toolbar: HTMLElement;
	filterToggle: HTMLElement;
	filterField: HTMLElement;
	filterInput: SoberTextFieldElement;
}

function createAccessElements(type: AccessListType): AccessListElements {
	return {
		type,
		switchInput: byId<SoberToggle>(`${type}-enabled`),
		addButton: byId(`${type}-add`),
		list: byId<HTMLUListElement>(`${type}-entries`),
		count: byId(`${type}-count`),
		toolbar: byId(`access-toolbar-${type}`),
		filterToggle: byId(`${type}-filter-toggle`),
		filterField: byId(`${type}-filter-field`),
		filterInput: byId<SoberTextFieldElement>(`${type}-filter`)
	};
}

const accessElements: Record<AccessListType, AccessListElements> = {
	blacklist: createAccessElements('blacklist'),
	whitelist: createAccessElements('whitelist')
};

const accessAddDialog = byId<SoberDialogElement>('access-add-dialog');
const accessAddForm = byId<HTMLFormElement>('access-add-form');
const accessAddTitle = byId('access-add-title');
const accessAddAlert = byId('access-add-alert');
const accessAddInput = byId<SoberTextFieldElement>('access-add-input');
const accessAddError = byId('access-add-error');
const accessAddRadios = [...document.querySelectorAll<SoberToggle & { value: string }>('s-radio-button[name="access-add-player-type"]')];
const accessAddCancel = byId('access-add-cancel');
const accessAddSubmit = byId<BusyButton>('access-add-submit');

let accessAddListType: AccessListType = 'blacklist';

const ACCESS_UUID_PATTERN = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
const ACCESS_PLAYER_NAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

function wireChoiceRow(control: HTMLElement) {
	const row = control.closest<HTMLElement>('.choice-row, .switch-row');
	if (row) {
		bindChoiceRow(row, control);
	}
}

function redirectIfUnauthorized(error: unknown) {
	if (error instanceof ApiError && error.status === 401) {
		location.assign(PAGE_URLS.login);
		return true;
	}

	return false;
}

function selectedValue(radios: (SoberToggle & { value: string })[], fallback: string) {
	return radios.find(radio => radio.checked)?.value ?? fallback;
}

function selectedAccessPlayerType() {
	return selectedValue(accessAddRadios, 'mojang') as 'mojang' | 'snowmelt';
}

function updateAccessAddFieldLabel() {
	const label = selectedAccessPlayerType() === 'mojang' ? '正版账号 UUID 或玩家名' : 'Snowmelt 用户邮箱或玩家名';
	accessAddInput.label = label;
	accessAddInput.native.setAttribute('aria-label', label);
}

configureField(searchInput, '搜索账号', 'off');
configureField(editProfileInput, '玩家名', 'off');
configureField(editPasswordInput, '重置密码（留空则不修改）', 'new-password');
configureField(accessAddInput, '正版账号 UUID 或玩家名', 'off');
configureField(createEmailInput, '邮箱', 'off');
configureField(createProfileInput, '玩家名（可选）', 'off');
addPasswordToggle(editPasswordInput);
bindEnterSubmit(editProfileInput, editForm);
bindEnterSubmit(editPasswordInput, editForm);
bindEnterSubmit(accessAddInput, accessAddForm);
bindEnterSubmit(createEmailInput, createForm);
bindEnterSubmit(createProfileInput, createForm);

for (const [input, errorElement] of [
	[createEmailInput, createEmailError],
	[createProfileInput, createProfileError]
] as const) {
	input.native.addEventListener('input', () => {
		setTextFieldError(input, errorElement);
		clearAlert(createAlert);
	});
}

for (const input of [editIsAdminInput, editSuspendedInput, editDismissInput, ...accessAddRadios]) {
	wireChoiceRow(input);
}

for (const type of ['blacklist', 'whitelist'] as const) {
	wireChoiceRow(accessElements[type].switchInput);
}

accessAddRadios.forEach(radio => {
	radio.addEventListener('change', () => {
		setTextFieldError(accessAddInput, accessAddError);
		updateAccessAddFieldLabel();
	});
});
accessAddInput.native.addEventListener('input', () => {
	setTextFieldError(accessAddInput, accessAddError);
});
updateAccessAddFieldLabel();

function filterLabel(value: string) {
	if (value === 'normal') {
		return '普通账号';
	}

	if (value === 'deletion') {
		return '待处理删除请求';
	}

	if (value === 'admin') {
		return '管理员';
	}

	if (value === 'suspended') {
		return '已封禁';
	}

	return '全部账号';
}

function updateFilterTrigger() {
	const active = userFilter !== 'all';
	filterTrigger.setAttribute('type', active ? 'filled-tonal' : 'outlined');
	filterTrigger.setAttribute('aria-label', active ? `筛选账号，当前：${filterLabel(userFilter)}` : '筛选账号');
	filterTrigger.setAttribute('aria-haspopup', 'menu');
	for (const item of filterItems) {
		const itemActive = item.getAttribute('value') === userFilter;
		item.classList.toggle('is-active', itemActive);
		if (itemActive) {
			item.setAttribute('aria-current', 'true');
		} else {
			item.removeAttribute('aria-current');
		}
	}
}

for (const item of filterItems) {
	item.addEventListener('click', () => {
		userFilter = item.getAttribute('value') ?? 'all';
		currentPage = 1;
		updateFilterTrigger();
		void fetchUsers();
	});
}
updateFilterTrigger();

for (const button of sortButtons) {
	button.addEventListener('click', () => {
		const key = button.dataset.sort as UserSortKey;
		if (key === userSortKey) {
			userSortDirection = userSortDirection === 'asc' ? 'desc' : 'asc';
		} else {
			userSortKey = key;
			userSortDirection = 'asc';
		}

		currentPage = 1;
		updateSortHeaders();
		void fetchUsers();
	});
}
updateSortHeaders();

function createCell(className?: string) {
	const cell = document.createElement('s-td');
	if (className) {
		cell.className = className;
	}

	return cell;
}

function updateSortHeaders() {
	for (const button of sortButtons) {
		const key = button.dataset.sort as UserSortKey;
		const th = button.closest('s-th');
		const active = key === userSortKey;
		if (th) {
			if (active) {
				th.setAttribute('aria-sort', userSortDirection === 'asc' ? 'ascending' : 'descending');
			} else {
				th.removeAttribute('aria-sort');
			}
		}

		const label = SORT_LABELS[key];
		button.setAttribute(
			'aria-label',
			active ? `按 ${label} 排序，当前${userSortDirection === 'asc' ? '升序' : '降序'}` : `按 ${label} 排序`
		);
	}
}

function createLine(text: string, className: string) {
	const line = document.createElement('div');
	line.className = className;
	line.textContent = text;
	return line;
}

function shortenUuid(uuid: string) {
	return uuid.length > 13 ? `${uuid.slice(0, 8)}…${uuid.slice(-4)}` : uuid;
}

async function copyTextToClipboard(text: string) {
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// Fall back to execCommand below when clipboard permission is unavailable.
	}

	const textarea = document.createElement('textarea');
	textarea.value = text;
	textarea.setAttribute('readonly', '');
	textarea.style.position = 'fixed';
	textarea.style.opacity = '0';
	document.body.appendChild(textarea);
	textarea.select();
	const copied = document.execCommand('copy');
	textarea.remove();
	return copied;
}

async function copyProfileUuid(uuid: string) {
	const copied = await copyTextToClipboard(uuid);
	showSnackbar(copied ? '已复制档案 UUID' : '复制失败，请稍后重试', copied ? 'success' : 'error');
}

function renderUserRow(user: User) {
	const isSelf = user.email === currentAdmin.email;
	const row = document.createElement('s-tr');
	row.className = 'compact-user-row';

	const uidCell = createCell('cell-uid');
	uidCell.append(createLine(String(user.uid), 'mono table-secondary'));

	const profileName = user.profileName?.trim();
	const playerCell = createCell('cell-player');
	if (profileName) {
		playerCell.append(
			createLine(profileName, 'table-primary'),
			createLine(user.email, 'table-secondary')
		);
	} else {
		playerCell.append(createLine(user.email, 'table-primary table-email-only'));
	}

	const uuidCell = createCell('cell-uuid');
	const profileUuid = user.profileUuid;
	if (profileUuid) {
		const uuidGroup = document.createElement('div');
		uuidGroup.className = 'uuid-value';

		const tooltip = document.createElement('s-tooltip');
		tooltip.setAttribute('align', 'top');
		const shortUuid = document.createElement('span');
		shortUuid.slot = 'trigger';
		shortUuid.className = 'mono uuid-short';
		shortUuid.textContent = shortenUuid(profileUuid);
		shortUuid.setAttribute('aria-label', `档案 UUID ${profileUuid}`);
		const fullUuid = document.createElement('span');
		fullUuid.className = 'uuid-tooltip-full mono';
		fullUuid.textContent = profileUuid;
		tooltip.append(shortUuid, fullUuid);

		const copyButton = document.createElement('s-icon-button');
		copyButton.className = 'uuid-copy';
		copyButton.setAttribute('aria-label', `复制档案 UUID ${profileUuid}`);
		copyButton.title = '复制档案 UUID';
		copyButton.append(createPhosphorIcon('copy', { 'aria-hidden': 'true' }));
		copyButton.addEventListener('click', () => void copyProfileUuid(profileUuid));

		uuidGroup.append(tooltip, copyButton);
		uuidCell.append(uuidGroup);
	} else {
		uuidCell.append(createLine('-', 'mono table-secondary'));
	}

	const statusCell = createCell('cell-status');
	statusCell.append(createLine(user.isAdmin ? '管理员' : '普通用户', 'table-primary table-role'));
	const statusText = [
		user.suspended ? '已封禁' : '',
		user.deletionRequestedAt ? `删除请求 ${formatDateTime(user.deletionRequestedAt)}` : ''
	]
		.filter(Boolean)
		.join('，');
	if (statusText) {
		statusCell.append(
			createLine(statusText, user.suspended ? 'table-secondary table-status-banned' : 'table-secondary')
		);
	}

	const createdCell = createCell('cell-created');
	createdCell.append(createLine(formatDateTime(user.createdAt), 'table-secondary'));

	const actionsCell = createCell('cell-actions');

	const manageButton = document.createElement('s-icon-button');
	manageButton.className = 'table-action';
	manageButton.setAttribute('aria-label', `管理账号 ${user.email}`);
	manageButton.title = '管理账号';
	manageButton.append(createPhosphorIcon('gear-six', { 'aria-hidden': 'true' }));
	manageButton.addEventListener('click', () => openEditDialog(user));
	actionsCell.appendChild(manageButton);

	if (isSelf) {
		const disabledDelete = document.createElement('span');
		disabledDelete.className = 'table-action is-disabled';
		disabledDelete.setAttribute('role', 'button');
		disabledDelete.setAttribute('aria-disabled', 'true');
		disabledDelete.setAttribute('aria-label', '不能删除当前登录账号');
		disabledDelete.title = '不能删除当前登录账号';
		disabledDelete.tabIndex = -1;
		disabledDelete.append(createPhosphorIcon('trash', { 'aria-hidden': 'true' }));
		actionsCell.appendChild(disabledDelete);
	} else {
		const deleteButton = document.createElement('s-icon-button');
		deleteButton.className = 'table-action is-danger';
		deleteButton.setAttribute('aria-label', `删除账号 ${user.email}`);
		deleteButton.title = '删除账号';
		deleteButton.append(createPhosphorIcon('trash', { 'aria-hidden': 'true' }));
		deleteButton.addEventListener('click', () => void handleDeleteUser(user));
		actionsCell.appendChild(deleteButton);
	}

	row.append(uidCell, playerCell, uuidCell, statusCell, createdCell, actionsCell);
	return row;
}

function updatePaginationControls() {
	const totalPages = Math.max(1, Math.ceil(filteredUsers / pageSize));
	const visible = filteredUsers > 0 && totalPages > 1;
	pagination.hidden = !visible;
	if (!visible) {
		return;
	}

	pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页`;
	pagePrevButton.disabled = usersLoading || currentPage <= 1;
	pageNextButton.disabled = usersLoading || currentPage >= totalPages;
}

function renderUsers() {
	const hasActiveControls = Boolean(searchInput.value.trim()) || userFilter !== 'all';
	countText.textContent = hasActiveControls
		? `显示 ${filteredUsers}/${totalUsers} 个账号`
		: `共 ${totalUsers} 个账号`;

	userRows.replaceChildren();
	updatePaginationControls();
	if (users.length === 0) {
		tableWrap.hidden = true;
		emptyState.hidden = false;
		emptyText.textContent =
			totalUsers === 0 ? '站点里还没有账号' : '没有符合条件的账号，可以调整搜索词或筛选条件后重试';
		clearFiltersButton.hidden = !hasActiveControls;
		return;
	}

	emptyState.hidden = true;
	tableWrap.hidden = false;
	users.forEach(user => {
		userRows.appendChild(renderUserRow(user));
	});
}

async function fetchUsers() {
	const requestId = ++usersRequestId;
	usersLoading = true;
	updatePaginationControls();
	const query = searchInput.value.trim();

	try {
		const data = await getAdminUsers({
			page: currentPage,
			pageSize,
			sort: userSortKey,
			order: userSortDirection,
			filter: userFilter,
			...(query ? { query } : {})
		});
		if (requestId !== usersRequestId) {
			return;
		}

		users = data.users;
		totalUsers = data.total;
		filteredUsers = data.filteredTotal;
		currentPage = data.page;
		pageSize = data.pageSize;
		usersLoading = false;
		loadingCard.hidden = true;
		errorCard.hidden = true;
		forbiddenCard.hidden = true;
		content.hidden = false;
		renderUsers();
	} catch (error) {
		if (requestId !== usersRequestId) {
			return;
		}

		usersLoading = false;
		if (error instanceof ApiError && error.status === 401) {
			location.assign(PAGE_URLS.login);
			return;
		}

		if (error instanceof ApiError && error.status === 403) {
			loadingCard.hidden = true;
			content.hidden = true;
			forbiddenCard.hidden = false;
			return;
		}

		loadingCard.hidden = true;
		content.hidden = true;
		errorCard.hidden = false;
		setAlert(errorAlert, 'error', `加载用户列表失败：${errorMessage(error)}`);
	}
}

function openEditDialog(user: User) {
	editingUser = user;
	clearAlert(editAlert);
	setTextFieldError(editProfileInput, editProfileError);
	setTextFieldError(editPasswordInput, editPasswordError);

	const isSelf = user.email === currentAdmin.email;
	editEmail.textContent = `账号：${user.email}`;
	editProfileInput.value = user.profileName ?? '';
	const profileLabel = user.isAdmin ? '玩家名（可选）' : '玩家名';
	editProfileInput.label = profileLabel;
	editProfileInput.native.setAttribute('aria-label', profileLabel);
	editProfileHint.textContent = user.isAdmin
		? '可选，留空则不设置；填写时为 3 到 16 位字母、数字或下划线'
		: '3 到 16 位字母、数字或下划线';
	editPasswordInput.value = '';
	editIsAdminInput.checked = user.isAdmin;
	editSuspendedInput.checked = user.suspended;
	editIsAdminInput.disabled = isSelf;
	editSuspendedInput.disabled = isSelf;
	editSelfHint.hidden = !isSelf;

	const hasDeletionRequest = Boolean(user.deletionRequestedAt);
	editDeletionBlock.hidden = !hasDeletionRequest;
	editDismissInput.checked = false;
	if (hasDeletionRequest) {
		editDeletionStatus.textContent = `该账号已于 ${formatDateTime(user.deletionRequestedAt)} 提交删除请求`;
	}

	editDialog.showed = true;
	editProfileInput.native.focus();
}

function openCreateUserDialog() {
	clearAlert(createAlert);
	setTextFieldError(createEmailInput, createEmailError);
	setTextFieldError(createProfileInput, createProfileError);
	createEmailInput.value = '';
	createProfileInput.value = '';
	createDialog.showed = true;
	createEmailInput.native.focus();
}

function showCreateUserResult(email: string, password: string) {
	createResultEmail.textContent = email;
	createResultPassword.textContent = password;
	clearAlert(createResultAlert);
	createResultDialog.showed = true;
}

async function handleCreateSubmit() {
	clearAlert(createAlert);
	setTextFieldError(createEmailInput, createEmailError);
	setTextFieldError(createProfileInput, createProfileError);

	let firstInvalid: SoberTextFieldElement | null = null;
	const email = createEmailInput.value.trim();
	if (!email) {
		setTextFieldError(createEmailInput, createEmailError, '请输入邮箱');
		firstInvalid ??= createEmailInput;
	} else if (!validateEmailFormat(email)) {
		setTextFieldError(createEmailInput, createEmailError, '邮箱格式不正确');
		firstInvalid ??= createEmailInput;
	}

	const profileName = createProfileInput.value.trim();
	if (profileName && !validatePlayerName(profileName)) {
		setTextFieldError(createProfileInput, createProfileError, '玩家名只能包含字母、数字和下划线，长度为 3 到 16 个字符');
		firstInvalid ??= createProfileInput;
	}

	if (firstInvalid) {
		firstInvalid.native.focus();
		return;
	}

	setButtonBusy(createSubmitButton, true, '正在创建…');
	try {
		const created = await createAdminUser({
			email,
			...(profileName ? { profileName } : {})
		});
		searchInput.value = '';
		userFilter = 'all';
		currentPage = 1;
		updateFilterTrigger();
		createDialog.showed = false;
		await fetchUsers();
		clearAlert(pageAlert);
		setAlert(pageAlert, 'success', `已创建账号 ${created.email}`);
		showCreateUserResult(created.email, created.generatedPassword);
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(createAlert, 'error', errorMessage(error));
	} finally {
		setButtonBusy(createSubmitButton, false);
	}
}

async function handleDeleteUser(user: User) {
	clearAlert(pageAlert);
	const confirmed = await openConfirmDialog({
		title: '删除账号',
		message: `将永久删除 ${user.email} 及其所有登录凭证，无法恢复`,
		confirmText: '删除账号',
		danger: true
	});
	if (!confirmed) {
		return;
	}

	try {
		await apiRequest<void>(`/api/admin/users/${encodeURIComponent(user.email)}`, { method: 'DELETE' });
		await fetchUsers();
		setAlert(pageAlert, 'success', `已删除 ${user.email}`);
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(pageAlert, 'error', `删除 ${user.email} 失败：${errorMessage(error)}`);
	}
}

async function handleEditSubmit() {
	if (!editingUser) {
		return;
	}

	clearAlert(editAlert);
	setTextFieldError(editProfileInput, editProfileError);
	setTextFieldError(editPasswordInput, editPasswordError);

	const target = editingUser;
	const isSelf = target.email === currentAdmin.email;
	const profileName = editProfileInput.value.trim();
	const password = editPasswordInput.value;
	const payload: Record<string, unknown> = {};

	if (profileName) {
		if (!validatePlayerName(profileName)) {
			setTextFieldError(editProfileInput, editProfileError, '玩家名只能包含字母、数字和下划线，长度为 3 到 16 个字符');
			editProfileInput.native.focus();
			return;
		}

		if (profileName !== (target.profileName ?? '')) {
			payload.profileName = profileName;
		}
	} else if (!target.isAdmin) {
		setTextFieldError(editProfileInput, editProfileError, '玩家名不能为空');
		editProfileInput.native.focus();
		return;
	} else if (target.profileName) {
		payload.profileName = '';
	}

	if (password) {
		payload.password = password;
	}

	if (!isSelf) {
		if (editIsAdminInput.checked !== target.isAdmin) {
			payload.isAdmin = editIsAdminInput.checked;
		}

		if (editSuspendedInput.checked !== target.suspended) {
			payload.suspended = editSuspendedInput.checked;
		}
	}

	if (target.deletionRequestedAt && editDismissInput.checked) {
		payload.dismissDeletionRequest = true;
	}

	if (Object.keys(payload).length === 0) {
		setAlert(editAlert, 'warning', '没有修改任何字段');
		return;
	}

	setButtonBusy(editSubmitButton, true, '正在保存…');
	try {
		const updated = await apiJson<User>(
			'PATCH',
			`/api/admin/users/${encodeURIComponent(target.email)}`,
			payload
		);
		editDialog.showed = false;
		setButtonBusy(editSubmitButton, false);
		await fetchUsers();
		setAlert(pageAlert, 'success', `已更新账号 ${updated.email}`);
	} catch (error) {
		setButtonBusy(editSubmitButton, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(editAlert, 'error', errorMessage(error));
	}
}

async function handleSettingsSave() {
	clearAlert(settingsAlert);
	const result = settingsController.validate();
	if (result.firstInvalid) {
		result.firstInvalid.native.focus();
		return;
	}

	if (!result.payload) {
		return;
	}

	setButtonBusy(settingsSubmit, true, '正在保存…');
	try {
		const updated = await updateAdminSettings(result.payload);
		settingsController.fill(updated);
		applySiteFavicon(updated.faviconUrl);
		setAlert(settingsAlert, 'success', '设置已保存');
		settingsLoaded = true;
	} catch (error) {
		setButtonBusy(settingsSubmit, false);
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(settingsAlert, 'error', errorMessage(error));
		return;
	}

	setButtonBusy(settingsSubmit, false);
}

async function loadSettings() {
	if (settingsLoaded) {
		return;
	}

	try {
		const defaults: SetupDefaults = await getAdminSettings();
		settingsController.fill(defaults);
		applySiteFavicon(defaults.faviconUrl);
		settingsLoaded = true;
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(settingsAlert, 'error', `加载设置失败：${errorMessage(error)}`);
	}
}

function renderAccessList(type: AccessListType) {
	const elements = accessElements[type];
	const entries = accessLists?.[type]?.entries ?? [];
	const query = elements.filterInput.value.trim().toLowerCase();
	const normalizedQuery = query.replaceAll('-', '');
	const filteredEntries = query
		? entries.filter(entry => {
				const typeText = entry.playerType === 'mojang' ? '正版账号' : 'snowmelt 用户';
				const identifier = entry.identifier.toLowerCase();
				const playerName = (entry.playerName ?? '').toLowerCase();
				return identifier.includes(query)
					|| identifier.replaceAll('-', '').includes(normalizedQuery)
					|| playerName.includes(query)
					|| typeText.includes(query);
			})
		: entries;
	elements.list.replaceChildren();
	elements.count.textContent = `共 ${filteredEntries.length} 人`;

	if (entries.length === 0) {
		const item = document.createElement('li');
		item.className = 'access-empty';
		item.textContent = type === 'blacklist' ? '黑名单为空' : '白名单为空';
		elements.list.appendChild(item);
		return;
	}

	if (filteredEntries.length === 0) {
		const item = document.createElement('li');
		item.className = 'access-empty';
		item.textContent = '没有匹配的条目';
		elements.list.appendChild(item);
		return;
	}

	for (const entry of filteredEntries) {
		const item = document.createElement('li');
		item.className = 'access-entry';

		const copy = document.createElement('div');
		copy.className = 'access-entry-copy';
		const typeLabel = document.createElement('span');
		typeLabel.className = 'access-entry-type';
		typeLabel.textContent = entry.playerType === 'mojang' ? '正版账号' : 'Snowmelt 用户';
		const displayName = entry.playerName?.trim()
			|| (entry.playerType === 'mojang' ? '未知正版账号' : entry.identifier);
		const tooltip = document.createElement('s-tooltip');
		tooltip.setAttribute('align', 'top');
		const nameElement = document.createElement('span');
		nameElement.slot = 'trigger';
		nameElement.className = 'access-entry-id';
		nameElement.textContent = displayName;
		nameElement.setAttribute(
			'aria-label',
			entry.playerType === 'mojang' ? `${displayName}，UUID：${entry.identifier}` : `${displayName}，邮箱：${entry.identifier}`
		);
		const detail = document.createElement('span');
		detail.className = 'access-entry-tooltip';
		detail.textContent = entry.playerType === 'mojang' ? `UUID：${entry.identifier}` : `邮箱：${entry.identifier}`;
		tooltip.append(nameElement, detail);
		copy.append(typeLabel, tooltip);

		const removeButton = document.createElement('s-button');
		removeButton.setAttribute('type', 'text');
		removeButton.className = 'table-action danger-button';
		removeButton.textContent = '移除';
		removeButton.setAttribute('aria-label', `从名单移除 ${entry.identifier}`);
		removeButton.addEventListener('click', () => void handleRemoveAccessEntry(type, entry));
		item.append(copy, removeButton);
		elements.list.appendChild(item);
	}
}

function renderAccessLists() {
	if (!accessLists) {
		return;
	}

	for (const type of ['blacklist', 'whitelist'] as const) {
		const elements = accessElements[type];
		elements.switchInput.checked = accessLists[type].enabled;
		renderAccessList(type);
	}
}

async function loadAccessLists() {
	if (accessLists || accessLoading) {
		return;
	}

	accessLoading = true;
	clearAlert(accessAlert);
	try {
		accessLists = await getAccessLists();
		renderAccessLists();
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(accessAlert, 'error', `加载黑白名单失败：${errorMessage(error)}`);
	} finally {
		accessLoading = false;
	}
}

async function handleAccessToggle(type: AccessListType) {
	if (!accessLists) {
		return;
	}

	const elements = accessElements[type];
	const next = elements.switchInput.checked;
	clearAlert(accessAlert);
	elements.switchInput.disabled = true;
	try {
		await setAccessListEnabled(type, next);
		accessLists[type].enabled = next;
	} catch (error) {
		elements.switchInput.checked = !next;
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(accessAlert, 'error', errorMessage(error));
	} finally {
		elements.switchInput.disabled = false;
	}
}

function openAccessAddDialog(type: AccessListType) {
	if (!accessLists) {
		return;
	}

	accessAddListType = type;
	clearAlert(accessAddAlert);
	setTextFieldError(accessAddInput, accessAddError);
	accessAddInput.value = '';
	accessAddTitle.textContent = type === 'blacklist' ? '添加黑名单' : '添加白名单';
	accessAddRadios.forEach(radio => {
		radio.checked = radio.value === 'mojang';
	});
	updateAccessAddFieldLabel();
	accessAddDialog.showed = true;
	requestAnimationFrame(() => accessAddInput.native.focus());
}

async function handleAccessAddSubmit() {
	if (!accessLists) {
		return;
	}

	clearAlert(accessAddAlert);
	setTextFieldError(accessAddInput, accessAddError);
	const playerType = selectedAccessPlayerType();
	const identifier = accessAddInput.value.trim();

	if (!identifier) {
		setTextFieldError(accessAddInput, accessAddError, playerType === 'mojang' ? '请输入正版账号 UUID 或玩家名' : '请输入 Snowmelt 用户邮箱或玩家名');
		accessAddInput.native.focus();
		return;
	}

	if (playerType === 'mojang') {
		if (!ACCESS_UUID_PATTERN.test(identifier) && !ACCESS_PLAYER_NAME_PATTERN.test(identifier)) {
			setTextFieldError(accessAddInput, accessAddError, '请输入合法的正版账号 UUID 或玩家名');
			accessAddInput.native.focus();
			return;
		}
	} else {
		const isEmail = identifier.includes('@');
		if (isEmail) {
			if (!validateEmailFormat(identifier)) {
				setTextFieldError(accessAddInput, accessAddError, '请输入合法的邮箱地址');
				accessAddInput.native.focus();
				return;
			}
		} else if (!ACCESS_PLAYER_NAME_PATTERN.test(identifier)) {
			setTextFieldError(accessAddInput, accessAddError, '请输入合法的 Snowmelt 用户邮箱或玩家名');
			accessAddInput.native.focus();
			return;
		}
	}

	const resolvingName = playerType === 'mojang'
		? !ACCESS_UUID_PATTERN.test(identifier)
		: !identifier.includes('@');
	setButtonBusy(accessAddSubmit, true, resolvingName ? '正在查询…' : '正在添加…');
	try {
		const entry = await addAccessListEntry(accessAddListType, playerType, identifier);
		accessLists[accessAddListType].entries.push(entry);
		closeAccessFilter(accessAddListType);
		accessAddDialog.showed = false;
		setAlert(accessAlert, 'success', `已添加到${accessAddListType === 'blacklist' ? '黑名单' : '白名单'}`);
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(accessAddAlert, 'error', errorMessage(error));
	} finally {
		setButtonBusy(accessAddSubmit, false);
	}
}

async function handleRemoveAccessEntry(type: AccessListType, entry: AccessListEntry) {
	if (!accessLists) {
		return;
	}

	clearAlert(accessAlert);
	try {
		await removeAccessListEntry(type, entry.id);
		accessLists[type].entries = accessLists[type].entries.filter(item => item.id !== entry.id);
		renderAccessList(type);
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(accessAlert, 'error', errorMessage(error));
	}
}

function setTab(value: string) {
	const selected = value in panels ? value : 'users';
	clearAlert(pageAlert);
	for (const [key, panel] of Object.entries(panels)) {
		panel.hidden = key !== selected;
	}

	if (selected === 'access') {
		void loadAccessLists();
	} else if (selected === 'settings') {
		void loadSettings();
	}
}

tabs.addEventListener('change', () => {
	setTab(tabs.value);
});

const accessFilterClosers = new Map<AccessListType, () => void>();

function cancelAccessFilterClose(type: AccessListType) {
	const cleanup = accessFilterClosers.get(type);
	if (cleanup) {
		cleanup();
	}
}

function openAccessFilter(type: AccessListType) {
	const elements = accessElements[type];
	elements.toolbar.classList.add('is-filtering');
	elements.toolbar.classList.remove('is-closing');
	cancelAccessFilterClose(type);
	elements.filterField.removeAttribute('inert');
	window.setTimeout(() => {
		if (elements.toolbar.classList.contains('is-filtering')) {
			elements.filterInput.native.focus();
		}
	}, 180);
}

function closeAccessFilter(type: AccessListType, focusToggle = false) {
	const elements = accessElements[type];
	const wasOpen = elements.toolbar.classList.contains('is-filtering') || elements.toolbar.classList.contains('is-closing');
	if (!wasOpen) {
		if (elements.filterInput.value !== '') {
			elements.filterInput.value = '';
		}
		renderAccessList(type);
		return;
	}

	cancelAccessFilterClose(type);
	elements.toolbar.classList.remove('is-filtering');
	elements.toolbar.classList.add('is-closing');
	elements.filterField.setAttribute('inert', '');
	if (elements.filterInput.value !== '') {
		elements.filterInput.value = '';
	}
	renderAccessList(type);

	let timer = 0;
	const cleanup = () => {
		elements.filterField.removeEventListener('transitionend', onTransitionEnd);
		window.clearTimeout(timer);
		elements.toolbar.classList.remove('is-closing');
		accessFilterClosers.delete(type);
		if (focusToggle && !elements.toolbar.classList.contains('is-filtering')) {
			elements.filterToggle.focus();
		}
	};
	const onTransitionEnd = (event: TransitionEvent) => {
		if (event.target === elements.filterField && event.propertyName === 'width') {
			cleanup();
		}
	};
	elements.filterField.addEventListener('transitionend', onTransitionEnd);
	timer = window.setTimeout(cleanup, 320);
	accessFilterClosers.set(type, cleanup);
}

for (const type of ['blacklist', 'whitelist'] as const) {
	const elements = accessElements[type];
	elements.filterInput.native.setAttribute('aria-label', type === 'blacklist' ? '过滤黑名单' : '过滤白名单');
	elements.filterInput.native.setAttribute('autocomplete', 'off');
	elements.switchInput.addEventListener('change', () => void handleAccessToggle(type));
	elements.addButton.addEventListener('click', () => openAccessAddDialog(type));
	elements.filterToggle.addEventListener('click', () => openAccessFilter(type));
	elements.filterInput.native.addEventListener('input', () => renderAccessList(type));
	elements.filterInput.native.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			closeAccessFilter(type, true);
		}
	});
	elements.filterInput.native.addEventListener('blur', () => {
		if (elements.filterInput.value.trim() !== '') {
			return;
		}

		window.setTimeout(() => {
			if (document.activeElement === elements.filterInput.native) {
				return;
			}

			if (elements.filterInput.value.trim() === '') {
				closeAccessFilter(type);
			}
		}, 150);
	});
}

accessAddCancel.addEventListener('click', () => {
	accessAddDialog.showed = false;
});
accessAddDialog.addEventListener('closed', () => {
	clearAlert(accessAddAlert);
	setTextFieldError(accessAddInput, accessAddError);
});
accessAddSubmit.addEventListener('click', () => accessAddForm.requestSubmit());
accessAddForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleAccessAddSubmit();
});

searchInput.native.addEventListener('input', () => {
	window.clearTimeout(searchTimer);
	searchTimer = window.setTimeout(() => {
		currentPage = 1;
		void fetchUsers();
	}, 200);
});
clearFiltersButton.addEventListener('click', () => {
	window.clearTimeout(searchTimer);
	searchInput.value = '';
	userFilter = 'all';
	currentPage = 1;
	updateFilterTrigger();
	void fetchUsers();
	searchInput.native.focus();
});
pagePrevButton.addEventListener('click', () => {
	if (usersLoading || currentPage <= 1) {
		return;
	}

	currentPage -= 1;
	void fetchUsers();
});
pageNextButton.addEventListener('click', () => {
	const totalPages = Math.max(1, Math.ceil(filteredUsers / pageSize));
	if (usersLoading || currentPage >= totalPages) {
		return;
	}

	currentPage += 1;
	void fetchUsers();
});

refreshButton.addEventListener('click', async () => {
	if (refreshButton.disabled) {
		return;
	}

	clearAlert(pageAlert);
	refreshButton.disabled = true;
	refreshButton.setAttribute('aria-busy', 'true');
	try {
		await fetchUsers();
	} finally {
		refreshButton.disabled = false;
		refreshButton.removeAttribute('aria-busy');
	}
});

createUserButton.addEventListener('click', openCreateUserDialog);
createCancelButton.addEventListener('click', () => {
	createDialog.showed = false;
});
createDialog.addEventListener('closed', () => {
	clearAlert(createAlert);
	setTextFieldError(createEmailInput, createEmailError);
	setTextFieldError(createProfileInput, createProfileError);
});
createSubmitButton.addEventListener('click', () => createForm.requestSubmit());
createForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleCreateSubmit();
});
createResultClose.addEventListener('click', () => {
	createResultDialog.showed = false;
});
createResultDialog.addEventListener('closed', () => {
	clearAlert(createResultAlert);
	createResultPassword.textContent = '';
	createResultEmail.textContent = '';
});
createResultCopy.addEventListener('click', async () => {
	try {
		await navigator.clipboard.writeText(createResultPassword.textContent ?? '');
		setAlert(createResultAlert, 'success', '已复制初始密码');
	} catch {
		setAlert(createResultAlert, 'error', '复制失败，请手动选择密码复制');
	}
});

editCancelButton.addEventListener('click', () => {
	editDialog.showed = false;
});
editDialog.addEventListener('closed', () => {
	editingUser = null;
	clearAlert(editAlert);
	setTextFieldError(editProfileInput, editProfileError);
	setTextFieldError(editPasswordInput, editPasswordError);
});
editSubmitButton.addEventListener('click', () => editForm.requestSubmit());
editForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleEditSubmit();
});

settingsSubmit.addEventListener('click', () => settingsForm.requestSubmit());
settingsForm.addEventListener('submit', event => {
	event.preventDefault();
	void handleSettingsSave();
});
settingsReloadButton.addEventListener('click', async () => {
	clearAlert(settingsAlert);
	setButtonBusy(settingsReloadButton, true, '正在重载…');
	try {
		const updated = await reloadAdminSettings();
		settingsController.fill(updated);
		applySiteFavicon(updated.faviconUrl);
		settingsLoaded = true;
		setAlert(settingsAlert, 'success', '已从 .env 重载配置');
	} catch (error) {
		if (redirectIfUnauthorized(error)) {
			return;
		}

		setAlert(settingsAlert, 'error', `重载配置失败：${errorMessage(error)}`);
	} finally {
		setButtonBusy(settingsReloadButton, false);
	}
});

byId('admin-back-account').addEventListener('click', () => {
	location.assign(PAGE_URLS.account);
});

byId('admin-retry').addEventListener('click', () => {
	void loadPage();
});

async function loadPage() {
	clearAlert(pageAlert);
	loadingCard.hidden = false;
	errorCard.hidden = true;
	forbiddenCard.hidden = true;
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

		currentAdmin = user;
		initShell('admin', user, config);
		if (!user.isAdmin) {
			loadingCard.hidden = true;
			forbiddenCard.hidden = false;
			return;
		}

		await fetchUsers();
		setTab('users');
	} catch (error) {
		loadingCard.hidden = true;
		errorCard.hidden = false;
		setAlert(errorAlert, 'error', `加载页面失败：${errorMessage(error)}`);
	}
}

await applyTheme();
initShell('admin', null, null);
await loadPage();
