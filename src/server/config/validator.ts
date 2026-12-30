import parseFileSize from 'filesize-parser';
import parseDuration from 'parse-duration';

export function validateConfig(target: Record<string, string | undefined>): string[] {
	return (
		[
			['HOST', isNotEmpty],
			['PORT', isNumber],
			['PG_HOST', isNotEmpty],
			['PG_PORT', isNumber],
			['PG_USERNAME', isNotEmpty],
			['PG_PASSWORD', isNotEmpty],
			['PG_DATABASE', isNotEmpty],
			['SMTP_HOST', isNotEmpty],
			['SMTP_PORT', isNumber],
			['SMTP_TLS', isNotEmpty],
			['SMTP_USERNAME', isNotEmpty],
			['SMTP_PASSWORD', isNotEmpty],
			['EMAIL_FROM_NAME', isNotEmpty],
			['EMAIL_FROM_EMAIL', isNotEmpty],
			['JWT_SECRET', v => [isNotEmpty(v)[0] && (v ?? '').trim().length >= 32, 'is empty or shorter than 32 characters']],
			['TRUST_PROXY', anything],
			['APP_NAME', isNotEmpty],
			['APP_URL', isNotEmpty],
			['DATA_DIR', isNotEmpty],
			['MAX_BODY', isFileSize],
			['MAX_FILE_SIZE', isFileSize],
			['MEMORY_CACHE_MAX', isNumber],
			['MOJANG_FALLBACK_ENABLED', anything],
			['MOJANG_FALLBACK_COPY_UUID', anything],
			['MOJANG_FALLBACK_REMEMBER_UUID', anything],
			['MOJANG_SESSIONSERVER_OVERRIDE', isOptionalHttpBaseUrl],
			['MOJANG_MINECRAFTSERVICES_OVERRIDE', isOptionalHttpBaseUrl],
			['MOJANG_API_OVERRIDE', isOptionalHttpBaseUrl],
			['MINESKIN_API_OVERRIDE', isOptionalHttpBaseUrl],
			[
				'MINESKIN_API_KEY',
				v => [
					isNotEmpty(v)[0] || !_isTrue(target['MOJANG_FALLBACK_ENABLED']),
					'is not set when MOJANG_FALLBACK_ENABLED is true'
				]
			],
			['SELF_REGISTRATION_ALLOWED', anything],
			['SELF_REGISTRATION_EMAIL_SUFFIXES', isEmailSuffixList],
			['SELF_SKIN_CHANGE_ALLOWED', anything],
			['SELF_NAME_CHANGE_ALLOWED', anything],
			['SELF_NAME_CHANGE_INTERVAL', isDuration],
			['SELF_NAME_CHANGE_ALLOW_DUPLICATE', anything],
			['SELF_DATA_DELETION_REQUEST_ALLOWED', anything]
		] as [string, Validator][]
	).reduce((acc, [key, validator]) => {
		const [isValid, reason] = validator(target[key]);
		if (!isValid) {
			acc.push(`${key} ${reason}`);
		}

		return acc;
	}, [] as string[]);
}

type Validator = (value: string | undefined) => ReasonComplex;
type ReasonComplex = [boolean, string];

function anything(): ReasonComplex {
	return [true, 'is not anything, what the hell'];
}

function isNotEmpty(value: string | undefined): ReasonComplex {
	return [(value ?? '').trim() !== '', 'is empty'];
}

function isOptionalHttpBaseUrl(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	if (!trimmed) {
		return [true, ''];
	}

	if (trimmed.includes('?') || trimmed.includes('#')) {
		return [false, 'is not a valid http(s) base URL without query or fragment'];
	}

	try {
		const url = new URL(trimmed);
		const isValid = url.protocol === 'http:' || url.protocol === 'https:';
		return [isValid, 'is not a valid http(s) base URL without query or fragment'];
	} catch {
		return [false, 'is not a valid http(s) base URL without query or fragment'];
	}
}

function isNumber(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	return [trimmed !== '' && !isNaN(Number(trimmed)), 'is not a number'];
}

function isFileSize(value: string | undefined): ReasonComplex {
	function tryParseFileSize(value: string) {
		try {
			parseFileSize(value);
			return true;
		} catch {
			return false;
		}
	}

	const trimmed = (value ?? '').trim();
	return [trimmed !== '' && tryParseFileSize(trimmed), 'is not a valid file size'];
}

function isDuration(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	return [trimmed !== '' && parseDuration(trimmed) != null, 'is not a valid duration'];
}

function isEmailSuffixList(value: string | undefined): ReasonComplex {
	const suffixes = (value ?? '')
		.split(',')
		.map(it => it.trim())
		.filter(Boolean);
	const isValid = suffixes.every(suffix => /^@?[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/.test(suffix));
	return [isValid, 'is not a valid comma-separated list of email suffixes'];
}

function _isTrue(value: string | undefined) {
	return Boolean(value) && value !== '0' && value !== 'false';
}
