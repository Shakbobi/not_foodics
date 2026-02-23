import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { ChefHat, CheckCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { OrderStatus } from '@foodics/shared';
import api from '@/lib/api';

interface Order {
  id: string;
  type: string;
  status: string;
  tableName?: string;
  items: {
    id: string;
    productName: string;
    quantity: number;
    notes?: string;
    modifiers: { modifierName: string }[];
  }[];
  createdAt: string;
}

export default function KitchenPage() {
  const { user, token } = useAuthStore();
  const qc = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const [newOrderId, setNewOrderId] = useState<string | null>(null);

  const { data: orders = [] } = useQuery<Order[]>({
    queryKey: ['kitchen-orders'],
    queryFn: async () => {
      const res = await api.get(
        `/orders?branchId=${user?.branchId}&status=${OrderStatus.PENDING}&status=${OrderStatus.IN_PROGRESS}&limit=50`,
      );
      return res.data.data.filter(
        (o: Order) => o.status === OrderStatus.PENDING || o.status === OrderStatus.IN_PROGRESS,
      );
    },
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (!token || !user?.branchId) return;

    const socket = io('/', {
      auth: { token },
      path: '/socket.io',
    });
    socketRef.current = socket;

    socket.emit('order:join_branch', user.branchId);

    socket.on('order:new', (order: Order) => {
      qc.invalidateQueries({ queryKey: ['kitchen-orders'] });
      setNewOrderId(order.id);
      // Play notification sound
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        osc.connect(ctx.destination);
        osc.frequency.value = 880;
        osc.start();
        setTimeout(() => osc.stop(), 300);
      } catch { /* ignore */ }
      setTimeout(() => setNewOrderId(null), 3000);
    });

    socket.on('order:status_updated', () => {
      qc.invalidateQueries({ queryKey: ['kitchen-orders'] });
    });

    return () => { socket.disconnect(); };
  }, [token, user?.branchId, qc]);

  async function updateStatus(orderId: string, status: OrderStatus) {
    await api.patch(`/orders/${orderId}/status`, { status });
    qc.invalidateQueries({ queryKey: ['kitchen-orders'] });
  }

  const pending = orders.filter((o) => o.status === OrderStatus.PENDING);
  const inProgress = orders.filter((o) => o.status === OrderStatus.IN_PROGRESS);

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="flex items-center gap-3 mb-6">
        <ChefHat className="h-7 w-7 text-orange-400" />
        <h1 className="text-2xl font-bold">Kitchen Display</h1>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="flex items-center gap-1 text-yellow-400">
            <Clock className="h-4 w-4" /> Pending: {pending.length}
          </span>
          <span className="flex items-center gap-1 text-blue-400">
            <ChefHat className="h-4 w-4" /> In Progress: {inProgress.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending column */}
        <div>
          <h2 className="text-yellow-400 font-semibold mb-3 flex items-center gap-2">
            <Clock className="h-5 w-5" /> Pending
          </h2>
          <div className="space-y-4">
            {pending.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isNew={order.id === newOrderId}
                onStart={() => updateStatus(order.id, OrderStatus.IN_PROGRESS)}
              />
            ))}
            {pending.length === 0 && (
              <p className="text-gray-500 text-sm text-center py-8">No pending orders</p>
            )}
          </div>
        </div>

        {/* In Progress column */}
        <div>
          <h2 className="text-blue-400 font-semibold mb-3 flex items-center gap-2">
            <ChefHat className="h-5 w-5" /> In Progress
          </h2>
          <div className="space-y-4">
            {inProgress.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isNew={false}
                onComplete={() => updateStatus(order.id, OrderStatus.READY)}
              />
            ))}
            {inProgress.length === 0 && (
              <p className="text-gray-500 text-sm text-center py-8">No orders in progress</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function OrderCard({
  order,
  isNew,
  onStart,
  onComplete,
}: {
  order: Order;
  isNew: boolean;
  onStart?: () => void;
  onComplete?: () => void;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        isNew
          ? 'border-orange-400 bg-orange-950 animate-pulse'
          : order.status === 'IN_PROGRESS'
            ? 'border-blue-600 bg-gray-800'
            : 'border-gray-700 bg-gray-800'
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="font-bold text-lg">#{order.id.slice(-6).toUpperCase()}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge variant="outline" className="text-xs border-gray-600 text-gray-300">
              {order.type.replace('_', ' ')}
            </Badge>
            {order.tableName && (
              <span className="text-sm text-gray-400">Table {order.tableName}</span>
            )}
          </div>
        </div>
        <span className="text-xs text-gray-400">{formatDate(order.createdAt)}</span>
      </div>

      <div className="space-y-2 mb-4">
        {order.items.map((item, idx) => (
          <div key={idx} className="flex gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-sm font-bold flex-shrink-0">
              {item.quantity}
            </span>
            <div>
              <p className="font-medium">{item.productName}</p>
              {item.modifiers.length > 0 && (
                <p className="text-xs text-gray-400">{item.modifiers.map((m) => m.modifierName).join(', ')}</p>
              )}
              {item.notes && <p className="text-xs text-yellow-400 italic">Note: {item.notes}</p>}
            </div>
          </div>
        ))}
      </div>

      {onStart && (
        <Button onClick={onStart} className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-semibold">
          Start Preparing
        </Button>
      )}
      {onComplete && (
        <Button onClick={onComplete} className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold">
          <CheckCircle className="h-4 w-4 mr-2" /> Mark Ready
        </Button>
      )}
    </div>
  );
}
