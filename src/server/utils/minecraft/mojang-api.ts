import { LRUCache } from 'lru-cache';
import { getConfBoolean } from '../../config/getter.ts';
import { db } from '../../db/connection.ts';
import { appendUUIDMapHistory, insertUUIDMap, queryUUIDMap, type MojangUUIDMap } from '../../db/table/mojang-uuid-map.ts';
import type { ProfileDetail } from '../../types.ts';
import { resolveMinecraftServiceUrl } from './service-url.ts';
import { offlinePlayerUUID, toSignedUUID } from './uuid.ts';

const UUID_CACHE_TTL = 1000 * 60 * 30;

const uuidCache = new LRUCache<string, string>({
	max: 4096,
	ttl: UUID_CACHE_TTL,
	ttlAutopurge: true
});

// The cache stores different values depending on the fallback mode (copy keeps the
// original Mojang UUID, remember keeps the mapped offline UUID), so entries must not
// be shared across modes.
function getCacheKey(username: string) {
	const mode = getConfBoolean('MOJANG_FALLBACK_COPY_UUID') ? 'copy' : 'remember';
	return `${mode}:${username}`;
}

function getCachedUUID(username: string) {
	return uuidCache.get(getCacheKey(username));
}

function setCachedUUID(username: string, uuid: string) {
	uuidCache.set(getCacheKey(username), uuid);
}

export interface PremiumProfileLookup {
	id: string;
	name: string;
}

const PREMIUM_PROFILE_ENDPOINTS = [
	(username: string) =>
		resolveMinecraftServiceUrl('minecraftServices', `minecraft/profile/lookup/name/${encodeURIComponent(username)}`),
	(username: string) =>
		resolveMinecraftServiceUrl('api', `users/profiles/minecraft/${encodeURIComponent(username)}`)
];

export async function queryPremiumProfileStrict(username: string): Promise<PremiumProfileLookup | null> {
	let lastError: unknown = null;

	for (const buildUrl of PREMIUM_PROFILE_ENDPOINTS) {
		try {
			const resp = await fetch(buildUrl(username), {
				signal: AbortSignal.timeout(4000)
			});
			if (resp.status === 204 || resp.status === 404) {
				return null;
			}

			if (!resp.ok) {
				lastError = new Error(`Mojang profile lookup returned HTTP ${resp.status}`);
				continue;
			}

			const data = await resp.json();
			if (!data?.id) {
				return null;
			}

			return {
				id: String(data.id),
				name: typeof data.name === 'string' && data.name ? data.name : username
			};
		} catch (error) {
			lastError = error;
		}
	}

	throw lastError instanceof Error ? lastError : new Error('Mojang profile lookup failed');
}

export async function queryPremiumProfile(username: string): Promise<PremiumProfileLookup | null> {
	try {
		return await queryPremiumProfileStrict(username);
	} catch (error) {
		console.error('Failed to query uuid for username', username, error);
		return null;
	}
}

export async function queryPremiumUUID(username: string): Promise<string | null> {
	const profile = await queryPremiumProfile(username);
	return profile?.id ?? null;
}

export async function queryPremiumUUIDStrict(username: string): Promise<string | null> {
	const profile = await queryPremiumProfileStrict(username);
	return profile?.id ?? null;
}

async function reuseUUIDMapping(existing: MojangUUIDMap, username: string): Promise<string> {
	if (!existing.history.includes(username)) {
		await appendUUIDMapHistory(db, existing.original, username);
	}

	const mapped = existing.mapped.replaceAll('-', '');
	setCachedUUID(username, mapped);
	return mapped;
}

/**
 * Picks the UUID to expose for a premium account. Prefers the offline UUID of the
 * name the account was first seen with, so it matches what an offline server would
 * compute. If another premium account already permanently owns that UUID (possible
 * once a name change frees the name up), fall back to a UUID derived from the
 * immutable original UUID, which can never collide with a name-derived UUID.
 */
async function allocateMappedUUID(username: string, signedOriginal: string): Promise<string> {
	const preferred = offlinePlayerUUID(username);
	const owner = await queryUUIDMap(db, { mapped: preferred });

	return owner ? offlinePlayerUUID(signedOriginal) : preferred;
}

