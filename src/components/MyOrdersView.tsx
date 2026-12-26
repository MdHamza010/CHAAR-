import React, { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { ArrowLeft, Check, Clock, PackageCheck, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatOrderDate, formatOrderTime } from '../data/starterMenu';
import { cancelCustomerOrder, fetchOrderDetails } from '../lib/cafeService';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ORDER_STATUS_META,
  type OrderLineItem,
  type OrderRecord,
  type OrderStatus,
} from '../types/cafe';

interface MyOrdersViewProps {
  onBackToMenu: () => void;
}

const PROGRESS_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Completed' },
];

export function MyOrdersView({ onBackToMenu }: MyOrdersViewProps) {
  const { user, authReady, signingIn, signInWithGoogle } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [lineItemsByOrder, setLineItemsByOrder] = useState<Record<string, OrderLineItem[]>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) {
      setLoading(false);
      setOrders([]);
      return;
    }

    setLoading(true);
    const path = 'orders';
    const q = query(
      collection(db, path),
      where('customerId', '==', uid),
      limit(30),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const nextOrders = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now()));
        setOrders(nextOrders);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  const handleToggleExpand = async (orderId: string) => {
    if (expandedId === orderId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(orderId);
    if (!lineItemsByOrder[orderId]) {
      const { items } = await fetchOrderDetails(orderId);
      setLineItemsByOrder((prev) => ({ ...prev, [orderId]: items }));
    }
  };

  const handleCancel = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelCustomerOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-6 py-12">
      <button
        type="button"
        onClick={onBackToMenu}
        className="inline-flex items-center gap-1.5 text-sm text-[#5F5D57] hover:text-[#141312] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to menu
      </button>

      <div className="mb-8">
        <h1 className="font-display text-3xl md:text-4xl font-medium text-[#141312]">
          My Orders
        </h1>
        <p className="text-sm text-[#5F5D57] mt-2">
          Live status updates appear here automatically as our baristas prepare your order.
        </p>
      </div>

      {!user ? (
        <div className="bg-white border border-[#E4E2DC] rounded-lg p-10 text-center">
          <h2 className="font-display text-2xl font-medium text-[#141312] mb-2">
            Sign in to view your orders
          </h2>
          <p className="text-sm text-[#5F5D57] max-w-md mx-auto mb-6 leading-relaxed">
            Your order history and live pickup tracker are linked privately to your Google account.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors disabled:opacity-50"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 bg-white border border-[#E4E2DC] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E4E2DC] rounded-lg p-10 text-center">
          <h2 className="font-display text-2xl font-medium text-[#141312] mb-2">
            No orders yet
          </h2>
          <p className="text-sm text-[#5F5D57] max-w-md mx-auto mb-6 leading-relaxed">
            Place your first coffee or bakery order from the menu to track its progress in real time.
          </p>
          <button
            type="button"
            onClick={onBackToMenu}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors"
          >
            Explore Menu
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const activeStepIndex = PROGRESS_STEPS.findIndex((s) => s.key === order.status);
            const isExpanded = expandedId === order.id;
            const details = lineItemsByOrder[order.id];

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E4E2DC] rounded-lg p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#5F5D57] mb-1">
                      <span className="font-mono font-semibold text-[#141312] tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatOrderDate(order.createdAt)} at {formatOrderTime(order.createdAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {order.orderType === 'dine_in'
                          ? `Dine-in (${order.tableNumber})`
                          : 'Takeaway'}
                      </span>
                    </div>
                    <p className="text-sm text-[#141312] font-medium">{order.itemsPreview}</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-sm border ${meta.bgClass} ${meta.borderClass} ${meta.colorClass}`}
                    >
                      {order.status === 'ready' ? (
                        <PackageCheck className="w-3.5 h-3.5" />
                      ) : order.status === 'cancelled' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : order.status === 'completed' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {meta.label}
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#141312] tabular-nums">
                      {formatCurrency(order.totalCents)}
                    </span>
                  </div>
                </div>

                {order.status !== 'cancelled' && (
                  <div className="grid grid-cols-4 gap-2 mt-5 pt-4 border-t border-[#F1F0EC]">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const reached = idx <= activeStepIndex;
                      return (
                        <div key={step.key} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached ? 'bg-[#1B4332]' : 'bg-[#E4E2DC]'
                            }`}
                          />
                          <p
                            className={`text-xs ${
                              reached ? 'text-[#141312] font-medium' : 'text-[#8E8B84]'
                            }`}
                          >
                            {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {order.notes && (
                  <p className="text-xs text-[#5F5D57] mt-3">Note: {order.notes}</p>
                )}

                <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-[#F1F0EC]">
                  <button
                    type="button"
                    onClick={() => void handleToggleExpand(order.id)}
                    className="text-xs font-medium text-[#1B4332] hover:underline"
                  >
                    {isExpanded ? 'Hide receipt items' : 'View receipt items'}
                  </button>

                  {order.status === 'pending' && (
                    <button
                      type="button"
                      disabled={cancellingId === order.id}
                      onClick={() => void handleCancel(order.id)}
                      className="text-xs font-medium text-[#991B1B] hover:underline disabled:opacity-50"
                    >
                      {cancellingId === order.id ? 'Cancelling...' : 'Cancel order'}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-[#E4E2DC] space-y-2">
                    {!details ? (
                      <p className="text-xs text-[#5F5D57]">Loading line items...</p>
                    ) : (
                      details.map((line) => (
                        <div
                          key={line.id}
                          className="flex items-start justify-between gap-4 text-xs"
                        >
                          <div>
                            <span className="text-[#141312] font-medium">
                              {line.quantity}× {line.name}
                            </span>
                            <span className="text-[#5F5D57] ml-2">
                              {[
                                line.size !== 'Single' ? line.size : null,
                                line.temperature !== 'Standard' ? line.temperature : null,
                                line.milk !== 'None' && line.milk !== 'No Milk'
                                  ? line.milk
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                            {line.itemNotes && (
                              <p className="text-[#1B4332] mt-0.5">“{line.itemNotes}”</p>
                            )}
                          </div>
                          <span className="font-mono text-[#141312] tabular-nums shrink-0">
                            {formatCurrency(line.lineTotalCents)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
