import arrowClockwiseIcon from '@phosphor-icons/core/assets/regular/arrow-clockwise.svg?raw';
import caretUpIcon from '@phosphor-icons/core/assets/regular/caret-up.svg?raw';
import copyIcon from '@phosphor-icons/core/assets/regular/copy.svg?raw';
import eyeIcon from '@phosphor-icons/core/assets/regular/eye.svg?raw';
import eyeSlashIcon from '@phosphor-icons/core/assets/regular/eye-slash.svg?raw';
import funnelSimpleIcon from '@phosphor-icons/core/assets/regular/funnel-simple.svg?raw';
import gearSixIcon from '@phosphor-icons/core/assets/regular/gear-six.svg?raw';
import magnifyingGlassIcon from '@phosphor-icons/core/assets/regular/magnifying-glass.svg?raw';
import pauseIcon from '@phosphor-icons/core/assets/regular/pause.svg?raw';
import pencilSimpleIcon from '@phosphor-icons/core/assets/regular/pencil-simple.svg?raw';
import playIcon from '@phosphor-icons/core/assets/regular/play.svg?raw';
import plusIcon from '@phosphor-icons/core/assets/regular/plus.svg?raw';
import signOutIcon from '@phosphor-icons/core/assets/regular/sign-out.svg?raw';
import trashIcon from '@phosphor-icons/core/assets/regular/trash.svg?raw';
import uploadSimpleIcon from '@phosphor-icons/core/assets/regular/upload-simple.svg?raw';
import xIcon from '@phosphor-icons/core/assets/regular/x.svg?raw';

const PHOSPHOR_ICONS = {
	'arrow-clockwise': arrowClockwiseIcon,
	'caret-up': caretUpIcon,
	copy: copyIcon,
	eye: eyeIcon,
	'eye-slash': eyeSlashIcon,
	'funnel-simple': funnelSimpleIcon,
	'gear-six': gearSixIcon,
	'magnifying-glass': magnifyingGlassIcon,
	pause: pauseIcon,
	'pencil-simple': pencilSimpleIcon,
	play: playIcon,
	plus: plusIcon,
	'sign-out': signOutIcon,
	trash: trashIcon,
	'upload-simple': uploadSimpleIcon,
	x: xIcon
} as const;

export type PhosphorIconName = keyof typeof PHOSPHOR_ICONS;

const template = document.createElement('template');

export function createPhosphorIcon(name: PhosphorIconName, attributes: Record<string, string> = {}) {
	template.innerHTML = PHOSPHOR_ICONS[name];
	const icon = template.content.firstElementChild?.cloneNode(true);
	if (!(icon instanceof SVGElement)) {
		throw new Error(`Unknown Phosphor icon: ${name}`);
	}

	for (const [key, value] of Object.entries(attributes)) {
		icon.setAttribute(key, value);
	}

	return icon;
}

export function hydratePhosphorIcons(root: ParentNode = document) {
	for (const placeholder of root.querySelectorAll<SVGElement>('svg[data-phosphor]')) {
		const name = placeholder.dataset.phosphor as PhosphorIconName | undefined;
		if (!name || !(name in PHOSPHOR_ICONS)) {
			continue;
		}

		const attributes: Record<string, string> = {};
		for (const attribute of [...placeholder.attributes]) {
			if (attribute.name === 'data-phosphor' || attribute.name === 'viewBox') {
				continue;
			}

			attributes[attribute.name] = attribute.value;
		}

		placeholder.replaceWith(createPhosphorIcon(name, attributes));
	}
}
