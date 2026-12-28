import crypto from 'node:crypto';

export function randomAccessToken() {
	return crypto.randomBytes(16).toString('hex');
}

export function randomClientToken() {
	return crypto.randomUUID().replaceAll('-', '');
}
