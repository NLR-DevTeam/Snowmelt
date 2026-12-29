import { sign } from 'node:crypto';
import { getConfBoolean, getConfString } from '../../config/getter.ts';
import { signaturePriKey } from '../../data.ts';
import { resolveMinecraftServiceUrl } from './service-url.ts';

function bufferToDataUrl(mimeType: string, buffer: Buffer) {
	return `data:${mimeType};base64,${buffer.toString('base64')}`;
}

function selfSign(sha: string, variant: 'classic' | 'slim') {
	const skinUrl = new URL('api/yggdrasil/api/skin/' + sha, getConfString('APP_URL')).href;
	const value = Buffer.from(
		JSON.stringify({
			timestamp: Date.now(),
			profileId: '069a79f444e94726a5befca90e38aaf5',
			profileName: 'Notch',
			textures: {
				SKIN: {
					url: skinUrl,
					metadata: {
						model: variant == 'classic' ? 'default' : 'slim'
					}
				}
			}
		}),
		'utf-8'
	).toString('base64');

	return {
		value,
		signature: sign('SHA1', value, signaturePriKey).toString('base64')
	};
}

export async function generateSkinSignature(image: Buffer, sha: string, variant: 'classic' | 'slim') {
	if (!getConfBoolean('MOJANG_FALLBACK_ENABLED')) {
		return selfSign(sha, variant);
	}

	const skinDataUrl = bufferToDataUrl('image/png', image);
	const resp = await fetch(resolveMinecraftServiceUrl('mineskin', 'v2/generate'), {
		method: 'POST',
		headers: {
			Accept: 'application/json',
			Authorization: 'Bearer ' + getConfString('MINESKIN_API_KEY'),
			'Content-Type': 'application/json',
			'User-Agent': 'Snowmelt/1.14.514'
		},
		body: JSON.stringify({
			name: Math.random().toString().substring(2),
			url: skinDataUrl,
			variant
		}),
		redirect: 'follow'
	});

	const data = await resp.json();
	if (!data.success) {
		throw new Error(data.errors?.[0] || 'Unknown error');
	}

	return data.skin.texture.data;
}
