import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  where,
} from 'firebase/firestore';
import { DEFAULT_CAFE_SETTINGS, STARTER_MENU_ITEMS } from '../data/starterMenu';
import {
  BLUEPRINT_LIMITS,
  type CafeSettings,
  type CartItem,
  type MenuItem,
  type MenuItemDraft,
  type OrderContact,
  type OrderLineItem,
  type OrderRecord,
  type OrderStatus,
  type OrderType,
} from '../types/cafe';
import { db, handleFirestoreError, OperationType } from './firebase';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `item-${Date.now()}`;
}

export function generateOrderNumber(): string {
  const suffix = `${String(Date.now()).slice(-5)}${Math.floor(Math.random() * 10)}`;
  return `MRW-${suffix}`;
}

export function buildItemsPreview(cart: CartItem[]): string {
  const preview = cart.map((item) => `${item.quantity}x ${item.name}`).join(', ');
  return preview.slice(0, BLUEPRINT_LIMITS.maxItemsPreviewLength);
}

export function buildSanitizedMenuPayload(draft: MenuItemDraft, id: string, isNew: boolean) {
  const sanitizedPrice = Math.max(
    BLUEPRINT_LIMITS.minPriceCents,
    Math.min(BLUEPRINT_LIMITS.maxPriceCents, Math.round(draft.priceCents)),
  );
  const sanitizedPrep = Math.max(
    1,
    Math.min(BLUEPRINT_LIMITS.maxPrepMinutes, Math.round(draft.prepMinutes)),
  );
  const sanitizedSort = Math.max(0, Math.min(1000, Math.round(draft.sortOrder)));
  const tags = draft.dietaryTags
    .map((t) => clampString(t, BLUEPRINT_LIMITS.maxTagLength))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.maxDietaryTags);

  const base = {
    id,
    name: clampString(draft.name, BLUEPRINT_LIMITS.maxNameLength),
    category: draft.category,
    description: clampString(draft.description, BLUEPRINT_LIMITS.maxDescriptionLength),
    tastingNotes: clampString(draft.tastingNotes || '', BLUEPRINT_LIMITS.maxTastingNotesLength),
    priceCents: sanitizedPrice,
    imageUrl: clampString(draft.imageUrl || '', BLUEPRINT_LIMITS.maxImageUrlLength),
    dietaryTags: tags,
    available: Boolean(draft.available),
    featured: Boolean(draft.featured),
    prepMinutes: sanitizedPrep,
    sortOrder: sanitizedSort,
    updatedAt: serverTimestamp(),
  };

  if (isNew) {
    return {
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export async function fetchMenuItems(): Promise<MenuItem[]> {
  const path = 'menuItems';
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MenuItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCafeSettings(): Promise<CafeSettings> {
  const path = 'cafeSettings/config';
  try {
    const snap = await getDoc(doc(db, 'cafeSettings', 'config'));
    if (!snap.exists()) {
      return DEFAULT_CAFE_SETTINGS;
    }
    return snap.data() as CafeSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedStarterMenu(): Promise<void> {
  const path = 'menuItems';
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_MENU_ITEMS) {
      const ref = doc(db, 'menuItems', item.id);
      batch.set(ref, {
        ...item,
        tastingNotes: item.tastingNotes ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const settingsRef = doc(db, 'cafeSettings', 'config');
    batch.set(settingsRef, {
      ...DEFAULT_CAFE_SETTINGS,
      menuSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMenuItem(draft: MenuItemDraft): Promise<string> {
  const isNew = !draft.id;
  const id = draft.id ? sanitizeId(draft.id) : sanitizeId(draft.name);
  const path = `menuItems/${id}`;
  try {
    const ref = doc(db, 'menuItems', id);
    if (isNew) {
      await setDoc(ref, buildSanitizedMenuPayload(draft, id, true));
    } else {
      await updateDoc(ref, buildSanitizedMenuPayload(draft, id, false));
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleMenuItemAvailability(
  item: MenuItem,
  nextAvailable: boolean,
): Promise<void> {
  const path = `menuItems/${item.id}`;
  try {
    await updateDoc(doc(db, 'menuItems', item.id), {
      available: nextAvailable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMenuItem(id: string): Promise<void> {
  const path = `menuItems/${id}`;
  try {
    await deleteDoc(doc(db, 'menuItems', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateCafeSettings(settings: CafeSettings): Promise<void> {
  const path = 'cafeSettings/config';
  try {
    const payload = {
      cafeName: clampString(settings.cafeName, BLUEPRINT_LIMITS.maxNameLength) || 'Morrow Cafe',
      tagline: clampString(settings.tagline, BLUEPRINT_LIMITS.maxTaglineLength),
      hoursLabel: clampString(settings.hoursLabel, BLUEPRINT_LIMITS.maxHoursLabelLength),
      acceptingOrders: Boolean(settings.acceptingOrders),
      estimatedWaitMinutes: Math.max(1, Math.min(120, Math.round(settings.estimatedWaitMinutes))),
      taxRatePercent: Math.max(0, Math.min(30, Number(settings.taxRatePercent.toFixed(2)))),
      announcement: clampString(settings.announcement, BLUEPRINT_LIMITS.maxAnnouncementLength),
      menuSeeded: Boolean(settings.menuSeeded),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'cafeSettings', 'config'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface PlaceOrderInput {
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderType: OrderType;
  tableNumber: string;
  notes: string;
  taxRatePercent: number;
  cart: CartItem[];
}

export async function placeCustomerOrder(input: PlaceOrderInput): Promise<OrderRecord> {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `orders/${orderId}`;
  const orderNumber = generateOrderNumber();

  const subtotalCents = input.cart.reduce(
    (sum, item) => sum + Math.round(item.unitPriceCents) * Math.round(item.quantity),
    0,
  );
  const taxCents = Math.max(0, Math.round(subtotalCents * (input.taxRatePercent / 100)));
  const totalCents = subtotalCents + taxCents;
  const itemCount = Math.min(
    BLUEPRINT_LIMITS.maxOrderItemCount,
    input.cart.reduce((sum, item) => sum + Math.round(item.quantity), 0),
  );
  const sanitizedName = clampString(input.customerName, BLUEPRINT_LIMITS.maxNameLength);
  const sanitizedTable =
    input.orderType === 'dine_in'
      ? clampString(input.tableNumber, BLUEPRINT_LIMITS.maxTableNumberLength)
      : '';
  const sanitizedNotes = clampString(input.notes, BLUEPRINT_LIMITS.maxNotesLength);
  const itemsPreview = buildItemsPreview(input.cart);

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);

    const orderDoc = {
      orderNumber,
      customerId: input.customerId,
      customerName: sanitizedName,
      orderType: input.orderType,
      tableNumber: sanitizedTable,
      status: 'pending' as OrderStatus,
      itemCount,
      itemsPreview,
      subtotalCents,
      taxCents,
      totalCents,
      notes: sanitizedNotes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(orderRef, orderDoc);

    input.cart.forEach((item, index) => {
      const qty = Math.max(1, Math.min(BLUEPRINT_LIMITS.maxQuantity, Math.round(item.quantity)));
      const unitPrice = Math.max(
        BLUEPRINT_LIMITS.minPriceCents,
        Math.min(BLUEPRINT_LIMITS.maxPriceCents, Math.round(item.unitPriceCents)),
      );
      const itemRef = doc(db, 'orders', orderId, 'items', `line-${index + 1}`);
      batch.set(itemRef, {
        menuItemId: sanitizeId(item.menuItemId),
        name: clampString(item.name, BLUEPRINT_LIMITS.maxNameLength),
        category: clampString(item.category, 30),
        unitPriceCents: unitPrice,
        quantity: qty,
        lineTotalCents: unitPrice * qty,
        size: item.size,
        milk: clampString(item.milk, BLUEPRINT_LIMITS.maxMilkLength),
        temperature: item.temperature,
        itemNotes: clampString(item.itemNotes, BLUEPRINT_LIMITS.maxItemNotesLength),
      });
    });

    const contactRef = doc(db, 'orders', orderId, 'contact', 'info');
    batch.set(contactRef, {
      customerId: input.customerId,
      email: clampString(input.customerEmail, BLUEPRINT_LIMITS.maxEmailLength),
      phone: clampString(input.customerPhone, BLUEPRINT_LIMITS.maxPhoneLength),
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      id: orderId,
      orderNumber,
      customerId: input.customerId,
      customerName: sanitizedName,
      orderType: input.orderType,
      tableNumber: sanitizedTable,
      status: 'pending',
      itemCount,
      itemsPreview,
      subtotalCents,
      taxCents,
      totalCents,
      notes: sanitizedNotes,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  notes?: string,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const updates: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (notes !== undefined) {
      updates.notes = clampString(notes, BLUEPRINT_LIMITS.maxNotesLength);
    }
    await updateDoc(doc(db, 'orders', orderId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelCustomerOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOrderDetails(orderId: string): Promise<{
  items: OrderLineItem[];
  contact: OrderContact | null;
}> {
  const itemsPath = `orders/${orderId}/items`;
  try {
    const itemsSnap = await getDocs(query(collection(db, itemsPath), limit(50)));
    const items: OrderLineItem[] = itemsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<OrderLineItem, 'id'>),
    }));

    let contact: OrderContact | null = null;
    try {
      const contactSnap = await getDoc(doc(db, 'orders', orderId, 'contact', 'info'));
      if (contactSnap.exists()) {
        contact = contactSnap.data() as OrderContact;
      }
    } catch {
      contact = null;
    }

    return { items, contact };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, itemsPath);
  }
}

export async function fetchCustomerOrders(customerId: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('customerId', '==', customerId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
