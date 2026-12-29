import { LRUCache } from 'lru-cache';
import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getConfString } from './config/getter.ts';
import { repoRoot } from './paths.ts';
import { generateRsaKeyPair } from './utils/minecraft/key-generator.ts';

export let signaturePriKeyStr: string;
export let signaturePubKeyStr: string;
export let signaturePriKey: KeyObject;

export const sessions = new LRUCache<string, any>({
	ttl: 30 * 1000,
	ttlAutopurge: true
});

export const dataDir = path.resolve(repoRoot, getConfString('DATA_DIR'));
if (!fs.existsSync(dataDir)) {
	fs.mkdirSync(dataDir, { recursive: true });
}

export async function loadData() {
	const signatureKeyPath = path.join(dataDir, 'signature.key');
	if (!fs.existsSync(signatureKeyPath)) {
		console.log('Generating new signature key pair');

		const start = performance.now();
		const { privateKey, publicKey } = await generateRsaKeyPair(4096);
		console.log(`Generated new key pair in ${(performance.now() - start).toFixed(2)}ms`);

		fs.writeFileSync(signatureKeyPath, privateKey);
		signaturePriKeyStr = privateKey;
		signaturePubKeyStr = publicKey;
	} else {
		console.log('Using existing signature key pair');
		signaturePriKeyStr = fs.readFileSync(signatureKeyPath, 'utf-8');
		signaturePubKeyStr = createPublicKey(signaturePriKeyStr).export({ type: 'spki', format: 'pem' }).toString();
	}

	signaturePriKey = createPrivateKey(signaturePriKeyStr);
}
