import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { getConfString } from '../../config/getter.ts';

export const PASSWORD_RESET_CODE_TTL_MS = 15 * 60 * 1000;
export const PASSWORD_RESET_MAX_ATTEMPTS = 5;

export function generatePasswordResetCode() {
	return randomInt(10_000_000, 100_000_000).toString();
}

export function hashPasswordResetCode(email: string, code: string) {
	return createHmac('sha256', getConfString('JWT_SECRET')).update(`${email}:${code}`).digest('hex');
}

export function verifyPasswordResetCode(email: string, code: string, expectedHash: string) {
	const actual = Buffer.from(hashPasswordResetCode(email, code), 'hex');
	const expected = Buffer.from(expectedHash, 'hex');
	if (actual.length !== expected.length) {
		return false;
	}

	return timingSafeEqual(actual, expected);
}
