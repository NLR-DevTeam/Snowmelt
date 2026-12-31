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

const SESSION_TTL_MS = 30 * 1000;
const SESSION_MAX_PER_USER = 16;
const userSessionKeys = new Map<string, Set<string>>();

const sessions = new LRUCache<string, string>({
	ttl: SESSION_TTL_MS,
	ttlAutopurge: true,
	max: 100_000,
	dispose(email, key) {
		const keys = userSessionKeys.get(email);
		if (!keys) {
			return;
		}

		keys.delete(key);
		if (keys.size === 0) {
			userSessionKeys.delete(email);
		}
	}
});

export function makeSessionKey(serverId: string, username: string) {
	return JSON.stringify([serverId, username]);
}

export function setUserSession(email: string, key: string) {
	let keys = userSessionKeys.get(email);
	if (!keys) {
		keys = new Set();
		userSessionKeys.set(email, keys);
	}

	keys.delete(key);
	while (keys.size >= SESSION_MAX_PER_USER) {
		const oldest = keys.values().next().value;
		if (oldest === undefined) {
			break;
		}

		keys.delete(oldest);
		sessions.delete(oldest);
	}

	keys.add(key);
	sessions.set(key, email);
}

export function getSessionEmail(key: string) {
	return sessions.get(key);
}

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

		fs.writeFileSync(signatureKeyPath, privateKey, { mode: 0o600 });
		signaturePriKeyStr = privateKey;
		signaturePubKeyStr = publicKey;
	} else {
		console.log('Using existing signature key pair');
		signaturePriKeyStr = fs.readFileSync(signatureKeyPath, 'utf-8');
		signaturePubKeyStr = createPublicKey(signaturePriKeyStr).export({ type: 'spki', format: 'pem' }).toString();
	}

	fs.chmodSync(signatureKeyPath, 0o600);

	signaturePriKey = createPrivateKey(signaturePriKeyStr);
}
