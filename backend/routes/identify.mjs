import { Router } from 'express';
import { listProducts } from '../db/index.mjs';
import { RequestError } from '../errors.mjs';
import { decodePhoto, loadClassifier } from '../services/vision.mjs';

const router = Router();
const other = 'an unrelated object or scenery';
const maxBytes = 12 * 1024 * 1024;
const classify = await loadClassifier();
let busy = false;

async function readPhoto(req) {
  const type = req.headers['content-type'] ?? '';
  if (!/^multipart\/form-data\s*;/i.test(type)) throw new RequestError(415, 'Use a multipart image upload.');
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > maxBytes) throw new RequestError(413, 'Upload exceeds 12 MiB.');
    chunks.push(chunk);
  }
  let form;
  try {
    form = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': type } }).formData();
  } catch {
    throw new RequestError(400, 'Invalid multipart upload.');
  }
  const file = form.get('image');
  if (!(file instanceof Blob) || !file.size) throw new RequestError(400, 'An image file is required.');
  try {
    return await decodePhoto(Buffer.from(await file.arrayBuffer()));
  } catch {
    throw new RequestError(422, 'Could not decode this photo.');
  }
}

router.post('/identify', async (req, res) => {
  if (Number(req.headers['content-length']) > maxBytes) throw new RequestError(413, 'Upload exceeds 12 MiB.');
  if (busy) throw new RequestError(503, 'Processing another photo. Try again shortly.');
  busy = true;
  try {
    const photo = await readPhoto(req);
    const products = await listProducts();
    const productsByName = new Map(products.map(product => [product.name, product.id]));
    const labels = [...productsByName.keys(), other];
    const ranked = await classify(photo, labels);
    // Scores rank the supplied labels. Even the best match needs user confirmation.
    const candidates = ranked[0].label === other ? [] : ranked
      .filter(result => result.label !== other).slice(0, 3).map(result => productsByName.get(result.label));
    res.json({ candidates, confidence: ranked[0].label === other ? 0 : ranked[0].score });
  } finally {
    busy = false;
  }
});

router.all('/identify', (_req, res) => res.set('Allow', 'POST').status(405).json({ error: 'Use POST.' }));

export default router;
