import parseFileSize from 'filesize-parser';
import { LRUCache } from 'lru-cache/raw';
import parseDuration from 'parse-duration';

const durationCache = new LRUCache<string, number>({
	ttl: 60 * 60 * 1000,
	ttlAutopurge: true
});

const fileSizeCache = new LRUCache<string, number>({
	ttl: 60 * 60 * 1000,
	ttlAutopurge: true
});

export function getConfBoolean(key: string): boolean {
	return !!process.env[key] && process.env[key] !== '0' && process.env[key].toLowerCase() !== 'false';
}

export function getConfString(key: string): string {
	return process.env[key] || '';
}

export function getConfNumber(key: string): number {
	return Number(process.env[key]) || 0;
}

export function getConfDuration(key: string): number {
	const raw = process.env[key];
	if (!raw) {
		return NaN;
	}

	const cached = durationCache.get(raw);
	if (cached) {
		return cached;
	}

	const duration = parseDuration(raw);
	if (!duration && duration !== 0) {
		return NaN;
	}

	durationCache.set(raw, duration);
	return duration;
}

export function getConfFileSize(key: string): number {
	const raw = process.env[key];
	if (!raw) {
		return NaN;
	}

	const cached = fileSizeCache.get(raw);
	if (cached) {
		return cached;
	}

	try {
		const fileSize = parseFileSize(raw);
		fileSizeCache.set(raw, fileSize);
		return fileSize;
	} catch {
		return NaN;
	}
}
