import type { ImageSourcePropType } from 'react-native';

/* ------------------------------------------------------------------
 * Restaurant details and menu.
 * What a new install starts with. Changes made in the app (Menu & prices,
 * Settings) are saved on the device and win over this file.
 * Prices come from the printed menus: one for Dine In AC, one for
 * everything else (Non-AC dine-in, takeaway and delivery).
 * ------------------------------------------------------------------ */

export interface RestaurantDetails {
  name: string;
  subtitle: string;
  addressLine: string;
  phone: string;
  gstNo: string;
  thankYou: string;
  /** Printed under the name, e.g. TAX INVOICE. */
  billTitle: string;
}

export const RESTAURANT: RestaurantDetails = {
  name: 'Al-Farooq',
  subtitle: 'Chinese Restaurant',
  /** Optional lines printed under the name on the bill. Leave '' to hide. */
  addressLine: '',
  phone: '',
  gstNo: '',
  thankYou: 'Thank you, visit again!',
  billTitle: 'TAX INVOICE',
};

/** Sections with their own drawing and place in the list. */
export type KnownCategory =
  | 'rice'
  | 'noodles'
  | 'soup'
  | 'dishes'
  | 'chopsuey'
  | 'springroll'
  | 'kepsa'
  | 'drinks'
  | 'extras'
  | 'water';

/** One of the known sections, or the name of a section made in the app. */
export type CategoryId = KnownCategory | (string & {});

export interface Category {
  id: CategoryId;
  label: string;
}

export const CATEGORIES: Category[] = [
  { id: 'rice', label: 'Rice' },
  { id: 'noodles', label: 'Noodles' },
  { id: 'soup', label: 'Soup' },
  { id: 'dishes', label: 'Dishes' },
  { id: 'chopsuey', label: 'Chopsuey' },
  { id: 'springroll', label: 'Spring Roll' },
  { id: 'kepsa', label: 'Kepsa' },
  { id: 'drinks', label: 'Cold Drinks' },
  { id: 'extras', label: 'Extras' },
  { id: 'water', label: 'Water' },
];

/** veg / egg / nonveg are the food types (veg can be relabelled, e.g. Paneer); regular = no type. */
export type VariantKey = 'veg' | 'egg' | 'nonveg' | 'regular';
export type SizeKey = 'half' | 'full';
/** How a dish is made. Same price either way. */
export type StyleKey = 'dry' | 'gravy';

/**
 * Which printed price list applies.
 * - `std`: Non-AC dine-in, takeaway and delivery.
 * - `ac`: Dine In at an AC table.
 */
export type PriceList = 'std' | 'ac';

/** `half` is optional. Items with only `full` are sold as a single size. */
export interface Price {
  half?: number;
  full: number;
}

export type ListPrices = Record<PriceList, Price>;

export interface MenuItem {
  id: string;
  name: string;
  category: CategoryId;
  prices: Partial<Record<VariantKey, ListPrices>>;
  /** Override how a type is named for this item, e.g. veg → 'Paneer'. */
  labels?: Partial<Record<VariantKey, string>>;
  /** Offer Dry / Gravy. */
  styles?: boolean;
  /** Nameless items (cold drinks, water): the card shows the price as its title. */
  priceTitle?: boolean;
  /** The type is part of the name already ("Boiled Egg"): show its mark, but do not put it in front of the name. */
  hideType?: boolean;
  /** Still listed, but cannot be ordered right now. */
  soldOut?: boolean;
  /** Marked with a star: listed first in its section. */
  favorite?: boolean;
  /** Quick code for the counter, e.g. 72 or GS. Found by the search on the menu. */
  shortCode?: string;
  /** Order types it is sold for. Absent = all. */
  soldFor?: OrderKind[];
  /** Short name used on the printed bill. Optional; built from the type and name otherwise. */
  billName?: string;
  /** Real photo, e.g. require('../../assets/food/fried-rice.jpg'). Falls back to the drawn plate. */
  image?: ImageSourcePropType;
}

