import { SkinViewer, WalkingAnimation } from 'skinview3d';
import defaultSkinUrl from '../assets/steve.png';

interface ViewerState {
	viewer: SkinViewer;
	animation: WalkingAnimation | null;
	paused: boolean;
	token: number;
	loadQueue: Promise<void>;
}

const viewerStates = new WeakMap<HTMLCanvasElement, ViewerState>();

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createViewerState(canvas: HTMLCanvasElement, animate: boolean): ViewerState {
	const viewer = new SkinViewer({
		canvas,
		width: 600,
		height: 760,
		model: 'default',
		fov: 45,
		zoom: 0.72
	});

	viewer.controls.enableZoom = false;
	viewer.controls.enablePan = false;
	viewer.background = null;
	viewer.autoRotate = false;

	const animation = animate ? new WalkingAnimation() : null;
	const paused = prefersReducedMotion() || !animate;
	if (animation) {
		animation.paused = paused;
		viewer.animation = animation;
	}

	canvas.style.removeProperty('width');
	canvas.style.removeProperty('height');

	return { viewer, animation, paused, token: 0, loadQueue: Promise.resolve() };
}

async function loadViewerSkin(viewer: SkinViewer, source: string | null, slim: boolean) {
	const target = source ?? defaultSkinUrl;
	const model = source ? (slim ? 'slim' : 'default') : 'default';
	try {
		await viewer.loadSkin(target, { model });
	} catch (error) {
		console.error('Failed to load skin texture', error);
		try {
			await viewer.loadSkin(defaultSkinUrl, { model: 'default' });
		} catch (fallbackError) {
			console.error('Failed to load default skin texture', fallbackError);
		}
	}
}

export async function renderSkinCanvas(
	canvas: HTMLCanvasElement,
	source: string | null,
	slim: boolean,
	options: { animate?: boolean } = {}
) {
	let state = viewerStates.get(canvas);
	if (!state) {
		try {
			state = createViewerState(canvas, options.animate !== false);
			viewerStates.set(canvas, state);
		} catch (error) {
			console.error('Failed to create skin viewer', error);
			return false;
		}
	}

	const currentState = state;
	const token = ++currentState.token;
	currentState.loadQueue = currentState.loadQueue.then(async () => {
		if (token !== currentState.token) {
			return;
		}

		await loadViewerSkin(currentState.viewer, source, slim);
	});
	await currentState.loadQueue;
	return true;
}

export function isSkinAnimationPaused(canvas: HTMLCanvasElement) {
	return viewerStates.get(canvas)?.paused ?? prefersReducedMotion();
}

export function setSkinAnimationPaused(canvas: HTMLCanvasElement, paused: boolean) {
	const state = viewerStates.get(canvas);
	if (!state) {
		return;
	}

	state.paused = paused;
	if (state.animation) {
		state.animation.paused = paused;
	}
}

export function updateSkinCanvasAccessibility(canvas: HTMLCanvasElement, playerName: string | null, hasSkin: boolean) {
	const subject = playerName?.trim() || '玩家';
	canvas.setAttribute(
		'aria-label',
		hasSkin
			? `${subject} 的 Minecraft 皮肤预览`
			: `${subject} 尚未设置皮肤，显示默认角色预览`
	);
}
