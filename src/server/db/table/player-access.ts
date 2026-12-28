import * as crypto from 'node:crypto';
import { type Generated, type Kysely } from 'kysely';
import type { Database } from '../database.ts';

export type AccessListType = 'whitelist' | 'blacklist';
export type AccessPlayerType = 'mojang' | 'snowmelt';

export interface PlayerAccessSettingsTable {
	list_type: AccessListType;
	enabled: boolean;
}

export interface PlayerAccessEntriesTable {
	id: string;
	list_type: AccessListType;
	player_type: AccessPlayerType;
	identifier: string;
	player_name: string | null;
	created_at: Generated<Date>;
}

export interface PlayerAccessEntry {
	id: string;
	listType: AccessListType;
	playerType: AccessPlayerType;
	identifier: string;
	playerName: string | null;
	createdAt: Date;
}

export interface PlayerAccessList {
	enabled: boolean;
	entries: PlayerAccessEntry[];
}

function toEntry(row: {
	id: string;
	list_type: AccessListType;
	player_type: AccessPlayerType;
	identifier: string;
	player_name: string | null;
	created_at: Date;
}): PlayerAccessEntry {
	return {
		id: row.id,
		listType: row.list_type,
		playerType: row.player_type,
		identifier: row.identifier,
		playerName: row.player_name,
		createdAt: row.created_at
	};
}

export async function listPlayerAccess(db: Kysely<Database>): Promise<Record<AccessListType, PlayerAccessList>> {
	const settings = await db.selectFrom('player_access_settings').selectAll().execute();
	const entries = await db
		.selectFrom('player_access_entries')
		.selectAll()
		.orderBy('created_at', 'asc')
		.orderBy('identifier', 'asc')
		.execute();

	const result: Record<AccessListType, PlayerAccessList> = {
		whitelist: { enabled: false, entries: [] },
		blacklist: { enabled: false, entries: [] }
	};

	for (const setting of settings) {
		result[setting.list_type].enabled = setting.enabled;
	}

	for (const entry of entries) {
		result[entry.list_type].entries.push(toEntry(entry));
	}

	return result;
}

export async function setPlayerAccessEnabled(
	db: Kysely<Database>,
	listType: AccessListType,
	enabled: boolean
): Promise<void> {
	const updated = await db
		.updateTable('player_access_settings')
		.set({ enabled })
		.where('list_type', '=', listType)
		.executeTakeFirst();

	if (Number(updated.numUpdatedRows) > 0) {
		return;
	}

	await db.insertInto('player_access_settings').values({ list_type: listType, enabled }).execute();
}

export async function addPlayerAccessEntry(
	db: Kysely<Database>,
	listType: AccessListType,
	playerType: AccessPlayerType,
	identifier: string,
	playerName: string | null = null
): Promise<PlayerAccessEntry> {
	const row = await db
		.insertInto('player_access_entries')
		.values({
			id: crypto.randomUUID(),
			list_type: listType,
			player_type: playerType,
			identifier,
			player_name: playerName
		})
		.returningAll()
		.executeTakeFirstOrThrow();

	return toEntry(row);
}

export async function setPlayerAccessEntryName(
	db: Kysely<Database>,
	id: string,
	playerName: string | null
): Promise<void> {
	await db
		.updateTable('player_access_entries')
		.set({ player_name: playerName })
		.where('id', '=', id)
		.execute();
}

export async function removePlayerAccessEntry(
	db: Kysely<Database>,
	listType: AccessListType,
	id: string
): Promise<PlayerAccessEntry | null> {
	const row = await db
		.deleteFrom('player_access_entries')
		.where('list_type', '=', listType)
		.where('id', '=', id)
		.returningAll()
		.executeTakeFirst();

	return row ? toEntry(row) : null;
}

export async function isPlayerAllowed(
	db: Kysely<Database>,
	playerType: AccessPlayerType,
	identifier: string
): Promise<{ allowed: boolean; reason?: 'blacklist' | 'whitelist' }> {
	const settings = await db
		.selectFrom('player_access_settings')
		.select(['list_type', 'enabled'])
		.where('list_type', 'in', ['whitelist', 'blacklist'])
		.execute();
	const enabled = (listType: AccessListType) =>
		settings.some(setting => setting.list_type === listType && setting.enabled);

	if (enabled('blacklist')) {
		const blocked = await db
			.selectFrom('player_access_entries')
			.select('id')
			.where('list_type', '=', 'blacklist')
			.where('player_type', '=', playerType)
			.where('identifier', '=', identifier)
			.executeTakeFirst();

		if (blocked) {
			return { allowed: false, reason: 'blacklist' };
		}
	}

	if (enabled('whitelist')) {
		const allowed = await db
			.selectFrom('player_access_entries')
			.select('id')
			.where('list_type', '=', 'whitelist')
			.where('player_type', '=', playerType)
			.where('identifier', '=', identifier)
			.executeTakeFirst();

		if (!allowed) {
			return { allowed: false, reason: 'whitelist' };
		}
	}

	return { allowed: true };
}
