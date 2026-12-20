BEGIN;
CREATE TABLE IF NOT EXISTS public.recognition_products (
  id text PRIMARY KEY,
  name text NOT NULL
);
ALTER TABLE public.recognition_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recognition_products
  DROP CONSTRAINT IF EXISTS recognition_products_name_key,
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
CREATE UNIQUE INDEX IF NOT EXISTS recognition_active_name ON public.recognition_products(name) WHERE active;
COMMIT;
