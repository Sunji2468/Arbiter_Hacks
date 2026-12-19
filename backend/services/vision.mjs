import { pipeline, RawImage } from '@huggingface/transformers';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

export async function loadClassifier() {
  return pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
    dtype: 'q8',
    device: 'cpu',
    cache_dir: fileURLToPath(new URL('../.models/', import.meta.url)),
  });
}

// Decode within a pixel budget before passing any pixels to the model.
export async function decodePhoto(bytes) {
  const { data, info } = await sharp(bytes, { limitInputPixels: 48_000_000 })
    .rotate().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return new RawImage(new Uint8ClampedArray(data), info.width, info.height, info.channels);
}
