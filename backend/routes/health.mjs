import { Router } from 'express';
import { listProducts } from '../db/index.mjs';

const router = Router();
router.get('/health', async (_req, res) => {
  try {
    const products = await listProducts();
    res.json({ status: 'ready', database: 'connected', products: products.length });
  } catch {
    res.status(503).json({ status: 'unavailable', database: 'unavailable' });
  }
});

export default router;
