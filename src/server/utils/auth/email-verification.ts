import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { getConfString } from '../../config/getter.ts';

export const EMAIL_VERIFICATION_CODE_TTL_MS = 15 * 60 * 1000;
export const EMAIL_VERIFICATION_MAX_ATTEMPTS = 5;
export const EMAIL_VERIFICATION_SENT_MESSAGE = '如果您先前未注册，则我们已向您的邮箱发送一封验证邮件';

export function generateEmailVerificationCode() {
	return randomInt(10_000_000, 100_000_000).toString();
}

export function hashEmailVerificationCode(email: string, code: string) {
	return createHmac('sha256', getConfString('JWT_SECRET')).update(`${email}:verify:${code}`).digest('hex');
}

export function verifyEmailVerificationCode(email: string, code: string, expectedHash: string) {
	const actual = Buffer.from(hashEmailVerificationCode(email, code), 'hex');
	const expected = Buffer.from(expectedHash, 'hex');
	if (actual.length !== expected.length) {
		return false;
	}

	return timingSafeEqual(actual, expected);
}
