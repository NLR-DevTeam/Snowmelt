import { Kysely, type Updateable } from 'kysely';
import type { AccessTokensTable } from './table/access-tokens.ts';
import type { EmailVerificationCodesTable } from './table/email-verification-codes.ts';
import type { MojangUUIDMapTable } from './table/mojang-uuid-map.ts';
import type { PasswordResetCodesTable } from './table/password-reset-codes.ts';
import type { PlayerAccessEntriesTable, PlayerAccessSettingsTable } from './table/player-access.ts';
import type { UsersTable } from './table/users.ts';

export type StrictUpdateable<T> = Updateable<T> & { updated_at: Date };

export type AtLeastOne<T> = {
	[K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>;
}[keyof T];

export interface Database {
	users: UsersTable;
	access_tokens: AccessTokensTable;
	email_verification_codes: EmailVerificationCodesTable;
	mojang_uuid_map: MojangUUIDMapTable;
	password_reset_codes: PasswordResetCodesTable;
	player_access_settings: PlayerAccessSettingsTable;
	player_access_entries: PlayerAccessEntriesTable;
}

export async function queryByColumns<T extends Record<string, unknown>>(
	db: Kysely<Database>,
	table: keyof Database,
	query: AtLeastOne<T>
): Promise<T | null> {
	const keys = Object.keys(query) as (keyof T)[];
	if (!keys.length) {
		return null;
	}

	let queryBuilder: any = db.selectFrom(table);
	for (const key of keys) {
		const value = query[key];
		queryBuilder = value == null ? queryBuilder.where(key, 'is', null) : queryBuilder.where(key, '=', value);
	}

	return ((await queryBuilder.selectAll().executeTakeFirst()) ?? null) as T | null;
}
