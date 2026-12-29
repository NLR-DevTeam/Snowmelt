import { getConfString } from '../../config/getter.ts';

export function getRegistrationEmailSuffixes(): string[] {
	return getConfString('SELF_REGISTRATION_EMAIL_SUFFIXES')
		.split(',')
		.map(it => it.trim().replace(/^@/, '').toLowerCase())
		.filter(Boolean);
}

export function isEmailAllowedByRegistrationSuffixes(email: string, suffixes: string[]): boolean {
	if (!suffixes.length) {
		return true;
	}

	const normalized = email.toLowerCase();
	return suffixes.some(suffix => normalized.endsWith('@' + suffix));
}
