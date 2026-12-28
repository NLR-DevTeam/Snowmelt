import type { FastifyReply } from 'fastify';

const forbiddenOperation = (errorMessage: string) => ({
	error: 'ForbiddenOperationException',
	errorMessage
});

// --- Yggdrasil API (authserver / sessionserver) ---

export function invalidToken(res?: FastifyReply) {
	const payload = forbiddenOperation('Invalid token.');
	return res ? res.code(403).send(payload) : payload;
}

export function invalidCredentials(res?: FastifyReply) {
	const payload = forbiddenOperation('Invalid credentials. Invalid username or password.');
	return res ? res.code(403).send(payload) : payload;
}

export function noProfile(res?: FastifyReply) {
	const payload = forbiddenOperation('No profile was found for this user.');
	return res ? res.code(403).send(payload) : payload;
}

export function invalidProfile(res?: FastifyReply) {
	const payload = forbiddenOperation('Invalid profile.');
	return res ? res.code(403).send(payload) : payload;
}

export function accessDenied(res?: FastifyReply) {
	const payload = forbiddenOperation('Player is not allowed to authenticate.');
	return res ? res.code(403).send(payload) : payload;
}

// --- Minecraft Services API (minecraftservices) ---

export function unauthorized(res?: FastifyReply) {
	const payload = { error: 'Unauthorized', errorMessage: 'The request requires user authentication' };
	return res ? res.code(401).send(payload) : payload;
}

export function illegalArgument(errorMessage: string, res?: FastifyReply) {
	const payload = { error: 'IllegalArgumentException', errorMessage };
	return res ? res.code(400).send(payload) : payload;
}

export function internalError(errorMessage: string, res?: FastifyReply) {
	const payload = { error: 'InternalError', errorMessage };
	return res ? res.code(500).send(payload) : payload;
}

// --- Extension APIs (/api/...) ---

export function skinChangeNotAllowed(res?: FastifyReply) {
	const payload = { error: 'Skin change is not allowed.' };
	return res ? res.code(403).send(payload) : payload;
}

export function malformedRequest(res?: FastifyReply) {
	const payload = { error: 'Malformed request.' };
	return res ? res.code(400).send(payload) : payload;
}

export function invalidSkin(res?: FastifyReply) {
	const payload = { error: 'Invalid skin.' };
	return res ? res.code(400).send(payload) : payload;
}

// --- Site account APIs (/api/...) ---

function respondError(status: number, error: string, errorMessage: string, res?: FastifyReply) {
	const payload = { error, errorMessage };
	return res ? res.code(status).send(payload) : payload;
}

export function unauthorizedMessage(errorMessage: string, res?: FastifyReply) {
	return respondError(401, 'Unauthorized', errorMessage, res);
}

export function forbidden(errorMessage: string, res?: FastifyReply) {
	return respondError(403, 'Forbidden', errorMessage, res);
}

export function notFound(errorMessage: string, res?: FastifyReply) {
	return respondError(404, 'NotFound', errorMessage, res);
}

export function conflict(errorMessage: string, res?: FastifyReply) {
	return respondError(409, 'Conflict', errorMessage, res);
}
