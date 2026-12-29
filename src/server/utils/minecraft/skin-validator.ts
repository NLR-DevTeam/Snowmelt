import sharp from 'sharp';

async function isValidMinecraftSkin(buffer: Buffer): Promise<boolean> {
	try {
		const image = sharp(buffer);
		const metadata = await image.metadata();

		if (metadata.format !== 'png') {
			return false;
		}

		const { width, height } = metadata;
		if (!width || !height) {
			return false;
		}

		const isStandard = (width == 64 && height == 64) || (width == 64 && height == 32);
		if (!isStandard) {
			return false;
		}

		const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

		let hasVisibleHeadPixel = false;
		for (let y = 8; y < 16; y++) {
			for (let x = 8; x < 16; x++) {
				const alphaIndex = (y * width + x) * info.channels + 3;
				if (data[alphaIndex] > 0) {
					hasVisibleHeadPixel = true;
					break;
				}
			}

			if (hasVisibleHeadPixel) {
				break;
			}
		}

		return hasVisibleHeadPixel;
	} catch {
		return false;
	}
}

export async function toValidatedSkin(buffer: Buffer): Promise<Buffer | null> {
	if (!(await isValidMinecraftSkin(buffer))) {
		return null;
	}

	return await sharp(buffer)
		.ensureAlpha()
		.raw()
		.toFormat('png')
		.toBuffer({ resolveWithObject: true })
		.then(res => res.data)
		.catch(() => null);
}
