import React, { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency } from '../data/starterMenu';
import { placeCustomerOrder } from '../lib/cafeService';
import {
  BLUEPRINT_LIMITS,
  type CafeSettings,
  type CartItem,
  type OrderRecord,
  type OrderType,
} from '../types/cafe';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  settings: CafeSettings;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: OrderRecord) => void;
  onViewMyOrders: () => void;
}

export function CartDrawer({
  open,
  cart,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  onViewMyOrders,
}: CartDrawerProps) {
  const { user, signingIn, authError, signInWithGoogle } = useAuth();
  const [orderType, setOrderType] = useState<OrderType>('takeaway');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName.slice(0, BLUEPRINT_LIMITS.maxNameLength));
    }
  }, [user, customerName]);

  if (!open) return null;

  const subtotalCents = cart.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const taxCents = Math.max(0, Math.round(subtotalCents * (settings.taxRatePercent / 100)));
  const totalCents = subtotalCents + taxCents;

  const handleClose = () => {
    setConfirmedOrder(null);
    setSubmitError(null);
    onClose();
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!settings.acceptingOrders) {
      setSubmitError('Orders are currently paused by the cafe team.');
      return;
    }

    if (cart.length === 0) {
      setSubmitError('Your bag is empty.');
      return;
    }

    if (!user) {
      await signInWithGoogle();
      return;
    }

    const trimmedName = customerName.trim();
    if (!trimmedName) {
      setSubmitError('Please enter a pickup name for your order.');
      return;
    }

    if (orderType === 'dine_in' && !tableNumber.trim()) {
      setSubmitError('Please enter your table number for dine-in service.');
      return;
    }

    setSubmitting(true);
    try {
      const placed = await placeCustomerOrder({
        customerId: user.uid,
        customerName: trimmedName,
        customerEmail: user.email || '',
        customerPhone: customerPhone.trim(),
        orderType,
        tableNumber: tableNumber.trim(),
        notes: orderNotes.trim(),
        taxRatePercent: settings.taxRatePercent,
        cart,
      });
      setConfirmedOrder(placed);
      onOrderPlaced(placed);
      onClearCart();
      setTableNumber('');
      setOrderNotes('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? 'Could not place order. Please ensure you are signed in with a verified account.'
          : 'Could not place order right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141312]/40"
      role="dialog"
      aria-modal="true"
      aria-label="Order bag and checkout"
      onClick={handleClose}
    >
      <aside
        className="w-full max-w-md h-full bg-white border-l border-[#E4E2DC] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E4E2DC] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-medium text-[#141312]">
              {confirmedOrder ? 'Order Received' : 'Your Order Bag'}
            </h2>
            {!confirmedOrder && (
              <p className="text-xs text-[#5F5D57] mt-0.5 tabular-nums">
                Est. {settings.estimatedWaitMinutes} min · {settings.acceptingOrders ? 'Accepting orders' : 'Paused'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="w-9 h-9 flex items-center justify-center rounded-md border border-[#E4E2DC] text-[#141312] hover:bg-[#F1F0EC] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-6 flex-1 overflow-y-auto flex flex-col">
            <div className="p-6 bg-[#EEF3F0] border border-[#CBE0D3] rounded-lg mb-6">
              <div className="flex items-center gap-2.5 text-[#1B4332] mb-2">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-medium">Sent directly to the barista bar</span>
              </div>
              <p className="font-mono text-2xl font-semibold text-[#141312] tabular-nums">
                {confirmedOrder.orderNumber}
              </p>
              <p className="text-xs text-[#4B5563] mt-1">
                {confirmedOrder.orderType === 'dine_in'
                  ? `Dine-in · Table ${confirmedOrder.tableNumber}`
                  : 'Takeaway · Counter pickup'}
              </p>
            </div>

            <div className="space-y-3 border-t border-[#E4E2DC] pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#5F5D57]">Name</span>
                <span className="text-[#141312] font-medium">{confirmedOrder.customerName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5F5D57]">Items</span>
                <span className="text-[#141312] text-right">{confirmedOrder.itemsPreview}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5F5D57]">Status</span>
                <span className="text-[#92400E] font-medium">Pending confirmation</span>
              </div>
              <div className="flex justify-between gap-4 pt-3 border-t border-[#E4E2DC] font-mono tabular-nums">
                <span className="font-sans font-medium text-[#141312]">Total</span>
                <span className="font-semibold text-[#141312]">
                  {formatCurrency(confirmedOrder.totalCents)}
                </span>
              </div>
            </div>

            <div className="mt-auto pt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewMyOrders();
                }}
                className="w-full py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors"
              >
                Track Live Order Status
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 text-sm font-medium text-[#141312] border border-[#E4E2DC] rounded-md hover:bg-[#F8F8F6] transition-colors"
              >
                Return to Menu
              </button>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
            <p className="font-display text-xl text-[#141312] mb-2">Your bag is empty</p>
            <p className="text-sm text-[#5F5D57] max-w-xs mb-6 leading-relaxed">
              Select drinks or bakery items from the menu to customize and place your order.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors"
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <ul className="divide-y divide-[#E4E2DC]">
                {cart.map((item) => {
                  const modifiers = [
                    item.size !== 'Single' ? item.size : null,
                    item.temperature !== 'Standard' ? item.temperature : null,
                    item.milk !== 'None' && item.milk !== 'No Milk' ? item.milk : null,
                  ].filter(Boolean);

                  return (
                    <li key={item.cartKey} className="py-4 first:pt-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-[#141312] truncate">
                            {item.name}
                          </h3>
                          {modifiers.length > 0 && (
                            <p className="text-xs text-[#5F5D57] mt-0.5">
                              {modifiers.join(' · ')}
                            </p>
                          )}
                          {item.itemNotes && (
                            <p className="text-xs text-[#1B4332] mt-1">“{item.itemNotes}”</p>
                          )}
                        </div>
                        <span className="font-mono text-sm font-medium text-[#141312] tabular-nums shrink-0">
                          {formatCurrency(item.unitPriceCents * item.quantity)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center border border-[#E4E2DC] rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.cartKey, -1)}
                            aria-label={`Decrease ${item.name} quantity`}
                            className="w-8 h-8 flex items-center justify-center text-[#141312] hover:bg-[#F1F0EC]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.cartKey, 1)}
                            aria-label={`Increase ${item.name} quantity`}
                            className="w-8 h-8 flex items-center justify-center text-[#141312] hover:bg-[#F1F0EC]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartKey)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1.5 text-[#5F5D57] hover:text-[#991B1B] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-4 border-t border-[#E4E2DC] space-y-4">
                <div>
                  <span className="block text-xs font-medium text-[#141312] mb-2">Service</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F0EC] rounded-md">
                    {(
                      [
                        { value: 'takeaway', label: 'Takeaway' },
                        { value: 'dine_in', label: 'Dine-In' },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setOrderType(option.value)}
                        className={`py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                          orderType === option.value
                            ? 'bg-white text-[#141312] shadow-sm'
                            : 'text-[#5F5D57] hover:text-[#141312]'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-medium text-[#141312] mb-1"
                    >
                      Name for order
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.maxNameLength}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Maya"
                      className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>

                  {orderType === 'dine_in' && (
                    <div>
                      <label
                        htmlFor="checkout-table"
                        className="block text-xs font-medium text-[#141312] mb-1"
                      >
                        Table number
                      </label>
                      <input
                        id="checkout-table"
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.maxTableNumberLength}
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        placeholder="e.g. Table 4"
                        className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-medium text-[#141312] mb-1"
                    >
                      Phone number (optional)
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      maxLength={BLUEPRINT_LIMITS.maxPhoneLength}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="For pickup updates"
                      className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-notes"
                      className="block text-xs font-medium text-[#141312] mb-1"
                    >
                      Order notes (optional)
                    </label>
                    <input
                      id="checkout-notes"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.maxNotesLength}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Napkins, allergy note, carrier tray..."
                      className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 border-t border-[#E4E2DC] bg-[#F8F8F6] space-y-3">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#5F5D57]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(subtotalCents)}</span>
                </div>
                <div className="flex justify-between text-[#5F5D57]">
                  <span>Tax ({settings.taxRatePercent}%)</span>
                  <span className="font-mono tabular-nums">{formatCurrency(taxCents)}</span>
                </div>
                <div className="flex justify-between text-[#141312] font-medium pt-2 border-t border-[#E4E2DC]">
                  <span>Total (pay at counter)</span>
                  <span className="font-mono tabular-nums">{formatCurrency(totalCents)}</span>
                </div>
              </div>

              {(submitError || authError) && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] rounded-md px-3 py-2">
                  {submitError || authError}
                </p>
              )}

              {!user ? (
                <button
                  type="button"
                  disabled={signingIn || !settings.acceptingOrders}
                  onClick={() => void signInWithGoogle()}
                  className="w-full h-11 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors disabled:opacity-50"
                >
                  {signingIn ? 'Signing in...' : 'Sign in with Google to Place Order'}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || !settings.acceptingOrders}
                  className="w-full h-11 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors disabled:opacity-50 font-mono tabular-nums"
                >
                  {submitting
                    ? 'Sending Order...'
                    : !settings.acceptingOrders
                    ? 'Orders Currently Paused'
                    : `Place Order · ${formatCurrency(totalCents)}`}
                </button>
              )}

              {user && (
                <p className="text-xs text-[#5F5D57] text-center truncate">
                  Ordering as {user.email}
                </p>
              )}
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
