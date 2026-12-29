import { LRUCache } from 'lru-cache';
import { hash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getConfBoolean, getConfNumber } from '../../config/getter.ts';
import { dataDir } from '../../data.ts';
import { generateSkinSignature } from './skin-signature-generator.ts';

const memoryCache = new LRUCache<string, any>({
	max: getConfNumber('MEMORY_CACHE_MAX')
});

const cacheDir = path.resolve(dataDir, 'skin-cache');
if (!fs.existsSync(cacheDir)) {
	fs.mkdirSync(cacheDir, { recursive: true });
}

function getSignatureKey(variant: 'classic' | 'slim') {
	return `${variant}-${getConfBoolean('MOJANG_FALLBACK_ENABLED') ? 'mojang' : 'snowmelt'}`;
}

function readExisting(sha: string) {
	if (!memoryCache.has(sha)) {
		const cachePath = path.join(cacheDir, sha);
		if (fs.existsSync(cachePath)) {
			memoryCache.set(sha, JSON.parse(fs.readFileSync(cachePath, 'utf-8')));
		}
	}

	return memoryCache.get(sha);
}

function writeOut(sha: string, data: any) {
	memoryCache.set(sha, data);
	fs.writeFileSync(path.join(cacheDir, sha), JSON.stringify(data));
}

/**
 * The caller MUST ensure the image is a valid skin image.
 */
export async function createCache(image: Buffer, variant: 'classic' | 'slim') {
	const sha = hash('sha256', image);
	const key = getSignatureKey(variant);

	const existing = readExisting(sha);
	if (existing) {
		if (!existing.signature?.[key]) {
			existing.signature[key] = await generateSkinSignature(image, sha, variant);
			writeOut(sha, existing);
			return sha;
		}

		return sha;
	}

	writeOut(sha, {
		image: image.toString('base64'),
		signature: {
			[key]: await generateSkinSignature(image, sha, variant)
		}
	});

	return sha;
}

export async function readCache(sha: string, variant?: 'classic' | 'slim') {
	const existing = readExisting(sha);
	if (!existing) {
		return null;
	}

	if (!variant) {
		return {
			imageB64: existing.image
		};
	}

	const key = getSignatureKey(variant);
	if (!existing.signature?.[key]) {
		return null;
	}

	return {
		imageB64: existing.image,
		signature: existing.signature[key]
	};
}
