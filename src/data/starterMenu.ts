import type { CafeSettings, MenuCategory, MenuItem } from '../types/cafe';

export const HERO_IMAGE_URL = '/src/assets/images/hero_cafe_bar_1798308143964.jpg';

export const DEFAULT_CAFE_SETTINGS: CafeSettings = {
  cafeName: 'Morrow Cafe',
  tagline: 'Seasonal single-origin coffee, ceremonial tea, and morning bakery prepared to order.',
  hoursLabel: 'Daily, 7:00 AM – 5:00 PM',
  acceptingOrders: true,
  estimatedWaitMinutes: 8,
  taxRatePercent: 8,
  announcement: 'Fresh morning bakes out of the oven at 7:30 AM. Order ahead for counter pickup.',
  menuSeeded: false,
};

export const STARTER_MENU_ITEMS: Omit<MenuItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'house-flat-white',
    name: 'House Flat White',
    category: 'espresso',
    description:
      'Double ristretto of our seasonal washed blend folded into velvety micro-foam at 60°C.',
    tastingNotes: 'Toasted hazelnut, dark cocoa, sweet cream',
    priceCents: 525,
    imageUrl: '/src/assets/images/menu_flat_white_1798308146283.jpg',
    dietaryTags: ['Vegetarian'],
    available: true,
    featured: true,
    prepMinutes: 3,
    sortOrder: 1,
  },
  {
    id: 'ceremonial-iced-matcha',
    name: 'Iced Ceremonial Matcha',
    category: 'tea',
    description:
      'First-harvest Uji matcha whisked to order over ice with silky barista oat milk.',
    tastingNotes: 'Sweet umami, green pistachio, clean finish',
    priceCents: 650,
    imageUrl: '/src/assets/images/menu_iced_matcha_1798308145556.jpg',
    dietaryTags: ['Vegan', 'Dairy-Free'],
    available: true,
    featured: true,
    prepMinutes: 4,
    sortOrder: 2,
  },
  {
    id: 'slow-steep-cold-brew',
    name: 'Slow-Steep Cold Brew',
    category: 'cold',
    description:
      'Eighteen-hour immersion brew served over a hand-cut clear ice block for clarity and body.',
    tastingNotes: 'Milk chocolate, dried cherry, molasses',
    priceCents: 550,
    imageUrl: '/src/assets/images/menu_cold_brew_1798308146799.jpg',
    dietaryTags: ['Vegan', 'Gluten-Free'],
    available: true,
    featured: true,
    prepMinutes: 2,
    sortOrder: 3,
  },
  {
    id: 'almond-croissant',
    name: 'Twice-Baked Almond Croissant',
    category: 'bakery',
    description:
      'Cultured butter pastry filled with orange-blossom frangipane and crowned with toasted almonds.',
    tastingNotes: 'Brown butter, roasted almond, citrus zest',
    priceCents: 575,
    imageUrl: '/src/assets/images/menu_almond_croissant_1798308147649.jpg',
    dietaryTags: ['Vegetarian', 'Contains Nuts'],
    available: true,
    featured: true,
    prepMinutes: 2,
    sortOrder: 4,
  },
  {
    id: 'sourdough-avocado-tartine',
    name: 'Avocado & Poached Egg Tartine',
    category: 'kitchen',
    description:
      'Country levain toast layered with fanned ripe avocado, soft poached egg, toasted sesame, and sea salt.',
    tastingNotes: 'Bright, savory, crisp sourdough crust',
    priceCents: 1350,
    imageUrl: '/src/assets/images/menu_avocado_tartine_1798308146418.jpg',
    dietaryTags: ['Vegetarian'],
    available: true,
    featured: true,
    prepMinutes: 10,
    sortOrder: 5,
  },
  {
    id: 'ethiopia-pour-over',
    name: 'Single-Origin V60 Pour-Over',
    category: 'brew',
    description:
      'Hand-poured washed Ethiopian lot brewed to order in a ceramic dripper for delicate aromatics.',
    tastingNotes: 'Jasmine blossom, bergamot, white peach',
    priceCents: 600,
    imageUrl: '',
    dietaryTags: ['Vegan', 'Gluten-Free'],
    available: true,
    featured: false,
    prepMinutes: 6,
    sortOrder: 6,
  },
  {
    id: 'gibraltar-cortado',
    name: 'Classic Cortado',
    category: 'espresso',
    description:
      'Equal parts bright double espresso and textured warm milk served in a 4.5oz fluted glass.',
    tastingNotes: 'Caramelized sugar, sweet milk, mild citrus',
    priceCents: 475,
    imageUrl: '',
    dietaryTags: ['Vegetarian'],
    available: true,
    featured: false,
    prepMinutes: 3,
    sortOrder: 7,
  },
  {
    id: 'espresso-tonic',
    name: 'Yuzu Espresso Tonic',
    category: 'cold',
    description:
      'Crisp botanical tonic layered with chilled espresso and a fresh twist of aromatic yuzu peel.',
    tastingNotes: 'Sparkling citrus, bittersweet cocoa, floral',
    priceCents: 625,
    imageUrl: '',
    dietaryTags: ['Vegan', 'Dairy-Free'],
    available: true,
    featured: false,
    prepMinutes: 3,
    sortOrder: 8,
  },
  {
    id: 'cardamom-knot',
    name: 'Nordic Cardamom Knot',
    category: 'bakery',
    description:
      'Braided brioche dough twisted with freshly cracked green cardamom pods and pearl sugar.',
    tastingNotes: 'Warm spice, cultured butter, toasted wheat',
    priceCents: 500,
    imageUrl: '',
    dietaryTags: ['Vegetarian'],
    available: true,
    featured: false,
    prepMinutes: 2,
    sortOrder: 9,
  },
  {
    id: 'hojicha-latte',
    name: 'Roasted Hojicha Oat Latte',
    category: 'tea',
    description:
      'Slow-roasted Kyoto green tea whisked smoothly into steamed oat milk with low natural caffeine.',
    tastingNotes: 'Toasted chestnut, warm cocoa, smoky sweet',
    priceCents: 600,
    imageUrl: '',
    dietaryTags: ['Vegan', 'Dairy-Free'],
    available: true,
    featured: false,
    prepMinutes: 4,
    sortOrder: 10,
  },
];

export const CATEGORY_EDITORIAL_TINT: Record<MenuCategory, string> = {
  espresso: 'bg-[#ECEAE3] text-[#141312]',
  brew: 'bg-[#EAEFE9] text-[#1B4332]',
  cold: 'bg-[#E9ECEF] text-[#1F2937]',
  tea: 'bg-[#E6EFEA] text-[#1B4332]',
  bakery: 'bg-[#EFECE4] text-[#433422]',
  kitchen: 'bg-[#E9ECE7] text-[#243B2E]',
};

export function formatCurrency(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatOrderTime(timestamp?: { toDate?: () => Date } | null): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return 'Just now';
  }
  const date = timestamp.toDate();
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatOrderDate(timestamp?: { toDate?: () => Date } | null): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return 'Today';
  }
  const date = timestamp.toDate();
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function isDrinkCategory(category: MenuCategory): boolean {
  return category === 'espresso' || category === 'brew' || category === 'cold' || category === 'tea';
}
