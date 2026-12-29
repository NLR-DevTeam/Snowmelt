import { getConfBoolean } from '../../config/getter.ts';
import { db } from '../../db/connection.ts';
import { queryUser } from '../../db/table/users.ts';
import { queryPremiumUUIDStrict } from './mojang-api.ts';

export const PLAYER_NAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export async function checkProfileNameAvailable(name: string, excludeEmail?: string): Promise<string | null> {
	if (!PLAYER_NAME_PATTERN.test(name)) {
		return '玩家名只能包含字母、数字和下划线，长度为 3 到 16 个字符';
	}

	const existing = await queryUser(db, { profile_name: name });
	if (existing && existing.email !== excludeEmail) {
		return '该玩家名已被本站其他账号使用';
	}

	if (getConfBoolean('MOJANG_FALLBACK_ENABLED') && !getConfBoolean('SELF_NAME_CHANGE_ALLOW_DUPLICATE')) {
		let premiumUUID: string | null;
		try {
			premiumUUID = await queryPremiumUUIDStrict(name);
		} catch (error) {
			console.error('Failed to validate premium profile name', name, error);
			return '暂时无法校验正版玩家名，请稍后重试';
		}

		if (premiumUUID) {
			return '该玩家名属于正版账号，请修改';
		}
	}

	return null;
}
