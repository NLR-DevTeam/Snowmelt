import type { FastifyRequest } from 'fastify';

export interface SkinUploadData {
	model: string | null;
	file: Buffer | null;
}

export function isMultipartFileTooLarge(error: unknown) {
	return typeof error === 'object' && error !== null && 'code' in error && error.code === 'FST_REQ_FILE_TOO_LARGE';
}

export async function readSkinMultipart(req: FastifyRequest): Promise<SkinUploadData> {
	let model: string | null = null;
	let file: Buffer | null = null;

	for await (const part of req.parts()) {
		if (part.type === 'file') {
			if (part.fieldname === 'file' && !file) {
				file = await part.toBuffer();
			} else {
				part.file.resume();
			}
			continue;
		}

		if (part.fieldname === 'model' && model === null) {
			model = String(part.value ?? '');
		}
	}

	return { model, file };
}
