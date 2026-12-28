import { sql, type Generated, type Insertable, type Kysely, type Selectable } from 'kysely';
import { queryByColumns, type AtLeastOne, type Database } from '../database.ts';

export interface MojangUUIDMapTable {
	original: string;
	mapped: string;
	history: Generated<string[]>;
	created_at: Generated<Date>;
	updated_at: Generated<Date>;
}

export type MojangUUIDMap = Selectable<MojangUUIDMapTable>;
export type MojangUUIDMapInsertable = Insertable<MojangUUIDMapTable>;

export async function queryUUIDMap(
	db: Kysely<Database>,
	query: AtLeastOne<{
		[key in keyof MojangUUIDMap]: MojangUUIDMap[key];
	}>
) {
	return await queryByColumns<MojangUUIDMap>(db, 'mojang_uuid_map', query);
}

export async function insertUUIDMap(db: Kysely<Database>, map: MojangUUIDMapInsertable) {
	return await db.insertInto('mojang_uuid_map').values(map).returningAll().executeTakeFirstOrThrow();
}

export async function appendUUIDMapHistory(db: Kysely<Database>, original: string, name: string) {
	await db
		.updateTable('mojang_uuid_map')
		.where('original', '=', original)
		.set({
			history: sql`array_append(history, ${name})`
		})
		.execute();
}
