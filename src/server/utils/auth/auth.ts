import type { FastifyReply, FastifyRequest } from 'fastify';
import { db } from '../../db/connection.ts';
import { queryUser, type User } from '../../db/table/users.ts';

declare module 'fastify' {
	interface FastifyRequest {
		authUser?: User;
	}
}

export async function resolveAuthUser(req: FastifyRequest): Promise<User | null> {
	try {
		await req.jwtVerify();
		const payload = req.user;
		if (!payload || typeof payload !== 'object' || !('email' in payload) || typeof payload.email !== 'string') {
			return null;
		}

		const sessionVersion =
			'sessionVersion' in payload && typeof payload.sessionVersion === 'number' ? payload.sessionVersion : 0;
		const user = await queryUser(db, { email: payload.email });
		if (!user || user.suspended || sessionVersion !== user.session_version) {
			return null;
		}

		return user;
	} catch {
		return null;
	}
}

export async function setAuthCookie(reply: FastifyReply, email: string, sessionVersion: number) {
	const token = await reply.jwtSign({ email, sessionVersion });
	reply.setCookie('snowmelt-auth', token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: reply.request.protocol === 'https',
		maxAge: 30 * 24 * 60 * 60
	});
}

export function clearAuthCookie(reply: FastifyReply) {
	reply.clearCookie('snowmelt-auth', { path: '/' });
}
