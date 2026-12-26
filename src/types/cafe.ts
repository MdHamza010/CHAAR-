import type { Timestamp } from 'firebase/firestore';

export type MenuCategory = 'espresso' | 'brew' | 'cold' | 'tea' | 'bakery' | 'kitchen';

export type OrderType = 'dine_in' | 'takeaway';

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export type DrinkSize = 'Regular' | 'Large' | 'Single';

export type DrinkTemp = 'Hot' | 'Iced' | 'Standard';

export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  orderNumberPattern: /^MRW-[0-9]{4,8}$/,
  maxIdLength: 128,
  maxNameLength: 80,
  maxDescriptionLength: 280,
  maxTastingNotesLength: 100,
  maxImageUrlLength: 500,
  maxDietaryTags: 4,
  maxTagLength: 40,
  maxPriceCents: 50000,
  minPriceCents: 50,
  maxPrepMinutes: 60,
  maxNotesLength: 300,
  maxItemNotesLength: 160,
  maxTableNumberLength: 16,
  maxItemsPreviewLength: 300,
  maxPhoneLength: 30,
  maxEmailLength: 120,
  maxMilkLength: 40,
  maxQuantity: 25,
  maxOrderItemCount: 50,
  maxAnnouncementLength: 200,
  maxHoursLabelLength: 100,
  maxTaglineLength: 160,
} as const;

export const CATEGORY_LABELS: Record<MenuCategory, string> = {
  espresso: 'Espresso Bar',
  brew: 'Filter Brew',
  cold: 'Cold Bar',
  tea: 'Tea & Matcha',
  bakery: 'Bakery',
  kitchen: 'Kitchen',
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; borderClass: string; bgClass: string }
> = {
  pending: {
    label: 'Pending',
    colorClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    bgClass: 'bg-[#FFFBEB]',
  },
  preparing: {
    label: 'Preparing',
    colorClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    bgClass: 'bg-[#EFF6FF]',
  },
  ready: {
    label: 'Ready for Pickup',
    colorClass: 'text-[#1B4332]',
    borderClass: 'border-[#86EFAC]',
    bgClass: 'bg-[#EEF3F0]',
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-[#4B5563]',
    borderClass: 'border-[#D1D5DB]',
    bgClass: 'bg-[#F3F4F6]',
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    bgClass: 'bg-[#FEF2F2]',
  },
};

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  tastingNotes?: string;
  priceCents: number;
  imageUrl: string;
  dietaryTags: string[];
  available: boolean;
  featured: boolean;
  prepMinutes: number;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MenuItemDraft {
  id?: string;
  name: string;
  category: MenuCategory;
  description: string;
  tastingNotes: string;
  priceCents: number;
  imageUrl: string;
  dietaryTags: string[];
  available: boolean;
  featured: boolean;
  prepMinutes: number;
  sortOrder: number;
}

export interface CafeSettings {
  cafeName: string;
  tagline: string;
  hoursLabel: string;
  acceptingOrders: boolean;
  estimatedWaitMinutes: number;
  taxRatePercent: number;
  announcement: string;
  menuSeeded: boolean;
  updatedAt?: Timestamp;
}

export interface CartItem {
  cartKey: string;
  menuItemId: string;
  name: string;
  category: MenuCategory;
  unitPriceCents: number;
  quantity: number;
  size: DrinkSize;
  milk: string;
  temperature: DrinkTemp;
  itemNotes: string;
  imageUrl: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  orderType: OrderType;
  tableNumber: string;
  status: OrderStatus;
  itemCount: number;
  itemsPreview: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderLineItem {
  id: string;
  menuItemId: string;
  name: string;
  category: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  size: DrinkSize;
  milk: string;
  temperature: DrinkTemp;
  itemNotes: string;
}

export interface OrderContact {
  customerId: string;
  email: string;
  phone: string;
  createdAt?: Timestamp;
}