/** Same words as the order types in the order store. */
export type OrderKind = 'dinein' | 'takeaway' | 'delivery';

export const VARIANT_ORDER: VariantKey[] = ['veg', 'egg', 'nonveg', 'regular'];

export const DEFAULT_VARIANT_LABELS: Record<VariantKey, string> = {
  veg: 'Veg',
  egg: 'Egg',
  nonveg: 'Chicken',
  regular: 'Regular',
};

export const STYLE_LABEL: Record<StyleKey, string> = { dry: 'Dry', gravy: 'Gravy' };

/** Short prefix used on the bill: "Ch. Fried Rice". */
const BILL_PREFIX: Record<VariantKey, string> = {
  veg: 'Veg',
  egg: 'Egg',
  nonveg: 'Ch.',
  regular: '',
};

/* Price helpers keep the list below short. Read every row as: Non-AC full, Non-AC half, AC full, AC half. */
const pr = (stdFull: number, stdHalf: number, acFull: number, acHalf: number): ListPrices => ({
  std: { full: stdFull, half: stdHalf },
  ac: { full: acFull, half: acHalf },
});
/** One size only (spring rolls, drinks). */
const one = (std: number, ac: number = std): ListPrices => ({ std: { full: std }, ac: { full: ac } });

type Prices = MenuItem['prices'];
type Extra = Partial<Pick<MenuItem, 'labels' | 'styles' | 'priceTitle' | 'billName'>>;
const item = (id: string, name: string, category: CategoryId, prices: Prices, extra: Extra = {}): MenuItem => ({
  id,
  name,
  category,
  prices,
  ...extra,
});

const PANEER = { labels: { veg: 'Paneer' } } as const;
const DRY_GRAVY = { styles: true } as const;

