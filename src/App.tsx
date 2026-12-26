import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ItemDetailModal } from './components/ItemDetailModal';
import { MenuCard } from './components/MenuCard';
import { MyOrdersView } from './components/MyOrdersView';
import { AuthProvider } from './contexts/AuthContext';
import {
  DEFAULT_CAFE_SETTINGS,
  HERO_IMAGE_URL,
  STARTER_MENU_ITEMS,
  isDrinkCategory,
} from './data/starterMenu';
import { fetchCafeSettings, fetchMenuItems } from './lib/cafeService';
import {
  CATEGORY_LABELS,
  type CafeSettings,
  type CartItem,
  type MenuCategory,
  type MenuItem,
} from './types/cafe';

type ViewMode = 'menu' | 'orders' | 'admin';

const CART_STORAGE_KEY = 'morrow_cafe_cart_v1';

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function CafeApp() {
  const [view, setView] = useState<ViewMode>('menu');
  const [menuItems, setMenuItems] = useState<MenuItem[]>(STARTER_MENU_ITEMS);
  const [hasLiveMenu, setHasLiveMenu] = useState(false);
  const [settings, setSettings] = useState<CafeSettings>(DEFAULT_CAFE_SETTINGS);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'all' | MenuCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  const loadStorefront = async () => {
    setLoadingMenu(true);
    try {
      const [remoteMenu, remoteSettings] = await Promise.all([
        fetchMenuItems(),
        fetchCafeSettings(),
      ]);
      if (remoteMenu.length > 0) {
        setMenuItems(remoteMenu);
        setHasLiveMenu(true);
      } else {
        setMenuItems(STARTER_MENU_ITEMS);
        setHasLiveMenu(false);
      }
      setSettings(remoteSettings);
    } catch {
      // Keep starter menu visible if network is offline
    } finally {
      setLoadingMenu(false);
    }
  };

  useEffect(() => {
    void loadStorefront();
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  };

  const addToCart = (entry: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === entry.cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === entry.cartKey
            ? { ...i, quantity: Math.min(25, i.quantity + entry.quantity) }
            : i,
        );
      }
      return [...prev, entry];
    });
    showToast(`Added ${entry.name} to bag`);
  };

  const handleQuickAdd = (item: MenuItem) => {
    const isDrink = isDrinkCategory(item.category);
    const size = isDrink ? 'Regular' : 'Single';
    const milk =
      item.category === 'brew' || item.category === 'cold'
        ? 'No Milk'
        : isDrink
        ? 'Whole Milk'
        : 'None';
    const temperature = item.category === 'cold' ? 'Iced' : isDrink ? 'Hot' : 'Standard';
    addToCart({
      cartKey: `${item.id}__${size}__${milk}__${temperature}__`,
      menuItemId: item.id,
      name: item.name,
      category: item.category,
      unitPriceCents: item.priceCents,
      quantity: 1,
      size,
      milk,
      temperature,
      itemNotes: '',
      imageUrl: item.imageUrl,
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tastingNotes || '').toLowerCase().includes(q) ||
        CATEGORY_LABELS[item.category].toLowerCase().includes(q)
      );
    });
  }, [menuItems, activeCategory, searchQuery]);

  const scrollToSection = (sectionId: string) => {
    if (view !== 'menu') {
      setView('menu');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#141312]">
      {/* Top Bar Contract: Zone 1 Brand — Zone 2 4 Nav Links — Zone 3 1 Primary Action */}
      <header className="sticky top-0 z-40 h-16 bg-[#F8F8F6]/95 backdrop-blur-sm border-b border-[#E4E2DC]">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setView('menu');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-medium tracking-tight text-[#141312] whitespace-nowrap shrink-0"
          >
            Morrow
          </button>

          <nav className="hidden sm:flex items-center gap-7 text-sm font-medium text-[#5F5D57]">
            <button
              type="button"
              onClick={() => scrollToSection('menu')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors hover:text-[#141312] ${
                view === 'menu' ? 'text-[#141312] border-b border-[#141312]' : ''
              }`}
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors hover:text-[#141312] ${
                view === 'orders' ? 'text-[#141312] border-b border-[#141312]' : ''
              }`}
            >
              My Orders
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('story')}
              className="whitespace-nowrap shrink-0 pb-0.5 transition-colors hover:text-[#141312]"
            >
              Story
            </button>
            <button
              type="button"
              onClick={() => setView('admin')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors hover:text-[#141312] ${
                view === 'admin' ? 'text-[#141312] border-b border-[#141312]' : ''
              }`}
            >
              Admin
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums">Bag{totalBagCount > 0 ? ` (${totalBagCount})` : ''}</span>
          </button>
        </div>
      </header>

      {/* Mobile secondary nav bar */}
      <div className="sm:hidden flex items-center justify-around px-4 py-2 bg-white border-b border-[#E4E2DC] text-xs font-medium text-[#5F5D57]">
        <button
          type="button"
          onClick={() => setView('menu')}
          className={`px-3 py-1 whitespace-nowrap ${view === 'menu' ? 'text-[#141312] font-semibold' : ''}`}
        >
          Menu
        </button>
        <button
          type="button"
          onClick={() => setView('orders')}
          className={`px-3 py-1 whitespace-nowrap ${view === 'orders' ? 'text-[#141312] font-semibold' : ''}`}
        >
          My Orders
        </button>
        <button
          type="button"
          onClick={() => setView('admin')}
          className={`px-3 py-1 whitespace-nowrap ${view === 'admin' ? 'text-[#141312] font-semibold' : ''}`}
        >
          Admin
        </button>
      </div>

      <main className="flex-1">
        {view === 'admin' ? (
          <AdminPanel
            menuItems={menuItems}
            hasLiveMenu={hasLiveMenu}
            settings={settings}
            onMenuChanged={loadStorefront}
            onSettingsChanged={setSettings}
            onBackToStorefront={() => setView('menu')}
          />
        ) : view === 'orders' ? (
          <MyOrdersView onBackToMenu={() => setView('menu')} />
        ) : (
          <>
            {/* Editorial Storefront Hero */}
            <section className="max-w-7xl mx-auto px-6 pt-8 pb-6 lg:pt-12 lg:pb-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center py-2">
                  <p className="text-xs font-medium text-[#5F5D57] mb-4">
                    {settings.hoursLabel} · Est. {settings.estimatedWaitMinutes} min pickup
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#141312] leading-[1.08] tracking-tight mb-5">
                    Seasonal coffee and morning bakery, prepared to order.
                  </h1>
                  <p className="text-base text-[#5F5D57] leading-relaxed max-w-md mb-8">
                    {settings.tagline}
                  </p>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => scrollToSection('menu')}
                      className="px-6 py-3 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors whitespace-nowrap"
                    >
                      Explore Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('orders')}
                      className="px-4 py-3 text-sm font-medium text-[#141312] hover:text-[#1B4332] transition-colors underline underline-offset-4 decoration-[#CFCBC2] whitespace-nowrap"
                    >
                      Track Order
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="aspect-[16/10] lg:aspect-auto lg:h-[420px] w-full rounded-lg overflow-hidden border border-[#E4E2DC] bg-[#EAE9E4]">
                    {!heroImgFailed ? (
                      <img
                        src={HERO_IMAGE_URL}
                        alt="Sunlit oak espresso bar at Morrow Cafe"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-10 bg-[#EAEFE9] text-[#1B4332]">
                        <p className="font-display text-3xl text-center">Morrow Cafe</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Full-width hairline info row below split */}
              <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border-y border-[#E4E2DC] divide-y lg:divide-y-0 lg:divide-x divide-[#E4E2DC]">
                <div className="py-4 lg:pr-6">
                  <p className="text-xs text-[#5F5D57]">Order Status</p>
                  <p
                    className={`text-sm font-medium mt-1 ${
                      settings.acceptingOrders ? 'text-[#1B4332]' : 'text-[#991B1B]'
                    }`}
                  >
                    {settings.acceptingOrders ? 'Accepting live orders' : 'Temporarily paused'}
                  </p>
                </div>
                <div className="py-4 lg:px-6 pl-4">
                  <p className="text-xs text-[#5F5D57]">Preparation Time</p>
                  <p className="text-sm font-medium text-[#141312] font-mono tabular-nums mt-1">
                    {settings.estimatedWaitMinutes} min average
                  </p>
                </div>
                <div className="py-4 lg:px-6">
                  <p className="text-xs text-[#5F5D57]">Today&apos;s Note</p>
                  <p className="text-sm font-medium text-[#141312] mt-1 truncate">
                    {settings.announcement}
                  </p>
                </div>
                <div className="py-4 lg:pl-6 pl-4">
                  <p className="text-xs text-[#5F5D57]">Payment</p>
                  <p className="text-sm font-medium text-[#141312] mt-1">
                    Pay at counter on pickup
                  </p>
                </div>
              </div>
            </section>

            {/* Menu Section */}
            <section id="menu" className="max-w-7xl mx-auto px-6 py-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
                <div>
                  <p className="text-xs text-[#5F5D57] mb-1.5">Full Menu · {menuItems.length} offerings</p>
                  <h2 className="font-display text-3xl md:text-4xl font-medium text-[#141312]">
                    Order Ahead
                  </h2>
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-[#8E8B84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search drinks, tasting notes..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
              </div>

              {/* Interactive Category Segmented Filter Bar */}
              <div className="flex items-center gap-1.5 p-1 bg-[#EAE9E4] rounded-md overflow-x-auto mb-8 w-fit max-w-full">
                <button
                  type="button"
                  onClick={() => setActiveCategory('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'all'
                      ? 'bg-white text-[#141312] shadow-sm'
                      : 'text-[#5F5D57] hover:text-[#141312]'
                  }`}
                >
                  All
                </button>
                {(Object.keys(CATEGORY_LABELS) as MenuCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      activeCategory === cat
                        ? 'bg-white text-[#141312] shadow-sm'
                        : 'text-[#5F5D57] hover:text-[#141312]'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              {loadingMenu ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div
                      key={i}
                      className="h-96 bg-white border border-[#E4E2DC] rounded-lg animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="bg-white border border-[#E4E2DC] rounded-lg p-12 text-center">
                  <p className="font-display text-xl text-[#141312] mb-2">No matching items</p>
                  <p className="text-sm text-[#5F5D57] mb-5">
                    Try clearing your search or choosing another menu category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('all');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 text-xs font-medium text-[#141312] border border-[#E4E2DC] rounded-md hover:bg-[#F8F8F6]"
                  >
                    Show Full Menu
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {filteredItems.map((item) => (
                    <MenuCard
                      key={item.id}
                      item={item}
                      onSelect={setSelectedItem}
                      onQuickAdd={handleQuickAdd}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Editorial Craftsmanship Section */}
            <section id="story" className="border-t border-[#E4E2DC] bg-white">
              <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-3 gap-10">
                <div>
                  <p className="text-xs text-[#5F5D57] mb-2">01. Sourcing</p>
                  <h3 className="font-display text-xl font-medium text-[#141312] mb-2">
                    Single-origin seasonal lots
                  </h3>
                  <p className="text-sm text-[#5F5D57] leading-relaxed">
                    Every espresso and filter pour-over rotates with the harvest calendar, roasted
                    light for sweetness and clarity.
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5F5D57] mb-2">02. Bakery</p>
                  <h3 className="font-display text-xl font-medium text-[#141312] mb-2">
                    Laminated every morning
                  </h3>
                  <p className="text-sm text-[#5F5D57] leading-relaxed">
                    Cultured butter croissants, cardamom knots, and naturally leavened sourdough are
                    baked fresh before doors open at 7:00 AM.
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5F5D57] mb-2">03. Service</p>
                  <h3 className="font-display text-xl font-medium text-[#141312] mb-2">
                    Direct bar-to-customer updates
                  </h3>
                  <p className="text-sm text-[#5F5D57] leading-relaxed">
                    Orders flow straight to our espresso bar ticket queue so you can watch live
                    status updates and pick up at your pace.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {view !== 'admin' && (
        <footer className="border-t border-[#E4E2DC] bg-[#F8F8F6]">
          <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5F5D57]">
            <div>
              <span className="font-display text-sm text-[#141312] mr-3">Morrow Cafe</span>
              <span>{settings.hoursLabel}</span>
            </div>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => scrollToSection('menu')}
                className="hover:text-[#141312]"
              >
                Menu
              </button>
              <button
                type="button"
                onClick={() => setView('orders')}
                className="hover:text-[#141312]"
              >
                My Orders
              </button>
              <button
                type="button"
                onClick={() => setView('admin')}
                className="hover:text-[#141312]"
              >
                Staff Console
              </button>
            </div>
          </div>
        </footer>
      )}

      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onAddToCart={addToCart}
        />
      )}

      <CartDrawer
        open={cartOpen}
        cart={cart}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderPlaced={() => showToast('Order sent to the cafe bar')}
        onViewMyOrders={() => setView('orders')}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#141312] text-white text-xs font-medium rounded-md shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CafeApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
