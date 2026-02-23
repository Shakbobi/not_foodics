import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShoppingCart, Plus, Minus, Trash2, CreditCard, Banknote, X, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { usePosStore } from '@/store/posStore';
import { useAuthStore } from '@/store/authStore';
import { formatCurrency } from '@/lib/utils';
import { OrderType, PaymentMethod } from '@foodics/shared';
import api from '@/lib/api';

interface Product {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  image?: string;
  isActive: boolean;
  modifierGroups: {
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    modifiers: { id: string; name: string; priceDelta: number }[];
  }[];
}

interface Category {
  id: string;
  name: string;
}

export default function PosScreen() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const {
    items,
    orderType,
    tableId,
    tableName,
    discount,
    branchId,
    setOrderType,
    clearTable,
    setDiscount,
    addItem,
    updateItemQty,
    removeItem,
    clearCart,
    subtotal,
    tax,
    total,
  } = usePosStore();

  const taxRate = user?.taxRate ?? 15;
  const currency = user?.currency ?? 'SAR';

  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [modifierModal, setModifierModal] = useState<{ product: Product } | null>(null);
  const [selectedModifiers, setSelectedModifiers] = useState<{ [groupId: string]: string[] }>({});
  const [paymentModal, setPaymentModal] = useState(false);
  const [amountTendered, setAmountTendered] = useState('');
  const [discountInput, setDiscountInput] = useState('');

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get('/categories?isActive=true');
      return res.data.data;
    },
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products', activeCategoryId],
    queryFn: async () => {
      const url = activeCategoryId
        ? `/products?categoryId=${activeCategoryId}&isActive=true`
        : '/products?isActive=true';
      const res = await api.get(url);
      return res.data.data;
    },
  });

  useEffect(() => {
    if (categories.length > 0 && !activeCategoryId) {
      setActiveCategoryId(categories[0].id);
    }
  }, [categories, activeCategoryId]);

  const createOrderMutation = useMutation({
    mutationFn: async (paymentMethod: PaymentMethod) => {
      const orderRes = await api.post('/orders', {
        branchId: branchId || user?.branchId,
        tableId: tableId || undefined,
        type: orderType,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          notes: item.notes,
          modifierIds: item.modifiers.map((m) => m.modifierId),
        })),
        discount,
      });
      const order = orderRes.data.data;

      // Process payment
      const amountNum = parseFloat(amountTendered) || total(taxRate);
      await api.post(`/orders/${order.id}/payment`, {
        method: paymentMethod,
        amountTendered: amountNum,
      });

      return order;
    },
    onSuccess: () => {
      clearCart();
      setPaymentModal(false);
      setAmountTendered('');
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  function openModifierModal(product: Product) {
    if (product.modifierGroups.length === 0) {
      // No modifiers — add directly
      addItem({
        productId: product.id,
        productName: product.name,
        basePrice: product.price,
        modifiers: [],
        unitPrice: product.price,
      });
      return;
    }
    setSelectedModifiers({});
    setModifierModal({ product });
  }

  function confirmModifiers() {
    if (!modifierModal) return;
    const { product } = modifierModal;
    const mods: { modifierId: string; modifierName: string; priceDelta: number }[] = [];
    let priceDelta = 0;
    for (const group of product.modifierGroups) {
      const chosen = selectedModifiers[group.id] ?? [];
      for (const modId of chosen) {
        const mod = group.modifiers.find((m) => m.id === modId);
        if (mod) {
          mods.push({ modifierId: mod.id, modifierName: mod.name, priceDelta: mod.priceDelta });
          priceDelta += mod.priceDelta;
        }
      }
    }
    addItem({
      productId: product.id,
      productName: product.name,
      basePrice: product.price,
      modifiers: mods,
      unitPrice: product.price + priceDelta,
    });
    setModifierModal(null);
  }

  function toggleModifier(groupId: string, modId: string, maxSelect: number) {
    setSelectedModifiers((prev) => {
      const current = prev[groupId] ?? [];
      if (current.includes(modId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== modId) };
      }
      if (maxSelect === 1) {
        return { ...prev, [groupId]: [modId] };
      }
      if (current.length >= maxSelect) return prev;
      return { ...prev, [groupId]: [...current, modId] };
    });
  }

  function applyDiscount() {
    const val = parseFloat(discountInput);
    if (!isNaN(val) && val >= 0) setDiscount(val);
  }

  const changeDue = parseFloat(amountTendered) - total(taxRate);

  return (
    <div className="flex h-screen bg-gray-100">
      {/* LEFT: Menu */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Order type bar */}
        <div className="flex items-center gap-2 bg-white border-b px-4 py-2">
          <span className="text-sm font-medium text-gray-600">Order Type:</span>
          {[OrderType.TAKEAWAY, OrderType.DINE_IN, OrderType.DELIVERY].map((type) => (
            <button
              key={type}
              onClick={() => setOrderType(type)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                orderType === type
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {type.replace('_', ' ')}
            </button>
          ))}
          {tableId && (
            <span className="ml-auto flex items-center gap-1 text-sm text-gray-700">
              <Tag className="h-4 w-4" />
              Table: {tableName}
              <button onClick={clearTable} className="ml-1 text-gray-400 hover:text-gray-600">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        {/* Category tabs */}
        <div className="flex gap-2 overflow-x-auto bg-white border-b px-4 py-2 scrollbar-hide">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategoryId(cat.id)}
              className={`flex-shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                activeCategoryId === cat.id
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Products grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {products.map((product) => (
              <button
                key={product.id}
                onClick={() => openModifierModal(product)}
                className="group flex flex-col rounded-xl bg-white border border-gray-200 p-3 text-left shadow-sm hover:border-primary hover:shadow-md transition-all"
              >
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    className="mb-2 h-20 w-full rounded-lg object-cover"
                  />
                ) : (
                  <div className="mb-2 flex h-20 w-full items-center justify-center rounded-lg bg-orange-50 text-3xl">
                    🍔
                  </div>
                )}
                <p className="text-sm font-medium text-gray-800 line-clamp-2 flex-1">{product.name}</p>
                <p className="mt-1 text-sm font-bold text-primary">
                  {formatCurrency(product.price, currency)}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT: Cart */}
      <div className="flex w-80 flex-col border-l bg-white shadow-lg">
        {/* Cart header */}
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" />
            <span className="font-semibold">Order</span>
          </div>
          {items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearCart} className="text-red-500 hover:text-red-700 hover:bg-red-50">
              Clear
            </Button>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-4 py-2">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-gray-400">
              <ShoppingCart className="h-12 w-12 mb-2 opacity-30" />
              <p className="text-sm">Add items to start an order</p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div key={idx} className="flex gap-2 py-2 border-b last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.productName}</p>
                    {item.modifiers.length > 0 && (
                      <p className="text-xs text-gray-400 truncate">
                        {item.modifiers.map((m) => m.modifierName).join(', ')}
                      </p>
                    )}
                    <p className="text-sm font-semibold text-primary mt-0.5">
                      {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </p>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          updateItemQty(item.productId, item.modifiers.map((m) => m.modifierId), -1)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-medium">{item.quantity}</span>
                      <button
                        onClick={() =>
                          updateItemQty(item.productId, item.modifiers.map((m) => m.modifierId), 1)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <button
                      onClick={() => removeItem(item.productId, item.modifiers.map((m) => m.modifierId))}
                      className="text-red-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Discount */}
        {items.length > 0 && (
          <div className="border-t px-4 py-2">
            <div className="flex gap-2">
              <Input
                placeholder="Discount (SAR)"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="h-8 text-sm"
                type="number"
                min="0"
              />
              <Button variant="outline" size="sm" onClick={applyDiscount} className="h-8">
                Apply
              </Button>
            </div>
          </div>
        )}

        {/* Totals */}
        <div className="border-t px-4 py-3 space-y-1.5">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal(), currency)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>Discount</span>
              <span>-{formatCurrency(discount, currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm text-gray-600">
            <span>Tax ({taxRate}%)</span>
            <span>{formatCurrency(tax(taxRate), currency)}</span>
          </div>
          <div className="flex justify-between font-bold text-lg border-t pt-2">
            <span>Total</span>
            <span className="text-primary">{formatCurrency(total(taxRate), currency)}</span>
          </div>
        </div>

        {/* Charge button */}
        <div className="px-4 pb-4">
          <Button
            className="w-full h-12 text-base"
            disabled={items.length === 0}
            onClick={() => setPaymentModal(true)}
          >
            Charge {formatCurrency(total(taxRate), currency)}
          </Button>
        </div>
      </div>

      {/* Modifier Modal */}
      {modifierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold">{modifierModal.product.name}</h2>
                <p className="text-sm text-gray-500">Customize your order</p>
              </div>
              <button onClick={() => setModifierModal(null)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 max-h-96 overflow-y-auto">
              {modifierModal.product.modifierGroups.map((group) => (
                <div key={group.id}>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-sm">{group.name}</h3>
                    <Badge variant="outline" className="text-xs">
                      {group.minSelect === 0 ? 'Optional' : 'Required'} · max {group.maxSelect}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {group.modifiers.map((mod) => {
                      const selected = (selectedModifiers[group.id] ?? []).includes(mod.id);
                      return (
                        <button
                          key={mod.id}
                          onClick={() => toggleModifier(group.id, mod.id, group.maxSelect)}
                          className={`rounded-lg border p-2 text-left text-sm transition-colors ${
                            selected ? 'border-primary bg-orange-50 text-primary' : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <p className="font-medium">{mod.name}</p>
                          {mod.priceDelta !== 0 && (
                            <p className="text-xs text-gray-500">
                              {mod.priceDelta > 0 ? '+' : ''}{formatCurrency(mod.priceDelta, currency)}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setModifierModal(null)}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={confirmModifiers}>
                Add to Order
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold">Process Payment</h2>
              <button onClick={() => setPaymentModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-gray-50 p-4 mb-4 text-center">
              <p className="text-sm text-gray-500 mb-1">Total Amount</p>
              <p className="text-3xl font-bold text-primary">{formatCurrency(total(taxRate), currency)}</p>
            </div>

            <div className="space-y-2 mb-4">
              <label className="text-sm font-medium">Amount Tendered</label>
              <Input
                type="number"
                placeholder={total(taxRate).toFixed(2)}
                value={amountTendered}
                onChange={(e) => setAmountTendered(e.target.value)}
                className="text-lg h-12"
              />
              {amountTendered && changeDue >= 0 && (
                <div className="flex justify-between rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
                  <span>Change Due</span>
                  <span className="font-semibold">{formatCurrency(changeDue, currency)}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-14 flex-col gap-1"
                onClick={() => createOrderMutation.mutate(PaymentMethod.CASH)}
                disabled={createOrderMutation.isPending}
              >
                <Banknote className="h-5 w-5" />
                <span className="text-sm">Cash</span>
              </Button>
              <Button
                className="h-14 flex-col gap-1"
                onClick={() => createOrderMutation.mutate(PaymentMethod.CARD)}
                disabled={createOrderMutation.isPending}
              >
                <CreditCard className="h-5 w-5" />
                <span className="text-sm">Card</span>
              </Button>
            </div>

            {createOrderMutation.isError && (
              <p className="mt-3 text-sm text-red-600 text-center">
                {(createOrderMutation.error as any)?.response?.data?.error ?? 'Payment failed'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
