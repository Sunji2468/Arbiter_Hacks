import { createRequire } from 'node:module';
import { prisma } from './index.mjs';

// Use the app's locked TypeScript loader and catalog without starting Expo.
const fromApp = createRequire(new URL('../../reloop/package.json', import.meta.url));
const { require: load } = fromApp('tsx/cjs/api');
const { PRODUCTS } = load('../../reloop/src/data/products.ts', import.meta.url);
const catalog = PRODUCTS.map(({ id, name }) => ({ id, name }));
if (!catalog.length || catalog.some(row => !row.id?.trim() || !row.name?.trim())) {
  throw new Error('Refusing to sync an empty or incomplete catalog.');
}

const ids = new Set(catalog.map(p => p.id));
const names = new Set(catalog.map(p => p.name));
if (ids.size !== catalog.length || names.size !== catalog.length) {
  throw new Error('Catalog IDs and names must be unique.');
}

try {
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('reloop.catalog'))`;
    const products = tx.recognitionProduct;
    const active = await products.findMany({ where: { active: true } });
    const oldNames = new Map(active.map(p => [p.id, p.name]));
    const changed = catalog.filter(p => oldNames.get(p.id) !== p.name);

    // Release names first so two products can swap names in one update.
    const retire = active.filter(p => !ids.has(p.id)).map(p => p.id);
    await products.updateMany({
      where: { id: { in: [...retire, ...changed.map(p => p.id)] }, active: true },
      data: { active: false },
    });
    for (const { id, name } of changed) {
      await products.upsert({
        where: { id },
        update: { name, active: true },
        create: { id, name },
      });
    }
  }, { timeout: 60000 });
  console.log(`Synced ${catalog.length} products.`);
} finally {
  await prisma.$disconnect();
}
