import type { FastifyRequest } from 'fastify';
import { db } from '../../db/connection.ts';
import { queryToken } from '../../db/table/access-tokens.ts';
import { queryUser } from '../../db/table/users.ts';
import { toSignedUUID } from '../minecraft/uuid.ts';

export async function authorize(req: FastifyRequest, targetUUID?: string) {
	const token = req.headers.authorization?.split('Bearer ')[1];
	if (!token) {
		return null;
	}

	const accessToken = await queryToken(db, token);
	if (!accessToken) {
		return null;
	}

	const user = await queryUser(db, { email: accessToken.user });
	if (!user || user.suspended || !user.email_verified || (targetUUID && user.profile_uuid != toSignedUUID(targetUUID))) {
		return null;
	}

	return { accessToken, user };
}