export const MENU: MenuItem[] = [
  /* ---------------- Rice ---------------- */
  item('fried-rice', 'Fried Rice', 'rice', { veg: pr(200, 100, 240, 120), egg: pr(220, 110, 240, 120), nonveg: pr(220, 110, 240, 120) }),
  item('schezwan-rice', 'Schezwan Fried Rice', 'rice', { veg: pr(240, 120, 260, 130), nonveg: pr(240, 120, 260, 130) }),
  item('singapore-rice', 'Singapore Fried Rice', 'rice', { veg: pr(240, 120, 260, 130), nonveg: pr(260, 130, 280, 140) }),
  item('hongkong-rice', 'Hong Kong Fried Rice', 'rice', { veg: pr(240, 120, 260, 130), nonveg: pr(260, 130, 280, 140) }),
  item('white-rice', 'White Fried Rice', 'rice', { veg: pr(240, 120, 260, 130), nonveg: pr(240, 120, 260, 130) }),
  item('combo-rice', 'Combo Rice', 'rice', { nonveg: pr(240, 120, 280, 140) }),
  item('manchurian-rice', 'Manchurian Fried Rice', 'rice', { veg: pr(320, 170, 340, 170), nonveg: pr(320, 160, 360, 180) }),
  item('triple-rice', 'Triple Fried Rice', 'rice', { veg: pr(320, 160, 360, 180), nonveg: pr(340, 170, 380, 190) }),
  item('triple-combo-rice', 'Triple Combo Fried Rice', 'rice', { veg: pr(360, 180, 380, 190), nonveg: pr(360, 180, 400, 200) }),
  item('triple-chilly-rice', 'Triple Chilly Fried Rice', 'rice', { veg: pr(380, 190, 400, 200), nonveg: pr(440, 220, 460, 230) }),
  item('malaysian-rice', 'Malaysian Rice', 'rice', { veg: pr(360, 180, 400, 200), nonveg: pr(360, 180, 400, 200) }),
  item('malaysian-combo-rice', 'Malaysian Combo Fried Rice', 'rice', { nonveg: pr(380, 190, 420, 210) }),
  item('malaysian-chilly-rice', 'Malaysian Chilly Rice', 'rice', { nonveg: pr(400, 200, 420, 210) }),
  item('choper-rice', 'Choper Rice', 'rice', { nonveg: pr(440, 200, 400, 200) }),
  item('1000-rice', '1000 Fried Rice', 'rice', { veg: pr(400, 200, 420, 210), nonveg: pr(440, 200, 420, 210) }),
  // Chicken: no price printed on either menu (a row is missing); 420 / 210 matches 1000 Chilly Noodles. Confirmed 1 Dec 2026.
  item('1000-chilly-rice', '1000 Chilly Fried Rice', 'rice', { veg: pr(400, 200, 420, 210), nonveg: pr(420, 210, 420, 210) }),
  item('1000-combo-rice', '1000 Combo Fried Rice', 'rice', { veg: pr(400, 200, 420, 210) }),
  item('white-chilly-rice', 'White Chilly Fried Rice', 'rice', { veg: pr(380, 190, 400, 200), nonveg: pr(380, 190, 420, 210) }),
  item('chilly-rice', 'Chilly Fried Rice', 'rice', { nonveg: pr(400, 200, 400, 200) }),
  item('biryani-rice', 'Biryani Fried Rice', 'rice', { veg: pr(420, 210, 480, 240), nonveg: pr(440, 220, 480, 240) }),
  item('white-sherpa-rice', 'White Sherpa Fried Rice', 'rice', { veg: pr(420, 210, 460, 230), nonveg: pr(440, 220, 460, 230) }),
  item('4000-combo-rice', '4000 Combo Fried Rice', 'rice', { nonveg: pr(500, 250, 500, 250) }),
  item('hongkong-cc-rice', 'White Hong Kong CC Rice', 'rice', { veg: pr(440, 220, 480, 240) }),
  item('hongkong-crispy-rice', 'White Hong Kong Crispy Fried Rice', 'rice', { nonveg: pr(460, 230, 480, 240) }),
  item('sandwich-rice', 'Sandwich Fried Rice', 'rice', { veg: pr(480, 240, 480, 240), nonveg: pr(500, 250, 520, 260) }),
  item('4000-rice', '4000 Fried Rice', 'rice', { nonveg: pr(500, 250, 520, 260) }),
  item('four-1000-rice', 'Four 1000 Fried Rice', 'rice', { veg: pr(480, 240, 480, 240) }),
  item('boxer-rice', 'Boxer Rice', 'rice', { nonveg: pr(550, 250, 520, 260) }),
  item('white-tripled-rice', 'White Tripled Rice', 'rice', { nonveg: pr(400, 200, 420, 210) }),
  item('alfarook-rice', 'Al Farook Special Rice', 'rice', { regular: pr(500, 250, 500, 250) }),

  /* ---------------- Noodles ---------------- */
  item('hakka-noodles', 'Hakka Noodles', 'noodles', { veg: pr(200, 100, 240, 120), egg: pr(220, 110, 240, 120), nonveg: pr(220, 110, 240, 120) }),
  item('schezwan-noodles', 'Schezwan Noodles', 'noodles', { veg: pr(240, 120, 260, 130), nonveg: pr(240, 120, 260, 130) }),
  item('singapore-noodles', 'Singapore Noodles', 'noodles', { veg: pr(240, 120, 260, 130), nonveg: pr(260, 130, 280, 140) }),
  item('hongkong-noodles', 'Hong Kong Noodles', 'noodles', { veg: pr(260, 130, 260, 130), nonveg: pr(260, 130, 280, 140) }),
  item('white-noodles', 'White Noodles', 'noodles', { veg: pr(240, 120, 260, 130), nonveg: pr(240, 120, 260, 130) }),
  item('manchurian-noodles', 'Manchurian Noodles', 'noodles', { veg: pr(320, 160, 360, 180), nonveg: pr(340, 170, 360, 180) }),
  item('triple-noodles', 'Triple Noodles', 'noodles', { veg: pr(340, 170, 380, 190), nonveg: pr(340, 170, 380, 190) }),
  item('triple-combo-noodles', 'Triple Combo Noodles', 'noodles', { veg: pr(360, 180, 400, 200), nonveg: pr(380, 190, 400, 200) }),
  item('triple-chilly-noodles', 'Triple Chilly Noodles', 'noodles', { veg: pr(360, 180, 400, 200), nonveg: pr(380, 190, 400, 200) }),
  item('malaysian-noodles', 'Malaysian Noodles', 'noodles', { veg: pr(400, 200, 400, 200) }),
  item('malaysian-combo-noodles', 'Malaysian Combo Noodles', 'noodles', { nonveg: pr(380, 190, 420, 210) }),
  item('1000-noodles', '1000 Noodles', 'noodles', { veg: pr(400, 200, 420, 210), nonveg: pr(400, 200, 420, 210) }),
  item('1000-chilly-noodles', '1000 Chilly Noodles', 'noodles', { veg: pr(420, 210, 420, 210), nonveg: pr(420, 210, 420, 210) }),
  item('1000-combo-noodles', '1000 Combo Noodles', 'noodles', { veg: pr(420, 210, 420, 210), nonveg: pr(420, 210, 440, 220) }),
  item('white-chilly-noodles', 'White Chilly Noodles', 'noodles', { veg: pr(380, 190, 400, 200), nonveg: pr(400, 200, 420, 210) }),
  item('biryani-noodles', 'Biryani Noodles', 'noodles', { veg: pr(400, 200, 460, 230), nonveg: pr(440, 220, 460, 230) }),
  item('white-sherpa-noodles', 'White Sherpa Noodles', 'noodles', { veg: pr(420, 210, 460, 230), nonveg: pr(440, 220, 460, 230) }),
  item('hongkong-cc-noodles', 'Hong Kong CC Noodles', 'noodles', { veg: pr(440, 220, 480, 240) }),
  item('white-hongkong-chilly-noodles', 'White Hong Kong Chilly Noodles', 'noodles', { nonveg: pr(460, 230, 480, 240) }),
  item('sandwich-noodles', 'Sandwich Noodles', 'noodles', { veg: pr(480, 240, 480, 240), nonveg: pr(500, 250, 520, 260) }),
  item('four-1000-noodles', 'Four 1000 Noodles', 'noodles', { veg: pr(480, 240, 480, 240), nonveg: pr(500, 250, 520, 260) }),
  item('boxer-noodles', 'Boxer Noodles', 'noodles', { nonveg: pr(500, 250, 520, 260) }),

  /* ---------------- Soup ---------------- */
  item('manchow-soup', 'Manchow Soup', 'soup', { veg: pr(160, 80, 200, 100), nonveg: pr(180, 90, 220, 110) }),
  item('talumain-soup', 'Talumain Soup', 'soup', { veg: pr(160, 80, 200, 100), nonveg: pr(200, 100, 220, 110) }),
  item('noodle-soup', 'Noodle Soup', 'soup', { veg: pr(160, 80, 200, 100), nonveg: pr(220, 110, 220, 110) }),
  item('tomato-soup', 'Tomato Soup', 'soup', { veg: pr(160, 80, 200, 100), nonveg: pr(200, 100, 220, 110) }),
  item('clear-soup', 'Clear Soup', 'soup', { veg: pr(180, 90, 200, 100), nonveg: pr(200, 100, 220, 110) }),
  item('royal-soup', 'Royal Soup', 'soup', { veg: pr(180, 90, 200, 100), nonveg: pr(220, 110, 240, 120) }),
  item('ginger-soup', 'Ginger Soup', 'soup', { nonveg: pr(200, 100, 220, 110) }),
  item('long-fong-soup', 'Long Fong Soup', 'soup', { nonveg: pr(220, 110, 240, 120) }),

  /* ---------------- Dishes (Dry / Gravy where the menu offers it) ---------------- */
  item('bhel', 'Bhel', 'dishes', { veg: pr(260, 130, 280, 140), nonveg: pr(260, 130, 280, 140) }),
  item('manchurian', 'Manchurian', 'dishes', { veg: pr(320, 160, 340, 170), nonveg: pr(340, 170, 360, 180) }, DRY_GRAVY),
  item('chilly', 'Chilly', 'dishes', { veg: pr(320, 160, 340, 170), nonveg: pr(340, 170, 360, 180) }, DRY_GRAVY),
  item('schezwan', 'Schezwan', 'dishes', { veg: pr(320, 160, 360, 180), nonveg: pr(360, 180, 360, 180) }, DRY_GRAVY),
  item('garlic', 'Garlic', 'dishes', { veg: pr(320, 160, 360, 180), nonveg: pr(360, 180, 360, 180) }, DRY_GRAVY),
  item('ginger', 'Ginger', 'dishes', { veg: pr(320, 160, 360, 180), nonveg: pr(360, 180, 360, 180) }, DRY_GRAVY),
  item('hongkong', 'Hong Kong', 'dishes', { veg: pr(320, 160, 360, 180), nonveg: pr(380, 190, 360, 180) }, DRY_GRAVY),
  item('sweet-sour', 'Sweet & Sour', 'dishes', { veg: pr(340, 170, 360, 180), nonveg: pr(380, 190, 380, 190) }, DRY_GRAVY),
  item('crispy', 'Crispy', 'dishes', { veg: pr(360, 180, 380, 190), nonveg: pr(380, 190, 400, 200) }, DRY_GRAVY),
  item('paneer-chilly', 'Paneer Chilly', 'dishes', { veg: pr(360, 180, 380, 190) }, { ...PANEER, ...DRY_GRAVY }),
  item('paneer-crispy', 'Paneer Crispy', 'dishes', { veg: pr(400, 200, 400, 200) }, PANEER),
  item('lollypop-fry', 'Lollypop Fry (8 pcs)', 'dishes', { nonveg: pr(340, 170, 380, 190) }),
  item('lollypop', 'Lollypop', 'dishes', { nonveg: pr(400, 200, 420, 210) }, DRY_GRAVY),
  // AC menu shows no price; 420 / 210 copies AC Lollypop. Confirmed 1 Dec 2026.
  item('lollypop-crispy', 'Lollypop Crispy', 'dishes', { nonveg: pr(400, 200, 420, 210) }),
  // Chicken Tandoori is on the Non-AC menu without a price, so it is not listed yet.

  /* ---------------- Chopsuey ---------------- */
  item('american-chopsuey', 'American Chopsuey', 'chopsuey', { veg: pr(300, 150, 300, 180), nonveg: pr(320, 160, 300, 180) }),
  item('chinese-chopsuey', 'Chinese Chopsuey', 'chopsuey', { veg: pr(300, 150, 300, 180), nonveg: pr(320, 160, 300, 180) }),
  item('schezwan-chopsuey', 'Schezwan Chopsuey', 'chopsuey', { veg: pr(320, 170, 300, 180), nonveg: pr(340, 170, 300, 180) }),

  /* ---------------- Spring Roll (one size) ---------------- */
  item('spring-roll', 'Spring Roll', 'springroll', { veg: one(200), egg: one(240, 300), nonveg: one(240, 300) }),
  item('schezwan-roll', 'Schezwan Roll', 'springroll', { veg: one(200), nonveg: one(260, 300) }),

  /* ---------------- Kepsa (Al Farook Special) ---------------- */
  item('tandoori-kepsa', 'Tandoori Kepsa', 'kepsa', { nonveg: pr(1600, 800, 1700, 850) }),
  item('lollypop-kepsa', 'Lollypop Kepsa', 'kepsa', { nonveg: pr(1600, 800, 1700, 850) }),
  item('chilly-kepsa', 'Chilly Kepsa', 'kepsa', { nonveg: pr(1600, 800, 1700, 850) }),
  item('singapore-kepsa', 'Singapore Special Kepsa', 'kepsa', { nonveg: pr(1800, 900, 1900, 950) }),
  item('schezwan-kepsa', 'Schezwan Special Kepsa', 'kepsa', { nonveg: pr(1800, 900, 1900, 950) }),

  /* ---------------- Cold drinks and water: price only ---------------- */
  ...[10, 20, 30, 40].map((rs) =>
    item(`drink-${rs}`, 'Cold Drink', 'drinks', { regular: one(rs) }, { priceTitle: true, billName: 'Cold Drink' }),
  ),
  ...[10, 20].map((rs) => item(`water-${rs}`, 'Water', 'water', { regular: one(rs) }, { priceTitle: true, billName: 'Water' })),
];

