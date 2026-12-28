import * as crypto from 'node:crypto';

export function toSignedUUID(uuid: string): string {
	return (
		uuid.substring(0, 8) +
		'-' +
		uuid.substring(8, 12) +
		'-' +
		uuid.substring(12, 16) +
		'-' +
		uuid.substring(16, 20) +
		'-' +
		uuid.substring(20, 32)
	);
}

export function offlinePlayerUUID(name: string): string {
	const input = `OfflinePlayer:${name}`;

	const hash = crypto.createHash('md5').update(input, 'utf8').digest();
	hash[6] = (hash[6] & 0x0f) | 0x30;
	hash[8] = (hash[8] & 0x3f) | 0x80;

	const hex = hash.toString('hex');
	return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
}
