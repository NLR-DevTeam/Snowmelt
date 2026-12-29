import { LRUCache } from 'lru-cache/raw';
import { createPublicKey, sign } from 'node:crypto';
import { signaturePriKey } from '../../../data.ts';
import type { ApiHandler } from '../../../types.ts';
import { illegalArgument, unauthorized } from '../../../utils/errors/api-error.ts';
import { authorize } from '../../../utils/auth/bearer-token-validator.ts';
import { generateRsaKeyPair } from '../../../utils/minecraft/key-generator.ts';

interface PlayerCertificate {
	keyPair: {
		publicKey: string;
		privateKey: string;
	};
	publicKeySignature: string;
	publicKeySignatureV2: string;
	expiresAt: string;
	refreshedAfter: string;
}

const certificates = new LRUCache<string, PlayerCertificate>({
	ttl: 60 * 60 * 24 * 1000,
	ttlAutopurge: true
});

function uuidToBytes(uuid: string): Buffer {
	return Buffer.from(uuid.replaceAll('-', ''), 'hex');
}

function toMojangIso(date: Date): string {
	return date.toISOString().replace(/\.\d{3}Z$/, '.000000Z');
}

export default {
	fastifyRegistrar: app => {
		app.post('/yggdrasil/minecraftservices/player/certificates', async (req, res) => {
			const result = await authorize(req);
			if (!result) {
				return unauthorized(res);
			}

			if (!result.user.profile_uuid) {
				return illegalArgument('No profile was found for this user.', res);
			}

			let cert = certificates.get(result.user.email);
			if (!cert) {
				const generated = await generateRsaKeyPair(2048);
				const now = Date.now();
				const expiresAtDate = new Date(now + 48 * 3600 * 1000);
				const refreshedAfterDate = new Date(now + 24 * 3600 * 1000);
				const expiresAtMilli = expiresAtDate.getTime();

				const publicKey = generated.publicKey.replaceAll('PUBLIC KEY', 'RSA PUBLIC KEY');
				const privateKey = generated.privateKey.replaceAll('PRIVATE KEY', 'RSA PRIVATE KEY');

				const v1Payload = Buffer.from(`${expiresAtMilli}${publicKey}`, 'utf-8');

				const publicKeyDer = createPublicKey(generated.publicKey).export({ type: 'spki', format: 'der' });
				const v2Payload = Buffer.concat([uuidToBytes(result.user.profile_uuid), Buffer.alloc(8), publicKeyDer]);
				v2Payload.writeBigInt64BE(BigInt(expiresAtMilli), 16);

				cert = {
					keyPair: {
						publicKey,
						privateKey
					},
					publicKeySignature: sign('SHA1', v1Payload, signaturePriKey).toString('base64'),
					publicKeySignatureV2: sign('SHA1', v2Payload, signaturePriKey).toString('base64'),
					expiresAt: toMojangIso(expiresAtDate),
					refreshedAfter: toMojangIso(refreshedAfterDate)
				};

				certificates.set(result.user.email, cert);
			}

			return cert;
		});
	}
} satisfies ApiHandler;