/* ---------------- helpers ---------------- */

const byId = new Map(MENU.map((m) => [m.id, m]));

export function getItem(id: string): MenuItem | undefined {
  return byId.get(id);
}

export function variantsOf(item: MenuItem): VariantKey[] {
  return VARIANT_ORDER.filter((v) => item.prices[v] != null);
}

/** True when the item has a food type to show (even just one, like Paneer). */
export function hasType(item: MenuItem): boolean {
  return variantsOf(item).some((v) => v !== 'regular');
}

export function variantLabel(item: MenuItem, v: VariantKey): string {
  return item.labels?.[v] ?? DEFAULT_VARIANT_LABELS[v];
}

/** Name with its type in front, unless the name already says it: "Chicken Lollypop", "Paneer Chilly". */
export function displayName(item: MenuItem, v: VariantKey): string {
  if (v === 'regular' || item.hideType) return item.name;
  const label = variantLabel(item, v);
  return item.name.toLowerCase().startsWith(label.toLowerCase()) ? item.name : `${label} ${item.name}`;
}

/** "Cold Drink" for "Cold Drink (₹20)": its card already shows the price as the title. */
export const plainName = (item: MenuItem): string => item.name.replace(/\s*\(₹\d+\)$/, '');

/** The sections in use, in menu order. Sections made in the app come last. */
export function categoriesOf(items: MenuItem[]): Category[] {
  const used = new Set<string>(items.map((m) => m.category));
  const known = CATEGORIES.filter((c) => used.has(c.id));
  const made = [...used].filter((id) => !CATEGORIES.some((c) => c.id === id)).sort();
  return [...known, ...made.map((id) => ({ id, label: id }))];
}

