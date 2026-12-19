BEGIN;
CREATE TABLE IF NOT EXISTS recognition_products (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE
);

INSERT INTO recognition_products (id, name) VALUES
  ('pet-bottle', 'Plastic drink bottle'),
  ('aluminum-can', 'Aluminum can'),
  ('paper-cup', 'Paper cup'),
  ('cardboard-box', 'Cardboard box'),
  ('aa-batteries', 'Household batteries'),
  ('shopping-bag', 'Plastic shopping bag'),
  ('glass-jar', 'Glass jar'),
  ('takeout-container', 'Clear takeout container'),
  ('food-scraps', 'Food scraps'),
  ('laptop', 'Laptop'),
  ('smartphone', 'Smartphone'),
  ('tv', 'TV or monitor'),
  ('microwave', 'Microwave oven'),
  ('fridge', 'Refrigerator or freezer'),
  ('mascara', 'Mascara'),
  ('lipstick', 'Lipstick'),
  ('pump-bottle', 'Lotion or shampoo pump bottle'),
  ('nail-polish', 'Nail polish or remover'),
  ('detergent-jug', 'Laundry detergent jug'),
  ('clothing', 'Clothing'),
  ('shoes', 'Shoes'),
  ('lumber', 'Lumber or wood scraps'),
  ('drywall', 'Drywall'),
  ('brick-concrete', 'Bricks, concrete or tile'),
  ('carpet', 'Carpet and padding'),
  ('paint-can', 'Paint can')
ON CONFLICT (id) DO NOTHING;
COMMIT;
