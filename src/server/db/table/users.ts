import { type Generated, type Insertable, type Kysely, type Selectable, sql } from 'kysely';
import { LRUCache } from 'lru-cache';
import type { GameProfile, GameProfileProperty } from '../../types.ts';
import { readCache } from '../../utils/minecraft/skin-cache.ts';
import { queryByColumns, type AtLeastOne, type Database, type StrictUpdateable } from '../database.ts';

export interface UsersTable {
	uid: Generated<number>;
	email: string;
	password: string | null;
	email_verified: Generated<boolean>;
	is_admin: Generated<boolean>;
	suspended: Generated<boolean>;
	profile_uuid: Generated<string | null>;
	profile_name: Generated<string | null>;
	skin_hash: Generated<string | null>;
	skin_slim: Generated<boolean>;
	must_change_password: Generated<boolean>;
	name_changed_at: Generated<Date | null>;
	deletion_requested_at: Generated<Date | null>;
	session_version: Generated<number>;
	created_at: Generated<Date>;
	updated_at: Generated<Date>;
}

export type User = Selectable<UsersTable>;
export type UserInsertable = Insertable<UsersTable>;
export type UserUpdateable = StrictUpdateable<UsersTable>;

const adminExistenceCache = new LRUCache<string, number>({
	max: 1,
	ttl: 30000
});

function invalidateAdminExistenceCache() {
	adminExistenceCache.clear();
}

export async function queryUser(
	db: Kysely<Database>,
	query: AtLeastOne<{
		[key in keyof User]: User[key];
	}>
) {
	return await queryByColumns<User>(db, 'users', query);
}

export async function queryUsersByNames(db: Kysely<Database>, names: string[]) {
	return await db.selectFrom('users').selectAll().where('profile_name', 'in', names).execute();
}

export async function insertUser(db: Kysely<Database>, user: UserInsertable) {
	const result = await db.insertInto('users').values(user).returningAll().executeTakeFirstOrThrow();
	invalidateAdminExistenceCache();
	return result;
}

export async function updateUser(db: Kysely<Database>, userEmail: string, user: UserUpdateable) {
	const result = await db.updateTable('users').where('email', '=', userEmail).set(user).returningAll().executeTakeFirstOrThrow();
	invalidateAdminExistenceCache();
	return result;
}

export type UserListSort = 'uid' | 'player' | 'uuid' | 'status' | 'created';
export type UserListOrder = 'asc' | 'desc';
export type UserListFilter = 'all' | 'deletion' | 'admin' | 'suspended' | 'normal';

export interface UserListOptions {
	page: number;
	pageSize: number;
	sort: UserListSort;
	order: UserListOrder;
	query?: string;
	filter: UserListFilter;
}

export interface UserListPage {
	users: User[];
	total: number;
	filteredTotal: number;
	page: number;
	pageSize: number;
}

export async function listUsersPage(db: Kysely<Database>, options: UserListOptions): Promise<UserListPage> {
	const search = (options.query ?? '').trim();
	const buildQuery = () => {
		let query = db.selectFrom('users');
		if (options.filter === 'deletion') {
			query = query.where('deletion_requested_at', 'is not', null);
		} else if (options.filter === 'admin') {
			query = query.where('is_admin', '=', true);
		} else if (options.filter === 'suspended') {
			query = query.where('suspended', '=', true);
		} else if (options.filter === 'normal') {
			query = query.where('is_admin', '=', false);
		}

		if (search) {
			const pattern = `%${search.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
			query = query.where(
				sql<boolean>`(email ilike ${pattern} or coalesce(profile_name, '') ilike ${pattern} or coalesce(profile_uuid::text, '') ilike ${pattern})`
			);
		}

		return query;
	};

	const totalRow = await db
		.selectFrom('users')
		.select(eb => eb.fn.countAll<string>().as('count'))
		.executeTakeFirstOrThrow();
	const filteredRow = await buildQuery()
		.select(eb => eb.fn.countAll<string>().as('count'))
		.executeTakeFirstOrThrow();
	const total = Number(totalRow.count);
	const filteredTotal = Number(filteredRow.count);
	const pageSize = Math.max(1, options.pageSize);
	const totalPages = Math.max(1, Math.ceil(filteredTotal / pageSize));
	const page = Math.min(Math.max(1, options.page), totalPages);
	const direction = options.order === 'asc' ? 'asc' : 'desc';
	let rowsQuery = buildQuery().selectAll();

	switch (options.sort) {
		case 'player':
			rowsQuery = rowsQuery
				.orderBy(sql`lower(coalesce(nullif(trim(profile_name), ''), email))`, direction)
				.orderBy('uid', direction);
			break;
		case 'uuid':
			rowsQuery = rowsQuery
				.orderBy(sql`coalesce(profile_uuid::text, '')`, direction)
				.orderBy('uid', direction);
			break;
		case 'status':
			rowsQuery = rowsQuery.orderBy('suspended', direction).orderBy('is_admin', direction).orderBy('uid', direction);
			break;
		case 'created':
			rowsQuery = rowsQuery.orderBy('created_at', direction).orderBy('uid', direction);
			break;
		default:
			rowsQuery = rowsQuery.orderBy('uid', direction);
			break;
	}

	const users = await rowsQuery
		.limit(pageSize)
		.offset((page - 1) * pageSize)
		.execute();

	return { users, total, filteredTotal, page, pageSize };
}

export async function removeUser(db: Kysely<Database>, userEmail: string) {
	const result = await db.deleteFrom('users').where('email', '=', userEmail).returningAll().executeTakeFirst();
	invalidateAdminExistenceCache();
	return result;
}

export async function hasAdmin(db: Kysely<Database>): Promise<boolean> {
	const cached = adminExistenceCache.get('has-admin');
	if (cached !== undefined) {
		return cached === 1;
	}

	const { exists } = await db
		.selectNoFrom(eb => eb.exists(eb.selectFrom('users').select('email').where('is_admin', '=', true)).as('exists'))
		.executeTakeFirstOrThrow();
	adminExistenceCache.set('has-admin', exists ? 1 : 0);
	return Boolean(exists);
}

export async function getUserProfile(user: User): Promise<GameProfile> {
	const userSkinProfile = user.skin_hash
		? (await readCache(user.skin_hash, user.skin_slim ? 'slim' : 'classic'))?.signature || null
		: null;

	const properties: GameProfileProperty[] = [];
	if (userSkinProfile) {
		properties.push({
			name: 'textures',
			...userSkinProfile
		});
	}
	properties.push({
		name: 'uploadableTextures',
		value: 'skin'
	});

	return {
		id: user.profile_uuid?.replaceAll('-', '') || '',
		name: user.profile_name || '',
		properties
	};
}

export function getUserInfo(user: User | null) {
	return {
		id: user?.profile_uuid?.replaceAll('-', ''),
		properties: []
	};
}

export function toPublicUser(user: User) {
	return {
		uid: user.uid,
		email: user.email,
		emailVerified: user.email_verified,
		isAdmin: user.is_admin,
		suspended: user.suspended,
		profileUuid: user.profile_uuid,
		profileName: user.profile_name,
		skinHash: user.skin_hash,
		skinUrl: user.skin_hash ? `/api/yggdrasil/api/skin/${user.skin_hash}` : null,
		skinSlim: user.skin_slim,
		mustChangePassword: user.must_change_password,
		createdAt: user.created_at,
		nameChangedAt: user.name_changed_at,
		deletionRequestedAt: user.deletion_requested_at
	};
}
