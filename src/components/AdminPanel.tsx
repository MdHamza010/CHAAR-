import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Coffee,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatOrderDate, formatOrderTime } from '../data/starterMenu';
import {
  fetchOrderDetails,
  removeMenuItem,
  saveMenuItem,
  seedStarterMenu,
  toggleMenuItemAvailability,
  updateCafeSettings,
  updateOrderStatus,
} from '../lib/cafeService';
import { db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  ORDER_STATUS_META,
  type CafeSettings,
  type MenuItem,
  type MenuItemDraft,
  type OrderContact,
  type OrderLineItem,
  type OrderRecord,
  type OrderStatus,
} from '../types/cafe';
import { MenuItemFormModal } from './MenuItemFormModal';

interface AdminPanelProps {
  menuItems: MenuItem[];
  hasLiveMenu: boolean;
  settings: CafeSettings;
  onMenuChanged: () => Promise<void>;
  onSettingsChanged: (next: CafeSettings) => void;
  onBackToStorefront: () => void;
}

type AdminSection = 'orders' | 'menu' | 'settings';
type OrderFilter = 'active' | 'pending' | 'preparing' | 'ready' | 'completed' | 'all';

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function AdminPanel({
  menuItems,
  hasLiveMenu,
  settings,
  onMenuChanged,
  onSettingsChanged,
  onBackToStorefront,
}: AdminPanelProps) {
  const { user, authReady, isAdmin, signingIn, authError, signInWithGoogle, logOut } = useAuth();
  const [section, setSection] = useState<AdminSection>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [detailsCache, setDetailsCache] = useState<
    Record<string, { items: OrderLineItem[]; contact: OrderContact | null }>
  >({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Menu management state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [showItemModal, setShowItemModal] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Settings form state
  const [draftSettings, setDraftSettings] = useState<CafeSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const showTransientNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setOrdersLoading(false);
      setOrders([]);
      knownOrderIdsRef.current = null;
      return;
    }

    setOrdersLoading(true);
    const path = 'orders';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const nextOrders = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<OrderRecord, 'id'>),
        }));

        if (knownOrderIdsRef.current !== null) {
          const hasNewPending = nextOrders.some(
            (ord) => ord.status === 'pending' && !knownOrderIdsRef.current!.has(ord.id),
          );
          if (hasNewPending && soundEnabledRef.current) {
            playOrderChime();
            showTransientNotice('New order received on the bar.');
          }
        }
        knownOrderIdsRef.current = new Set(nextOrders.map((o) => o.id));
        setOrders(nextOrders);
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, user, isAdmin]);

  const stats = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let completedRevenueCents = 0;
    for (const ord of orders) {
      if (ord.status === 'pending') pending += 1;
      if (ord.status === 'preparing') preparing += 1;
      if (ord.status === 'ready') ready += 1;
      if (ord.status !== 'cancelled') completedRevenueCents += ord.totalCents;
    }
    return {
      activeCount: pending + preparing + ready,
      pending,
      ready,
      completedRevenueCents,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesFilter =
        orderFilter === 'all'
          ? true
          : orderFilter === 'active'
          ? ord.status === 'pending' || ord.status === 'preparing' || ord.status === 'ready'
          : ord.status === orderFilter;
      if (!matchesFilter) return false;
      if (!q) return true;
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.itemsPreview.toLowerCase().includes(q) ||
        ord.tableNumber.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, searchQuery]);

  const handleExpandOrder = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!detailsCache[orderId]) {
      const details = await fetchOrderDetails(orderId);
      setDetailsCache((prev) => ({ ...prev, [orderId]: details }));
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      showTransientNotice(`Order moved to ${ORDER_STATUS_META[nextStatus].label}.`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSeedMenu = async () => {
    setSeeding(true);
    try {
      await seedStarterMenu();
      await onMenuChanged();
      onSettingsChanged({ ...settings, menuSeeded: true });
      showTransientNotice('Published 10 starter items to the live menu.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveMenuItem = async (draft: MenuItemDraft) => {
    await saveMenuItem(draft);
    await onMenuChanged();
    showTransientNotice(draft.id ? 'Menu item updated.' : 'Menu item added.');
  };

  const handleToggleAvailable = async (item: MenuItem) => {
    if (!hasLiveMenu) {
      showTransientNotice('Publish the starter menu first to edit items live.');
      return;
    }
    await toggleMenuItemAvailability(item, !item.available);
    await onMenuChanged();
    showTransientNotice(`${item.name} marked ${!item.available ? 'available' : 'sold out'}.`);
  };

  const handleDeleteMenuItem = async (id: string) => {
    await removeMenuItem(id);
    setConfirmDeleteId(null);
    await onMenuChanged();
    showTransientNotice('Menu item removed.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateCafeSettings(draftSettings);
      onSettingsChanged(draftSettings);
      showTransientNotice('Cafe settings saved.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <p className="text-sm text-[#5F5D57]">Loading console...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[75vh] bg-[#F4F4F2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E2DC] rounded-lg p-8">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 text-xs text-[#5F5D57] hover:text-[#141312] mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to customer menu
          </button>
          <h1 className="font-display text-2xl font-medium text-[#141312] mb-2">
            Admin Console
          </h1>
          <p className="text-sm text-[#5F5D57] leading-relaxed mb-6">
            Sign in with the cafe administrator Google account to receive live orders, update prep
            status, and manage the menu.
          </p>
          {authError && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] rounded-md px-3 py-2 mb-4">
              {authError}
            </p>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors disabled:opacity-50"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-[75vh] bg-[#F4F4F2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E2DC] rounded-lg p-8">
          <h1 className="font-display text-2xl font-medium text-[#141312] mb-2">
            Administrator access required
          </h1>
          <p className="text-sm text-[#5F5D57] leading-relaxed mb-4">
            You are signed in as <span className="font-medium text-[#141312]">{user.email}</span>.
            Only authorized cafe staff ({PRIMARY_ADMIN_EMAIL}) can view all incoming orders and edit
            the menu.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225]"
            >
              Return to Customer Menu
            </button>
            <button
              type="button"
              onClick={() => void logOut()}
              className="w-full py-2.5 text-sm font-medium text-[#141312] border border-[#E4E2DC] rounded-md hover:bg-[#F8F8F6]"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-65px)] bg-[#F4F4F2] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#E4E2DC] flex flex-col shrink-0">
        <div className="p-5 border-b border-[#E4E2DC]">
          <p className="text-xs text-[#5F5D57]">Operations</p>
          <p className="font-display text-lg font-medium text-[#141312] mt-0.5 truncate">
            {settings.cafeName}
          </p>
          <p className="text-xs text-[#5F5D57] mt-1 truncate">{user.email}</p>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {(
            [
              { id: 'orders', label: 'Live Orders', icon: ClipboardList, count: stats.activeCount },
              { id: 'menu', label: 'Menu Manager', icon: Coffee, count: menuItems.length },
              { id: 'settings', label: 'Store Settings', icon: Settings },
            ] as const
          ).map((navItem) => {
            const Icon = navItem.icon;
            const active = section === navItem.id;
            return (
              <button
                key={navItem.id}
                type="button"
                onClick={() => setSection(navItem.id)}
                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#EEF3F0] text-[#1B4332]'
                    : 'text-[#5F5D57] hover:bg-[#F4F4F2] hover:text-[#141312]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {navItem.label}
                </span>
                {'count' in navItem && (
                  <span className="font-mono text-xs tabular-nums opacity-80">{navItem.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex mt-auto p-4 border-t border-[#E4E2DC] flex-col gap-2">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#141312] border border-[#E4E2DC] rounded-md hover:bg-[#F8F8F6]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            View Storefront
          </button>
          <button
            type="button"
            onClick={() => void logOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#5F5D57] hover:text-[#141312]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-6 lg:p-8">
        {notice && (
          <div className="mb-5 px-4 py-2.5 bg-[#EEF3F0] border border-[#CBE0D3] text-[#1B4332] text-sm rounded-md">
            {notice}
          </div>
        )}

        {!hasLiveMenu && (
          <div className="mb-6 p-5 bg-white border border-[#E4E2DC] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#141312]">
                Starter menu not yet published to database
              </h2>
              <p className="text-xs text-[#5F5D57] mt-1">
                Publish the 10 curated cafe items to Firestore so you can edit prices, mark items
                sold out, and add new specials.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedMenu()}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {seeding ? 'Publishing...' : 'Publish Starter Menu'}
            </button>
          </div>
        )}

        {/* LIVE ORDERS SECTION */}
        {section === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#5F5D57]">Admin / Live Orders</p>
                <h1 className="font-display text-2xl md:text-3xl font-medium text-[#141312] mt-0.5">
                  Order Queue
                </h1>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-[#E4E2DC] rounded-md text-[#141312] hover:bg-[#F8F8F6] whitespace-nowrap shrink-0"
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#1B4332]" />
                      Alert Sound On
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-[#5F5D57]" />
                      Alert Sound Muted
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void updateCafeSettings({
                      ...settings,
                      acceptingOrders: !settings.acceptingOrders,
                    }).then(() => {
                      onSettingsChanged({ ...settings, acceptingOrders: !settings.acceptingOrders });
                      showTransientNotice(
                        !settings.acceptingOrders
                          ? 'Cafe is now accepting new orders.'
                          : 'New customer orders paused.',
                      );
                    });
                  }}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                    settings.acceptingOrders
                      ? 'bg-[#1B4332] text-white border-[#1B4332] hover:bg-[#143225]'
                      : 'bg-[#FEF2F2] text-[#991B1B] border-[#FCA5A5] hover:bg-[#FEE2E2]'
                  }`}
                >
                  {settings.acceptingOrders ? 'Accepting Orders' : 'Orders Paused'}
                </button>
              </div>
            </div>

            {/* Flat hairline KPI strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E2DC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E4E2DC]">
              <div className="p-5">
                <p className="text-xs text-[#5F5D57]">Active Tickets</p>
                <p className="font-mono text-2xl font-semibold text-[#141312] tabular-nums mt-1">
                  {stats.activeCount}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#5F5D57]">Pending Confirmation</p>
                <p className="font-mono text-2xl font-semibold text-[#92400E] tabular-nums mt-1">
                  {stats.pending}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#5F5D57]">Ready for Pickup</p>
                <p className="font-mono text-2xl font-semibold text-[#1B4332] tabular-nums mt-1">
                  {stats.ready}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#5F5D57]">Gross Order Value</p>
                <p className="font-mono text-2xl font-semibold text-[#141312] tabular-nums mt-1">
                  {formatCurrency(stats.completedRevenueCents)}
                </p>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#EAE9E4] rounded-md overflow-x-auto">
                {(
                  [
                    { key: 'active', label: 'Active' },
                    { key: 'pending', label: 'Pending' },
                    { key: 'preparing', label: 'Preparing' },
                    { key: 'ready', label: 'Ready' },
                    { key: 'completed', label: 'Completed' },
                    { key: 'all', label: 'All' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setOrderFilter(tab.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      orderFilter === tab.key
                        ? 'bg-white text-[#141312] shadow-sm'
                        : 'text-[#5F5D57] hover:text-[#141312]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-64">
                <Search className="w-4 h-4 text-[#8E8B84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search order #, name, table..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            {/* Order List */}
            {ordersLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-white border border-[#E4E2DC] rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#E4E2DC] rounded-lg p-12 text-center">
                <p className="font-display text-xl text-[#141312] mb-1.5">
                  No orders in this view
                </p>
                <p className="text-sm text-[#5F5D57]">
                  Incoming customer orders will appear here immediately without refreshing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const isExpanded = expandedOrderId === order.id;
                  const cached = detailsCache[order.id];
                  const isBusy = updatingOrderId === order.id;

                  return (
                    <article
                      key={order.id}
                      className="bg-white border border-[#E4E2DC] rounded-lg overflow-hidden"
                    >
                      <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F5D57] mb-1">
                            <span className="font-mono font-semibold text-[#141312] tabular-nums">
                              {order.orderNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#141312]">{order.customerName}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {order.orderType === 'dine_in'
                                ? `Dine-In (${order.tableNumber})`
                                : 'Takeaway'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatOrderDate(order.createdAt)} {formatOrderTime(order.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm text-[#141312] truncate">{order.itemsPreview}</p>
                          {order.notes && (
                            <p className="text-xs text-[#92400E] mt-1">Note: {order.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <span
                            className={`px-2.5 py-1 text-xs font-medium rounded-sm border ${meta.bgClass} ${meta.borderClass} ${meta.colorClass} whitespace-nowrap`}
                          >
                            {meta.label}
                          </span>
                          <span className="font-mono text-sm font-semibold text-[#141312] tabular-nums w-20 text-right">
                            {formatCurrency(order.totalCents)}
                          </span>

                          {order.status === 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(order.id, 'preparing')}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] disabled:opacity-50 whitespace-nowrap"
                            >
                              Start Prep
                            </button>
                          )}
                          {order.status === 'preparing' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(order.id, 'ready')}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] disabled:opacity-50 whitespace-nowrap"
                            >
                              Mark Ready
                            </button>
                          )}
                          {order.status === 'ready' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(order.id, 'completed')}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-[#141312] rounded-md hover:bg-[#2F2D2A] disabled:opacity-50 whitespace-nowrap"
                            >
                              Complete
                            </button>
                          )}
                          {(order.status === 'pending' || order.status === 'preparing') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(order.id, 'cancelled')}
                              className="px-3 py-1.5 text-xs font-medium text-[#991B1B] border border-[#FCA5A5] rounded-md hover:bg-[#FEF2F2] disabled:opacity-50 whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleExpandOrder(order.id)}
                            aria-label={isExpanded ? 'Collapse order details' : 'Expand order details'}
                            className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E4E2DC] text-[#5F5D57] hover:text-[#141312] hover:bg-[#F8F8F6]"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-5 py-4 bg-[#FAF9F7] border-t border-[#E4E2DC] grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                          <div className="md:col-span-2 space-y-2">
                            <p className="font-medium text-[#141312] mb-2">Line items</p>
                            {!cached ? (
                              <p className="text-[#5F5D57]">Loading ticket details...</p>
                            ) : (
                              cached.items.map((line) => (
                                <div
                                  key={line.id}
                                  className="flex items-start justify-between gap-4 py-1.5 border-b border-[#EAE9E4] last:border-b-0"
                                >
                                  <div>
                                    <p className="text-[#141312] font-medium">
                                      {line.quantity}× {line.name}
                                    </p>
                                    <p className="text-[#5F5D57] mt-0.5">
                                      {[
                                        line.size !== 'Single' ? line.size : null,
                                        line.temperature !== 'Standard' ? line.temperature : null,
                                        line.milk !== 'None' && line.milk !== 'No Milk'
                                          ? line.milk
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ') || 'Standard'}
                                    </p>
                                    {line.itemNotes && (
                                      <p className="text-[#1B4332] mt-0.5">“{line.itemNotes}”</p>
                                    )}
                                  </div>
                                  <span className="font-mono tabular-nums text-[#141312] shrink-0">
                                    {formatCurrency(line.lineTotalCents)}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="space-y-3">
                            <div>
                              <p className="font-medium text-[#141312] mb-1">Contact details</p>
                              {cached?.contact ? (
                                <div className="text-[#5F5D57] space-y-0.5">
                                  <p>{cached.contact.email || 'No email'}</p>
                                  <p>{cached.contact.phone || 'No phone provided'}</p>
                                </div>
                              ) : (
                                <p className="text-[#5F5D57]">Loading...</p>
                              )}
                            </div>

                            <div className="pt-2 border-t border-[#EAE9E4] space-y-1 font-mono tabular-nums">
                              <div className="flex justify-between text-[#5F5D57]">
                                <span className="font-sans">Subtotal</span>
                                <span>{formatCurrency(order.subtotalCents)}</span>
                              </div>
                              <div className="flex justify-between text-[#5F5D57]">
                                <span className="font-sans">Tax</span>
                                <span>{formatCurrency(order.taxCents)}</span>
                              </div>
                              <div className="flex justify-between text-[#141312] font-semibold">
                                <span className="font-sans">Total</span>
                                <span>{formatCurrency(order.totalCents)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MENU MANAGER SECTION */}
        {section === 'menu' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#5F5D57]">Admin / Menu Manager</p>
                <h1 className="font-display text-2xl md:text-3xl font-medium text-[#141312] mt-0.5">
                  Cafe Menu
                </h1>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowItemModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add Menu Item
              </button>
            </div>

            <div className="bg-white border border-[#E4E2DC] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E2DC] text-xs font-medium text-[#5F5D57]">
                    <th className="py-3 px-5">Item</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-right">Prep</th>
                    <th className="py-3 px-4">Availability</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F0EC] text-sm">
                  {menuItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAF9F7]">
                      <td className="py-3 px-5">
                        <p className="font-medium text-[#141312]">{item.name}</p>
                        {item.dietaryTags.length > 0 && (
                          <p className="text-xs text-[#5F5D57]">{item.dietaryTags.join(' · ')}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5F5D57] whitespace-nowrap">
                        {CATEGORY_LABELS[item.category]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#141312] whitespace-nowrap">
                        {formatCurrency(item.priceCents)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#5F5D57] whitespace-nowrap">
                        {item.prepMinutes}m
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => void handleToggleAvailable(item)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-sm border whitespace-nowrap ${
                            item.available
                              ? 'bg-[#EEF3F0] border-[#CBE0D3] text-[#1B4332]'
                              : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                          }`}
                        >
                          {item.available ? 'In Stock' : 'Sold Out'}
                        </button>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {hasLiveMenu ? (
                          confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleDeleteMenuItem(item.id)}
                                className="text-xs font-medium text-[#991B1B] hover:underline"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-[#5F5D57] hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setShowItemModal(true);
                                }}
                                aria-label={`Edit ${item.name}`}
                                className="p-1.5 text-[#5F5D57] hover:text-[#141312] rounded-md hover:bg-[#F1F0EC]"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="p-1.5 text-[#5F5D57] hover:text-[#991B1B] rounded-md hover:bg-[#FEF2F2]"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="text-xs text-[#8E8B84]">Preview</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STORE SETTINGS SECTION */}
        {section === 'settings' && (
          <div className="max-w-2xl space-y-6">
            <div>
              <p className="text-xs text-[#5F5D57]">Admin / Store Settings</p>
              <h1 className="font-display text-2xl md:text-3xl font-medium text-[#141312] mt-0.5">
                Storefront Configuration
              </h1>
            </div>

            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-[#E4E2DC] rounded-lg p-6 space-y-5"
            >
              <div>
                <label htmlFor="set-name" className="block text-xs font-medium text-[#141312] mb-1">
                  Cafe name
                </label>
                <input
                  id="set-name"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.maxNameLength}
                  value={draftSettings.cafeName}
                  onChange={(e) => setDraftSettings({ ...draftSettings, cafeName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div>
                <label htmlFor="set-tagline" className="block text-xs font-medium text-[#141312] mb-1">
                  Hero description
                </label>
                <textarea
                  id="set-tagline"
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.maxTaglineLength}
                  value={draftSettings.tagline}
                  onChange={(e) => setDraftSettings({ ...draftSettings, tagline: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="set-hours" className="block text-xs font-medium text-[#141312] mb-1">
                    Opening hours
                  </label>
                  <input
                    id="set-hours"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.maxHoursLabelLength}
                    value={draftSettings.hoursLabel}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, hoursLabel: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
                <div>
                  <label htmlFor="set-wait" className="block text-xs font-medium text-[#141312] mb-1">
                    Est. wait (min)
                  </label>
                  <input
                    id="set-wait"
                    type="number"
                    min="1"
                    max="120"
                    value={draftSettings.estimatedWaitMinutes}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        estimatedWaitMinutes: Number.parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-tax" className="block text-xs font-medium text-[#141312] mb-1">
                    Sales tax (%)
                  </label>
                  <input
                    id="set-tax"
                    type="number"
                    step="0.25"
                    min="0"
                    max="30"
                    value={draftSettings.taxRatePercent}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        taxRatePercent: Number.parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-[#141312] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.acceptingOrders}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, acceptingOrders: e.target.checked })
                      }
                      className="accent-[#1B4332] w-4 h-4"
                    />
                    Accepting online orders
                  </label>
                </div>
              </div>

              <div>
                <label
                  htmlFor="set-announcement"
                  className="block text-xs font-medium text-[#141312] mb-1"
                >
                  Daily cafe notice
                </label>
                <input
                  id="set-announcement"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.maxAnnouncementLength}
                  value={draftSettings.announcement}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, announcement: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {showItemModal && (
        <MenuItemFormModal
          existingItem={editingItem}
          nextSortOrder={menuItems.length + 1}
          onClose={() => {
            setShowItemModal(false);
            setEditingItem(null);
          }}
          onSave={handleSaveMenuItem}
        />
      )}
    </div>
  );
}
