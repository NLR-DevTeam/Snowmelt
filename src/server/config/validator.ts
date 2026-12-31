import parseFileSize from 'filesize-parser';
import parseDuration from 'parse-duration';

type Validator = (value: string | undefined, target: Record<string, string | undefined>) => ReasonComplex;
type ReasonComplex = [boolean, string];

const configValidators: [string, Validator][] = [
	['HOST', isNotEmpty],
	['PORT', isPort],
	['PG_HOST', isNotEmpty],
	['PG_PORT', isPort],
	['PG_USERNAME', isNotEmpty],
	['PG_PASSWORD', isNotEmpty],
	['PG_DATABASE', isNotEmpty],
	['SMTP_HOST', isNotEmpty],
	['SMTP_PORT', isPort],
	['SMTP_TLS', isOptionalBoolean],
	['SMTP_USERNAME', isNotEmpty],
	['SMTP_PASSWORD', isNotEmpty],
	['EMAIL_FROM_NAME', isNotEmpty],
	['EMAIL_FROM_EMAIL', isNotEmpty],
	['JWT_SECRET', isJwtSecret],
	['TRUST_PROXY', isOptionalBoolean],
	['APP_NAME', isNotEmpty],
	['APP_URL', isHttpUrl],
	['DATA_DIR', isNotEmpty],
	['MAX_BODY', isFileSize],
	['MAX_FILE_SIZE', isFileSize],
	['MEMORY_CACHE_MAX', isPositiveInteger],
	['MOJANG_FALLBACK_ENABLED', isOptionalBoolean],
	['MOJANG_FALLBACK_COPY_UUID', isOptionalBoolean],
	['MOJANG_FALLBACK_REMEMBER_UUID', isOptionalBoolean],
	['MOJANG_SESSIONSERVER_OVERRIDE', isOptionalHttpBaseUrl],
	['MOJANG_MINECRAFTSERVICES_OVERRIDE', isOptionalHttpBaseUrl],
	['MOJANG_API_OVERRIDE', isOptionalHttpBaseUrl],
	['MINESKIN_API_OVERRIDE', isOptionalHttpBaseUrl],
	[
		'MINESKIN_API_KEY',
		(v, target) => [
			isNotEmpty(v)[0] || !isTrue(target['MOJANG_FALLBACK_ENABLED']),
			'is not set when MOJANG_FALLBACK_ENABLED is true'
		]
	],
	['SELF_REGISTRATION_ALLOWED', isOptionalBoolean],
	['SELF_REGISTRATION_EMAIL_SUFFIXES', isEmailSuffixList],
	['SELF_SKIN_CHANGE_ALLOWED', isOptionalBoolean],
	['SELF_NAME_CHANGE_ALLOWED', isOptionalBoolean],
	['SELF_NAME_CHANGE_INTERVAL', isDuration],
	['SELF_NAME_CHANGE_ALLOW_DUPLICATE', isOptionalBoolean],
	['SELF_DATA_DELETION_REQUEST_ALLOWED', isOptionalBoolean]
];

export const CONFIG_KEYS = configValidators.map(([key]) => key);

export function validateConfig(target: Record<string, string | undefined>): string[] {
	return configValidators.reduce((acc, [key, validator]) => {
		const [isValid, reason] = validator(target[key], target);
		if (!isValid) {
			acc.push(`${key} ${reason}`);
		}

		return acc;
	}, [] as string[]);
}

function isNotEmpty(value: string | undefined): ReasonComplex {
	return [(value ?? '').trim() !== '', 'is empty'];
}

function isJwtSecret(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	return [trimmed !== '' && trimmed.length >= 32, 'is empty or shorter than 32 characters'];
}

function isOptionalBoolean(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim().toLowerCase();
	if (trimmed === '') {
		return [true, ''];
	}

	return [trimmed === 'true' || trimmed === 'false' || trimmed === '1' || trimmed === '0', 'must be true or false'];
}

function isHttpUrl(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	if (!trimmed) {
		return [false, 'is empty'];
	}

	try {
		const url = new URL(trimmed);
		const isValid =
			(url.protocol === 'http:' || url.protocol === 'https:') && !url.search && !url.hash && !url.username && !url.password;
		return [isValid, 'must be a valid http(s) URL without query, fragment, or credentials'];
	} catch {
		return [false, 'must be a valid http(s) URL without query, fragment, or credentials'];
	}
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

function isPort(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	const port = Number(trimmed);
	return [/^\d{1,5}$/.test(trimmed) && port >= 1 && port <= 65535, 'must be an integer between 1 and 65535'];
}

function isPositiveInteger(value: string | undefined): ReasonComplex {
	const trimmed = (value ?? '').trim();
	return [/^\d+$/.test(trimmed) && Number(trimmed) > 0, 'must be a positive integer'];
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

function isTrue(value: string | undefined) {
	const trimmed = (value ?? '').trim().toLowerCase();
	return trimmed === 'true' || trimmed === '1';
}
