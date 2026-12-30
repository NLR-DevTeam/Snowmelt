import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';
import fastifyMultipart from '@fastify/multipart';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { configDotenv } from 'dotenv';
import fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import fs from 'node:fs';
import path from 'node:path';
import { initializeEnvFile } from './config/initialize.ts';
import { validateConfig } from './config/validator.ts';
import { repoRoot } from './paths.ts';
import type { ApiHandler } from './types.ts';
import { illegalArgument, internalError } from './utils/errors/api-error.ts';

interface FastifyModuleWithVerifier {
	handlers: ApiHandler[];
	verify?: (req: fastify.FastifyRequest, res: fastify.FastifyReply) => Promise<void>;
}

const envPath = path.join(repoRoot, '.env');
try {
	const envInit = await initializeEnvFile(envPath, path.join(repoRoot, '.env.example'));
	if (envInit.copiedExample) {
		console.log('Created .env from .env.example.');
	}
	if (envInit.generatedJwtSecret) {
		console.log('Generated a new JWT_SECRET in .env.');
	}
} catch (error) {
	console.error(`Failed to initialize .env: ${error instanceof Error ? error.message : String(error)}`);
	process.exit(1);
}

configDotenv({
	path: envPath,
	quiet: true
});

const invalidConfigList = validateConfig(process.env as Record<string, string>);
if (invalidConfigList.length > 0) {
	console.error(`Invalid configuration file, exiting:\n${invalidConfigList.map(it => ' - ' + it).join('\n')}`);
	process.exit(1);
}

if (process.env.http_proxy) {
	console.log('Setting global proxy:', process.env.http_proxy);
	const { setGlobalDispatcher, ProxyAgent } = await import('undici');

	setGlobalDispatcher(
		new ProxyAgent({ uri: process.env.http_proxy, connectTimeout: 30 * 1000, headersTimeout: 0, bodyTimeout: 0 })
	);
}

// Defer import to let them use the correct env
const { getConfBoolean, getConfFileSize, getConfNumber, getConfString } = await import('./config/getter.ts');
const { loadData } = await import('./data.ts');
const { db } = await import('./db/connection.ts');
const { hasAdmin } = await import('./db/table/users.ts');
const { resolveAuthUser } = await import('./utils/auth/auth.ts');

await loadData();

if (!(await hasAdmin(db))) {
	console.log('** No admin account found in database, please visit the website to setup an admin account. **');
}

const app = fastify({
	logger: true,
	trustProxy: getConfBoolean('TRUST_PROXY'),
	bodyLimit: getConfFileSize('MAX_BODY')
});

await app.register(fastifyCookie);
await app.register(fastifyRateLimit);

await app.register(fastifyMultipart, {
	limits: {
		fileSize: getConfFileSize('MAX_FILE_SIZE')
	}
});

await app.register(fastifyStatic, {
	root: path.join(repoRoot, 'public')
});

const pageRoutes: Record<string, string> = {
	'/login': 'pages/login.html',
	'/register': 'pages/login.html',
	'/forgot-password': 'pages/forgot-password.html',
	'/setup': 'pages/setup.html',
	'/account': 'pages/account.html',
	'/admin': 'pages/admin.html'
};

for (const [route, file] of Object.entries(pageRoutes)) {
	app.get(route, async (_req, res) => {
		return res.sendFile(file);
	});
}

await app.register(fastifyJwt, {
	secret: getConfString('JWT_SECRET'),
	cookie: {
		cookieName: 'snowmelt-auth',
		signed: false
	},
	sign: {
		expiresIn: '30d'
	}
});

const handlers = await (async function walkDir(dir: string) {
	const result: ApiHandler[] = [];
	const files = fs.readdirSync(dir);
	for (const file of files) {
		const targetPath = path.join(dir, file);
		if (fs.statSync(targetPath).isDirectory()) {
			const subHandlers = await walkDir(targetPath);
			result.push(...subHandlers);
			continue;
		}

		if (file.endsWith('.ts')) {
			const handler = (await import(targetPath)).default;
			if (!handler?.fastifyRegistrar) {
				continue;
			}

			result.push(handler);
		}
	}

	return result;
})(path.join(import.meta.dirname, 'api-handlers'));

const passwordChangeAllowedPaths: Record<string, true> = {
	'/api/auth/me': true,
	'/api/auth/logout': true,
	'/api/user/password/forced': true
};

function rejectPasswordChangeRequired(req: FastifyRequest, res: FastifyReply, user: { must_change_password: boolean }) {
	if (!user.must_change_password) {
		return false;
	}

	const requestPath = req.url.split('?')[0];
	if (passwordChangeAllowedPaths[requestPath]) {
		return false;
	}

	res.code(403).send({ error: 'PasswordChangeRequired', errorMessage: '首次登录必须先修改初始密码' });
	return true;
}

const verifyUser: FastifyModuleWithVerifier['verify'] = async (req, res) => {
	const user = await resolveAuthUser(req);
	if (!user) {
		return res.code(401).send({ code: 401, error: 'Unauthorized' });
	}

	req.authUser = user;
	if (rejectPasswordChangeRequired(req, res, user)) {
		return;
	}
};

const verifyAdmin: FastifyModuleWithVerifier['verify'] = async (req, res) => {
	const user = await resolveAuthUser(req);
	if (!user) {
		return res.code(401).send({ code: 401, error: 'Unauthorized' });
	}

	if (!user.is_admin) {
		return res.code(403).send({ code: 403, error: 'Admin permission required' });
	}

	req.authUser = user;
	if (rejectPasswordChangeRequired(req, res, user)) {
		return;
	}
};

for (const it of [
	{ handlers: handlers.filter(it => !it.privillege) },
	{ handlers: handlers.filter(it => it.privillege == 'user'), verify: verifyUser },
	{ handlers: handlers.filter(it => it.privillege == 'admin'), verify: verifyAdmin }
] as FastifyModuleWithVerifier[]) {
	await app.register(
		inst => {
			it.handlers.forEach(handler => handler.fastifyRegistrar(inst));
			it.verify && inst.addHook('onRequest', it.verify);
		},
		{ prefix: '/api' }
	);
}

app.addHook('onRequest', async (_req, res) => {
	res.header('X-Authlib-Injector-API-Location', '/api/yggdrasil');
});

app.setErrorHandler((error: any, _req, res) => {
	console.log('err', error);
	if ('validation' in error && error.validation) {
		return illegalArgument(error.message || 'Invalid request payload', res);
	}

	internalError(error.message || 'Internal server error', res);
});

await app.listen({
	host: getConfString('HOST'),
	port: getConfNumber('PORT')
});