/** Finds a dish by any part of its name, or by its quick code. */
export function matchesSearch(item: MenuItem, search: string): boolean {
  const q = search.trim().toLowerCase();
  return q === '' || item.name.toLowerCase().includes(q) || (item.shortCode ?? '').toLowerCase().startsWith(q);
}

export function priceFor(item: MenuItem, v: VariantKey, list: PriceList): Price | undefined {
  return item.prices[v]?.[list];
}

/** True when any type of this item can be ordered as a half plate. */
export function hasHalf(item: MenuItem, list: PriceList): boolean {
  return variantsOf(item).some((v) => priceFor(item, v, list)?.half != null);
}

export function priceOf(item: MenuItem, v: VariantKey, size: SizeKey, list: PriceList): number {
  const price = priceFor(item, v, list);
  if (!price) return 0;
  return size === 'half' && price.half != null ? price.half : price.full;
}

/** Lowest price on the menu card: "from ₹100". */
export function startingPrice(item: MenuItem, list: PriceList): number {
  return Math.min(
    ...variantsOf(item).map((v) => {
      const price = priceFor(item, v, list)!;
      return price.half ?? price.full;
    }),
  );
}

export function billNameOf(item: MenuItem, v: VariantKey): string {
  if (item.billName) return item.billName;
  if (v === 'regular' || item.hideType) return item.name;
  // A relabelled type (Paneer) already names the dish; otherwise the short prefix: "Ch. Fried Rice".
  if (item.labels?.[v]) return displayName(item, v);
  return `${BILL_PREFIX[v]} ${item.name}`;
}
