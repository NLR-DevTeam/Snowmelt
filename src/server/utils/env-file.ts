import fs from 'node:fs/promises';
import path from 'node:path';

export async function updateEnvFile(filePath: string, updates: Record<string, string>) {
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
	const tempPath = path.join(path.dirname(filePath), `.env.tmp-${process.pid}-${Date.now()}`);
	await fs.writeFile(tempPath, output, { mode });
	await fs.rename(tempPath, filePath);
}

function serializeEnvValue(value: string) {
	if (/^[A-Za-z0-9_./:@,+-]*$/.test(value)) {
		return value;
	}

	return JSON.stringify(value);
}
