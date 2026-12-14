export interface CompostItem { name: string; verdict: 'yes' | 'no' | 'check'; note: string }

/** General home-composting guidance (greens/browns). Municipal programs may differ. */
export const COMPOST_ITEMS: CompostItem[] = [
  { name: 'Fruit and vegetable scraps', verdict: 'yes', note: 'Green material.' },
  { name: 'Coffee grounds and filters', verdict: 'yes', note: 'Green material.' },
  { name: 'Eggshells', verdict: 'yes', note: 'Crush them first.' },
  { name: 'Tea bags', verdict: 'check', note: 'Many contain plastic. Use loose tea or plastic-free bags.' },
  { name: 'Leaves and grass clippings', verdict: 'yes', note: 'Leaves are brown, clippings are green.' },
  { name: 'Shredded paper and cardboard', verdict: 'yes', note: 'Brown material. Avoid glossy or coated paper.' },
  { name: 'Paper cups', verdict: 'no', note: 'Plastic-lined, so not for compost. Mecklenburg County accepts them in curbside recycling.' },
  { name: 'Meat and fish', verdict: 'check', note: 'Keep out of home piles (pests, odor). Mecklenburg food-scrap drop-offs accept it.' },
  { name: 'Dairy', verdict: 'check', note: 'Keep out of home piles. Accepted at Mecklenburg food-scrap drop-offs.' },
  { name: 'Oils and grease', verdict: 'no', note: 'Slows composting and attracts pests.' },
  { name: 'Pet waste', verdict: 'no', note: 'May carry pathogens.' },
  { name: 'Citrus peels', verdict: 'check', note: 'Fine in small amounts. Avoid in worm bins.' },
  { name: 'Compostable plastic', verdict: 'check', note: 'Only if your compost site says it accepts it.' },
];
