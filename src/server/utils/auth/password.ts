import { randomInt } from 'node:crypto';
import { argon2id, hash, verify } from 'argon2';

export async function hashPassword(password: string) {
	return await hash(password, {
		type: argon2id,
		memoryCost: 24 * 1024 /* KiB */,
		timeCost: 3,
		parallelism: 4
	});
}

export async function verifyPassword(password: string, hashed: string) {
	return await verify(hashed, password);
}

const PASSWORD_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const PASSWORD_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PASSWORD_DIGITS = '23456789';
const PASSWORD_SYMBOLS = '!@#$%^&*_-+=';
const PASSWORD_ALL = PASSWORD_LOWER + PASSWORD_UPPER + PASSWORD_DIGITS + PASSWORD_SYMBOLS;

function pickRandom(chars: string) {
	return chars[randomInt(chars.length)];
}

export function generateStrongPassword(length = 20) {
	const chars = [
		pickRandom(PASSWORD_LOWER),
		pickRandom(PASSWORD_UPPER),
		pickRandom(PASSWORD_DIGITS),
		pickRandom(PASSWORD_SYMBOLS)
	];

	while (chars.length < length) {
		chars.push(pickRandom(PASSWORD_ALL));
	}

	for (let i = chars.length - 1; i > 0; i--) {
		const j = randomInt(i + 1);
		[chars[i], chars[j]] = [chars[j], chars[i]];
	}

	return chars.join('');
}
