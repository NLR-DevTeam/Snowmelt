import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import { parse as parseEnv } from 'dotenv';
import { updateEnvFile } from './env-file.ts';

export interface EnvInitializationResult {
	copiedExample: boolean;
	generatedJwtSecret: boolean;
}

export async function initializeEnvFile(
	envPath: string,
	examplePath: string
): Promise<EnvInitializationResult> {
	let content: string;
	let copiedExample = false;
	try {
		content = await fs.readFile(envPath, 'utf8');
	} catch (error) {
		if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) {
			throw error;
		}

		content = await fs.readFile(examplePath, 'utf8');
		await fs.writeFile(envPath, content, { mode: 0o600, flag: 'wx' });
		copiedExample = true;
	}

	const fileSecret = (parseEnv(content).JWT_SECRET ?? '').trim();
	const envSecret = (process.env.JWT_SECRET ?? '').trim();
	let generatedJwtSecret = false;

	if (!envSecret) {
		if (fileSecret) {
			process.env.JWT_SECRET = fileSecret;
		} else {
			const secret = randomBytes(32).toString('hex');
			await updateEnvFile(envPath, { JWT_SECRET: secret });
			process.env.JWT_SECRET = secret;
			generatedJwtSecret = true;
		}
	}

	return { copiedExample, generatedJwtSecret };
}
