import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { OrderStatus } from '@foodics/shared';
import api from '@/lib/api';

interface Order {
  id: string;
  type: string;
  status: string;
  tableName?: string;
  total: number;
  createdBy: string;
  createdAt: string;
  payment?: { method: string };
  items: { productName: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  tax: number;
  discount: number;
}

const statusVariant: Record<string, any> = {
  PENDING: 'warning',
  IN_PROGRESS: 'secondary',
  READY: 'default',
  COMPLETED: 'success',
  CANCELLED: 'destructive',
};

export default function OrdersPage() {
  const { user } = useAuthStore();
  const currency = user?.currency ?? 'SAR';
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const { data: response } = useQuery({
    queryKey: ['orders', statusFilter, dateFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (user?.branchId) params.set('branchId', user.branchId);
      if (statusFilter) params.set('status', statusFilter);
      if (dateFilter) params.set('date', dateFilter);
      params.set('limit', '100');
      return (await api.get(`/orders?${params}`)).data;
    },
  });

  const orders: Order[] = response?.data ?? [];

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.post(`/orders/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      setSelectedOrder(null);
    },
  });

  const statuses = ['', 'PENDING', 'IN_PROGRESS', 'READY', 'COMPLETED', 'CANCELLED'];

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Order History</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="flex gap-1.5">
          {statuses.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === s ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-lg border border-input px-3 py-1 text-sm"
        />
        {dateFilter && (
          <button onClick={() => setDateFilter('')} className="text-sm text-gray-400 hover:text-gray-600">
            Clear date
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-600">
              <th className="px-4 py-3 text-left font-medium">Order #</th>
              <th className="px-4 py-3 text-left font-medium">Type</th>
              <th className="px-4 py-3 text-left font-medium">Table</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Payment</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 text-left font-medium">Created</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders.map((order) => (
              <tr key={order.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-500">
                  #{order.id.slice(-8).toUpperCase()}
                </td>
                <td className="px-4 py-3 text-gray-600">{order.type.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-gray-500">{order.tableName ?? '—'}</td>
                <td className="px-4 py-3">
                  <Badge variant={statusVariant[order.status]}>{order.status}</Badge>
                </td>
                <td className="px-4 py-3 text-gray-500">{order.payment?.method ?? '—'}</td>
                <td className="px-4 py-3 text-right font-semibold text-primary">
                  {formatCurrency(order.total, currency)}
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(order.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setSelectedOrder(order)}
                      className="text-gray-400 hover:text-primary"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    {['PENDING', 'IN_PROGRESS'].includes(order.status) && (
                      <button
                        onClick={() => {
                          if (confirm('Cancel this order?')) cancelMutation.mutate(order.id);
                        }}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-400">No orders found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl max-h-screen overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Order #{selectedOrder.id.slice(-8).toUpperCase()}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={statusVariant[selectedOrder.status]}>{selectedOrder.status}</Badge>
                  <span className="text-sm text-gray-500">{selectedOrder.type.replace('_', ' ')}</span>
                </div>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-gray-400 hover:text-gray-600">
                ✕
              </button>
            </div>

            <div className="space-y-2 mb-4">
              {selectedOrder.items.map((item, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span>{item.quantity}× {item.productName}</span>
                  <span className="font-medium">{formatCurrency(item.unitPrice * item.quantity, currency)}</span>
                </div>
              ))}
            </div>

            <div className="border-t pt-3 space-y-1 text-sm">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal</span>
                <span>{formatCurrency(selectedOrder.subtotal, currency)}</span>
              </div>
              {selectedOrder.discount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(selectedOrder.discount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-500">
                <span>Tax</span>
                <span>{formatCurrency(selectedOrder.tax, currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-base border-t pt-2">
                <span>Total</span>
                <span className="text-primary">{formatCurrency(selectedOrder.total, currency)}</span>
              </div>
            </div>

            {['PENDING', 'IN_PROGRESS'].includes(selectedOrder.status) && (
              <Button
                variant="destructive"
                className="w-full mt-4"
                onClick={() => cancelMutation.mutate(selectedOrder.id)}
              >
                Cancel Order
              </Button>
            )}

            <button
              onClick={() => window.print()}
              className="w-full mt-2 text-sm text-primary underline"
            >
              Print Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
