export function isIntranetHostname(hostname: string) {
	const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
	if (host === '' || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
		return true;
	}

	if (host === '0.0.0.0' || host === '::' || host === '::1') {
		return true;
	}

	if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) {
		return true;
	}

	const private172 = host.match(/^172\.(\d+)\./);
	if (private172) {
		const second = Number(private172[1]);
		if (second >= 16 && second <= 31) {
			return true;
		}
	}

	return /^(fc|fd|fe80:)/i.test(host);
}
