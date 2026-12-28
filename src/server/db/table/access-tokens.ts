import { sql, type Generated, type Insertable, type Kysely, type Selectable, type Updateable } from 'kysely';
import type { Database } from '../database.ts';

export interface AccessTokensTable {
	token: string;
	clientToken: string;
	user: string;
	created_at: Generated<Date>;
}

export type AccessToken = Selectable<AccessTokensTable>;
export type AccessTokenInsertable = Insertable<AccessTokensTable>;
export type AccessTokenUpdateable = Updateable<AccessTokensTable>;

export async function queryToken(db: Kysely<Database>, token: string): Promise<AccessToken | null> {
	const row = await db
		.selectFrom('access_tokens')
		.selectAll()
		.where('token', '=', token)
		.where(sql<boolean>`created_at > now() - interval '15 days'`)
		.executeTakeFirst();

	return row ?? null;
}

export async function insertToken(db: Kysely<Database>, token: AccessTokenInsertable) {
	return await db.insertInto('access_tokens').values(token).returningAll().executeTakeFirstOrThrow();
}

export async function updateToken(db: Kysely<Database>, accessToken: string, token: AccessTokenUpdateable) {
	return await db.updateTable('access_tokens').where('token', '=', accessToken).set(token).execute();
}

export async function revokeToken(db: Kysely<Database>, token: string) {
	return await db.deleteFrom('access_tokens').where('token', '=', token).returningAll().executeTakeFirst();
}

export async function revokeAllTokenFrom(db: Kysely<Database>, userEmail: string) {
	await db.deleteFrom('access_tokens').where('user', '=', userEmail).execute();
}

export async function deleteExpiredTokens(db: Kysely<Database>) {
	const result = await db
		.deleteFrom('access_tokens')
		.where(sql<boolean>`created_at < now() - interval '15 days'`)
		.execute();

	return Number(result[0]?.numDeletedRows ?? 0);
}

export function startTokenCleanup(db: Kysely<Database>, intervalMs = 60 * 60 * 1000) {
	const timer = setInterval(() => {
		deleteExpiredTokens(db).catch(err => {
			console.error('Failed to clean up expired access tokens:', err);
		});
	}, intervalMs);

	timer.unref();
	return timer;
}
