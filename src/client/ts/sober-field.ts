import { createPhosphorIcon } from './phosphor-icons';

export interface SoberTextFieldElement extends HTMLElement {
	value: string;
	error: boolean;
	label: string;
	readonly native: HTMLInputElement;
}

export function configureField(field: SoberTextFieldElement, label: string, autocomplete: string) {
	field.label = label;
	const labelElement = field.shadowRoot?.querySelector<HTMLElement>('.label');
	if (labelElement) {
		const surface = field.closest('s-dialog')
			? '--md-sys-color-surface-container-high'
			: '--md-sys-color-surface-container-lowest';
		labelElement.style.backgroundImage = `linear-gradient(var(${surface}), var(${surface}))`;
		labelElement.style.backgroundColor = 'transparent';
		labelElement.style.backgroundSize = '100% 1.35em';
		labelElement.style.backgroundPosition = 'center';
		labelElement.style.backgroundRepeat = 'no-repeat';
		labelElement.style.padding = '0 4px';
	}

	const input = field.native;
	input.setAttribute('aria-label', label);
	input.setAttribute('autocomplete', autocomplete);
}

export function keepFieldLabelFloating(field: SoberTextFieldElement) {
	const shadowField = field.shadowRoot?.querySelector<HTMLElement & { fixed: boolean }>('s-field');
	if (!shadowField) {
		return;
	}

	const lock = () => {
		shadowField.fixed = true;
	};

	if (!field.dataset.floatingLabelLock) {
		field.dataset.floatingLabelLock = 'true';
		field.native.addEventListener('focus', lock);
		field.native.addEventListener('blur', lock);
		field.native.addEventListener('input', lock);
		field.native.addEventListener('change', lock);
	}

	lock();
}

export function bindEnterSubmit(field: SoberTextFieldElement, form: HTMLFormElement) {
	field.native.addEventListener('keydown', event => {
		if (event.key === 'Enter') {
			event.preventDefault();
			form.requestSubmit();
		}
	});
}

const collapseRuns = new WeakMap<HTMLElement, number>();
let collapseRunCounter = 0;

export function setTextFieldError(field: SoberTextFieldElement, errorElement: HTMLElement, message?: string) {
	field.error = Boolean(message);
	if (message) {
		collapseRuns.delete(errorElement);
		field.native.setAttribute('aria-invalid', 'true');
		errorElement.textContent = message;
		errorElement.hidden = false;
		return;
	}

	field.native.removeAttribute('aria-invalid');
	if (errorElement.hidden) {
		errorElement.textContent = '';
		return;
	}

	const runId = ++collapseRunCounter;
	collapseRuns.set(errorElement, runId);
	const textContainer = field.shadowRoot?.querySelector<HTMLElement>('.text');
	const finalize = () => {
		if (collapseRuns.get(errorElement) !== runId) {
			return;
		}

		collapseRuns.delete(errorElement);
		errorElement.textContent = '';
		errorElement.hidden = true;
	};

	const handleTransitionEnd = (event: TransitionEvent) => {
		if (event.propertyName !== 'height') {
			return;
		}

		textContainer?.removeEventListener('transitionend', handleTransitionEnd);
		finalize();
	};

	textContainer?.addEventListener('transitionend', handleTransitionEnd);
	window.setTimeout(() => {
		textContainer?.removeEventListener('transitionend', handleTransitionEnd);
		finalize();
	}, 600);
}

export function setPasswordVisibility(field: SoberTextFieldElement, button: HTMLElement, visible: boolean) {
	field.native.type = visible ? 'text' : 'password';
	button.classList.toggle('is-visible', visible);
	button.setAttribute('aria-label', visible ? '隐藏密码' : '显示密码');
}

export function addPasswordToggle(field: SoberTextFieldElement) {
	const button = document.createElement('s-icon-button');
	button.className = 'password-toggle';
	button.setAttribute('slot', 'end');
	button.setAttribute('aria-label', '显示密码');
	button.replaceChildren(
		createPhosphorIcon('eye', { class: 'icon-show', 'aria-hidden': 'true' }),
		createPhosphorIcon('eye-slash', { class: 'icon-hide', 'aria-hidden': 'true' })
	);
	button.addEventListener('click', () => {
		setPasswordVisibility(field, button, field.native.type === 'password');
	});
	field.appendChild(button);
	return button;
}
