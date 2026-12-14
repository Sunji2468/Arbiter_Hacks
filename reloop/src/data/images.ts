import type { ImageSourcePropType } from 'react-native';
import credits from '../../assets/products/credits.json';

/** Real product photos (Wikimedia Commons, openly licensed). Attribution in assets/products/credits.json. */
export const PRODUCT_PHOTOS: Record<string, ImageSourcePropType> = {
  'pet-bottle': require('../../assets/products/pet-bottle.jpg'),
  'aluminum-can': require('../../assets/products/aluminum-can.jpg'),
  'paper-cup': require('../../assets/products/paper-cup.jpg'),
  'glass-jar': require('../../assets/products/glass-jar.jpg'),
  'cardboard-box': require('../../assets/products/cardboard-box.jpg'),
  'aa-batteries': require('../../assets/products/aa-batteries.jpg'),
  'old-laptop': require('../../assets/products/old-laptop.jpg'),
  'shopping-bag': require('../../assets/products/shopping-bag.jpg'),
  'food-scraps': require('../../assets/products/food-scraps.jpg'),
  'takeout-container': require('../../assets/products/takeout-container.jpg'),
};

type Credit = { title: string; author: string; license: string; url: string };
export const PHOTO_CREDITS = credits as Record<string, Credit>;
