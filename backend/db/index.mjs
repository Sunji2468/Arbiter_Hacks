import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in backend/.env.');
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
});
export const prisma = new PrismaClient({ adapter });

export async function listProducts() {
  const products = await prisma.recognitionProduct.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
  });
  if (!products.length) throw new Error('Recognition catalog is empty. Run npm run db:init.');
  return products;
}
