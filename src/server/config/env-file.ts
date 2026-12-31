import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

let writeQueue: Promise<void> = Promise.resolve();

export function updateEnvFile(filePath: string, updates: Record<string, string>) {
	const task = writeQueue.then(() => writeEnvFile(filePath, updates));
	writeQueue = task.then(
		() => undefined,
		() => undefined
	);
	return task;
}

async function writeEnvFile(filePath: string, updates: Record<string, string>) {
	let content = '';
	let mode = 0o600;
	try {
		content = await fs.readFile(filePath, 'utf8');
		const stat = await fs.stat(filePath);
		mode = stat.mode & 0o777;
	} catch (error) {
		if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) {
			throw error;
		}
	}

	const seen = new Set<string>();
	const lines = content === '' ? [] : content.split(/\r?\n/);
	const nextLines = lines.map(line => {
		const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
		if (!match) {
			return line;
		}

		const key = match[1];
		const value = updates[key];
		if (value === undefined) {
			return line;
		}

		seen.add(key);
		return `${key}=${serializeEnvValue(value)}`;
	});

	for (const [key, value] of Object.entries(updates)) {
		if (!seen.has(key)) {
			nextLines.push(`${key}=${serializeEnvValue(value)}`);
		}
	}

	while (nextLines.length > 0 && nextLines[nextLines.length - 1] === '') {
		nextLines.pop();
	}

	const output = nextLines.length > 0 ? nextLines.join('\n') + '\n' : '';
	const tempPath = path.join(path.dirname(filePath), `.env.tmp-${process.pid}-${randomUUID()}`);
	try {
		await fs.writeFile(tempPath, output, { mode });
		await fs.rename(tempPath, filePath);
	} catch (error) {
		await fs.unlink(tempPath).catch(() => undefined);
		throw error;
	}
}

function serializeEnvValue(value: string) {
	if (/^[A-Za-z0-9_./:@,+-]*$/.test(value)) {
		return value;
	}

	return JSON.stringify(value);
}
