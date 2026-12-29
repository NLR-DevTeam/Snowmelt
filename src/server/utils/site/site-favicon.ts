import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { dataDir } from '../../data.ts';

const FAVICON_FILENAME = 'favicon.ico';
const LEGACY_PNG_FILENAME = 'favicon.png';
const MAX_SOURCE_SIZE = 512 * 1024;
const FAVICON_SIZE = 256;

function faviconPath() {
	return path.join(dataDir, FAVICON_FILENAME);
}

function isIco(buffer: Buffer) {
	if (buffer.length < 6 + 16 || buffer[0] !== 0 || buffer[1] !== 0 || buffer[2] !== 1 || buffer[3] !== 0) {
		return false;
	}

	const count = buffer.readUInt16LE(4);
	if (count < 1 || buffer.length < 6 + count * 16) {
		return false;
	}

	for (let index = 0; index < count; index += 1) {
		const entryOffset = 6 + index * 16;
		const size = buffer.readUInt32LE(entryOffset + 8);
		const dataOffset = buffer.readUInt32LE(entryOffset + 12);
		if (size === 0 || dataOffset < 6 + count * 16 || dataOffset + size > buffer.length) {
			return false;
		}
	}

	return true;
}

function pngToIco(png: Buffer) {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(1, 4);

	const entry = Buffer.alloc(16);
	entry.writeUInt8(0, 0);
	entry.writeUInt8(0, 1);
	entry.writeUInt8(0, 2);
	entry.writeUInt8(0, 3);
	entry.writeUInt16LE(1, 4);
	entry.writeUInt16LE(32, 6);
	entry.writeUInt32LE(png.length, 8);
	entry.writeUInt32LE(22, 12);

	return Buffer.concat([header, entry, png]);
}

export function getFaviconUrl() {
	try {
		const stats = fs.statSync(faviconPath());
		if (stats.isFile()) {
			return `/api/favicon?v=${Math.floor(stats.mtimeMs)}`;
		}
	} catch {
		// No uploaded favicon yet.
	}

	return '';
}

export async function readFaviconFile() {
	try {
		const buffer = await fsp.readFile(faviconPath());
		return {
			buffer,
			contentType: 'image/x-icon'
		};
	} catch {
		return null;
	}
}

export async function removeFaviconFile() {
	await fsp.unlink(faviconPath()).catch(() => undefined);
	await fsp.unlink(path.join(dataDir, LEGACY_PNG_FILENAME)).catch(() => undefined);
}

export async function saveFaviconFromDataUrl(dataUrl: string) {
	const raw = dataUrl.trim();
	const match = /^data:([^;,]*);base64,([A-Za-z0-9+/=\s]+)$/.exec(raw);
	if (!match) {
		return { ok: false as const, errorMessage: '无法读取图标文件' };
	}

	const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
	if (buffer.length === 0) {
		return { ok: false as const, errorMessage: '图标文件内容为空' };
	}

	if (buffer.length > MAX_SOURCE_SIZE) {
		return { ok: false as const, errorMessage: '图标源文件不能超过 512KB' };
	}

	let ico: Buffer;
	if (isIco(buffer)) {
		ico = buffer;
	} else {
		try {
			const png = await sharp(buffer, {
				failOn: 'error',
				limitInputPixels: 50_000_000
			})
				.rotate()
				.resize(FAVICON_SIZE, FAVICON_SIZE, {
					fit: 'contain',
					background: { r: 0, g: 0, b: 0, alpha: 0 }
				})
				.png({ compressionLevel: 9 })
				.toBuffer();
			ico = pngToIco(png);
		} catch {
			return { ok: false as const, errorMessage: '图标文件内容无效，请上传常见图片文件' };
		}
	}

	await fsp.mkdir(dataDir, { recursive: true });
	await fsp.writeFile(faviconPath(), ico);
	await fsp.unlink(path.join(dataDir, LEGACY_PNG_FILENAME)).catch(() => undefined);
	return { ok: true as const };
}

export async function applyFaviconChange(options: { faviconDataUrl?: string; removeFavicon?: boolean }) {
	if (options.faviconDataUrl) {
		return saveFaviconFromDataUrl(options.faviconDataUrl);
	}

	if (options.removeFavicon) {
		await removeFaviconFile();
	}

	return { ok: true as const };
}