async function rememberUUIDMapping(username: string, signedOriginal: string): Promise<string> {
	const existing = await queryUUIDMap(db, { original: signedOriginal });
	if (existing) {
		return await reuseUUIDMapping(existing, username);
	}

	const mapped = await allocateMappedUUID(username, signedOriginal);
	try {
		await insertUUIDMap(db, {
			original: signedOriginal,
			mapped,
			history: [username]
		});
	} catch {
		// A concurrent request may have won the insert race for this original; reuse
		// the row it wrote instead of letting the unique constraint error bubble up.
		const raced = await queryUUIDMap(db, { original: signedOriginal });
		if (raced) {
			return await reuseUUIDMapping(raced, username);
		}

		// The allocated `mapped` was claimed by another account between the check and
		// the insert. Never hand out a UUID that belongs to someone else.
		throw new Error(`Failed to insert UUID mapping for original ${signedOriginal}`);
	}

	const result = mapped.replaceAll('-', '');
	setCachedUUID(username, result);
	return result;
}

async function resolveUUIDByName(username: string, original?: string | null): Promise<string | null> {
	const copyUUID = getConfBoolean('MOJANG_FALLBACK_COPY_UUID');
	const rememberUUID = getConfBoolean('MOJANG_FALLBACK_REMEMBER_UUID');

	if (!copyUUID && !rememberUUID) {
		return offlinePlayerUUID(username).replaceAll('-', '');
	}

	const cached = getCachedUUID(username);
	if (cached) {
		return cached;
	}

	const resolvedOriginal = original ?? (await queryPremiumUUID(username));

	if (copyUUID) {
		// A name Mojang does not recognize has no profile. Per the batch lookup API
		// ("for players that do not exist, no result is returned") it must be omitted,
		// not fabricated from the offline formula.
		if (!resolvedOriginal) {
			return null;
		}

		const result = resolvedOriginal.replaceAll('-', '');
		setCachedUUID(username, result);
		return result;
	}

	if (rememberUUID && resolvedOriginal) {
		return await rememberUUIDMapping(username, toSignedUUID(resolvedOriginal));
	}

	return offlinePlayerUUID(username).replaceAll('-', '');
}

export async function queryUUIDByName(username: string) {
	return await resolveUUIDByName(username);
}

export async function queryNameByUUID(uuid: string): Promise<string | null> {
	try {
		const resp = await fetch(
			resolveMinecraftServiceUrl('minecraftServices', `minecraft/profile/lookup/${uuid.replaceAll('-', '')}`),
			{
				signal: AbortSignal.timeout(8000)
			}
		);
		if (!resp.ok) {
			return null;
		}

		const data = await resp.json();
		return typeof data?.name === 'string' && data.name ? data.name : null;
	} catch {
		return null;
	}
}

export async function queryDetailsByNames(names: string[]): Promise<ProfileDetail[]> {
	if (!getConfBoolean('MOJANG_FALLBACK_COPY_UUID') && !getConfBoolean('MOJANG_FALLBACK_REMEMBER_UUID')) {
		return names.map(name => ({ name, id: offlinePlayerUUID(name).replaceAll('-', '') }));
	}

	const result: ProfileDetail[] = [];
	const remaining = names.reduce((acc, name) => {
		const uuid = getCachedUUID(name);
		if (uuid) {
			result.push({ name, id: uuid });
			return acc;
		}

		acc.push(name);
		return acc;
	}, [] as string[]);

	if (remaining.length) {
		try {
			const resp = await fetch(
				resolveMinecraftServiceUrl('minecraftServices', 'minecraft/profile/lookup/bulk/byname'),
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify(remaining),
					signal: AbortSignal.timeout(8000)
				}
			);

			const data = (await resp.json()) as ProfileDetail[];
			for (const it of data) {
				const uuid = await resolveUUIDByName(it.name, it.id);
				if (!uuid) {
					continue;
				}

				result.push({ name: it.name, id: uuid });
			}
		} catch (error) {
			console.error('Failed to query Mojang API', error);
		}
	}

	return result;
}

export async function queryFullProfile(uuid: string) {
	try {
		const resp = await fetch(resolveMinecraftServiceUrl('sessionserver', `session/minecraft/profile/${uuid}`), {
			signal: AbortSignal.timeout(8000)
		});
		if (!resp.ok) {
			return null;
		}

		const data = await resp.json();
		return data;
	} catch {
		return null;
	}
}
