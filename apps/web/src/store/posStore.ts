import { create } from 'zustand';
import { OrderType } from '@foodics/shared';

export interface CartModifier {
  modifierId: string;
  modifierName: string;
  priceDelta: number;
}

export interface CartItem {
  productId: string;
  productName: string;
  basePrice: number;
  quantity: number;
  notes?: string;
  modifiers: CartModifier[];
  unitPrice: number; // basePrice + modifier deltas
}

interface PosState {
  items: CartItem[];
  orderType: OrderType;
  tableId?: string;
  tableName?: string;
  discount: number;
  branchId: string;

  setOrderType: (type: OrderType) => void;
  setTable: (tableId: string, tableName: string) => void;
  clearTable: () => void;
  setDiscount: (amount: number) => void;
  setBranchId: (branchId: string) => void;

  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  updateItemQty: (productId: string, modifierIds: string[], delta: number) => void;
  removeItem: (productId: string, modifierIds: string[]) => void;
  clearCart: () => void;

  subtotal: () => number;
  tax: (taxRate: number) => number;
  total: (taxRate: number) => number;
}

function itemKey(productId: string, modifierIds: string[]) {
  return `${productId}:${[...modifierIds].sort().join(',')}`;
}

export const usePosStore = create<PosState>((set, get) => ({
  items: [],
  orderType: OrderType.TAKEAWAY,
  tableId: undefined,
  tableName: undefined,
  discount: 0,
  branchId: '',

  setOrderType: (type) => set({ orderType: type }),
  setTable: (tableId, tableName) => set({ tableId, tableName, orderType: OrderType.DINE_IN }),
  clearTable: () => set({ tableId: undefined, tableName: undefined }),
  setDiscount: (discount) => set({ discount }),
  setBranchId: (branchId) => set({ branchId }),

  addItem: (newItem) => {
    const key = itemKey(newItem.productId, newItem.modifiers.map((m) => m.modifierId));
    set((state) => {
      const existing = state.items.find(
        (i) => itemKey(i.productId, i.modifiers.map((m) => m.modifierId)) === key,
      );
      if (existing) {
        return {
          items: state.items.map((i) =>
            itemKey(i.productId, i.modifiers.map((m) => m.modifierId)) === key
              ? { ...i, quantity: i.quantity + 1 }
              : i,
          ),
        };
      }
      return { items: [...state.items, { ...newItem, quantity: 1 }] };
    });
  },

  updateItemQty: (productId, modifierIds, delta) => {
    const key = itemKey(productId, modifierIds);
    set((state) => ({
      items: state.items
        .map((i) =>
          itemKey(i.productId, i.modifiers.map((m) => m.modifierId)) === key
            ? { ...i, quantity: i.quantity + delta }
            : i,
        )
        .filter((i) => i.quantity > 0),
    }));
  },

  removeItem: (productId, modifierIds) => {
    const key = itemKey(productId, modifierIds);
    set((state) => ({
      items: state.items.filter(
        (i) => itemKey(i.productId, i.modifiers.map((m) => m.modifierId)) !== key,
      ),
    }));
  },

  clearCart: () => set({ items: [], discount: 0, tableId: undefined, tableName: undefined }),

  subtotal: () => {
    const { items } = get();
    return items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  },

  tax: (taxRate) => {
    const { discount } = get();
    return (get().subtotal() - discount) * (taxRate / 100);
  },

  total: (taxRate) => {
    const { discount } = get();
    return get().subtotal() - discount + get().tax(taxRate);
  },
}));
