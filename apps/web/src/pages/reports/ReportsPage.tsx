import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts';
import { TrendingUp, ShoppingCart, DollarSign, Package } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

interface DashboardStats {
  totalSalesToday: number;
  orderCountToday: number;
  averageOrderValue: number;
  topProducts: { productName: string; count: number; revenue: number }[];
  salesByHour: { hour: number; total: number }[];
}

interface SalesRow {
  date: string;
  orderCount: number;
  total: number;
  tax: number;
  discount: number;
}

export default function ReportsPage() {
  const { user } = useAuthStore();
  const currency = user?.currency ?? 'SAR';
  const today = new Date().toISOString().split('T')[0];
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [toDate, setToDate] = useState(today);

  const { data: dashboard } = useQuery<DashboardStats>({
    queryKey: ['dashboard', user?.branchId, today],
    queryFn: async () => {
      const res = await api.get(`/reports/dashboard?branchId=${user?.branchId}&date=${today}`);
      return res.data.data;
    },
  });

  const { data: salesReport } = useQuery({
    queryKey: ['sales-report', user?.branchId, fromDate, toDate],
    queryFn: async () => {
      const res = await api.get(`/reports/sales?branchId=${user?.branchId}&from=${fromDate}&to=${toDate}`);
      return res.data.data;
    },
  });

  const { data: productReport = [] } = useQuery<any[]>({
    queryKey: ['product-report', user?.branchId, fromDate, toDate],
    queryFn: async () => {
      const res = await api.get(`/reports/products?branchId=${user?.branchId}&from=${fromDate}&to=${toDate}`);
      return res.data.data;
    },
  });

  const statCards = [
    {
      label: "Today's Revenue",
      value: formatCurrency(dashboard?.totalSalesToday ?? 0, currency),
      icon: DollarSign,
      color: 'text-green-600 bg-green-50',
    },
    {
      label: 'Orders Today',
      value: String(dashboard?.orderCountToday ?? 0),
      icon: ShoppingCart,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Avg. Order Value',
      value: formatCurrency(dashboard?.averageOrderValue ?? 0, currency),
      icon: TrendingUp,
      color: 'text-primary bg-orange-50',
    },
    {
      label: 'Top Product',
      value: dashboard?.topProducts?.[0]?.productName ?? '—',
      icon: Package,
      color: 'text-purple-600 bg-purple-50',
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Reports & Analytics</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-xl border bg-white p-4">
            <div className={`inline-flex rounded-lg p-2 mb-3 ${card.color}`}>
              <card.icon className="h-5 w-5" />
            </div>
            <p className="text-sm text-gray-500">{card.label}</p>
            <p className="text-2xl font-bold mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Sales by hour chart */}
      <div className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold mb-4 text-gray-700">Sales by Hour (Today)</h2>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={dashboard?.salesByHour ?? []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="hour" tickFormatter={(h) => `${h}:00`} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v: number) => formatCurrency(v, currency)} labelFormatter={(h) => `${h}:00`} />
            <Area type="monotone" dataKey="total" stroke="#f97316" fill="#fff7ed" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Date range filter */}
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-gray-600">Date Range:</label>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-input px-3 py-1.5 text-sm"
        />
        <span className="text-gray-400">—</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-input px-3 py-1.5 text-sm"
        />
      </div>

      {/* Sales over time */}
      {salesReport?.rows?.length > 0 && (
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold mb-1 text-gray-700">Daily Revenue</h2>
          <div className="flex gap-4 text-sm text-gray-500 mb-4">
            <span>Total: <strong className="text-gray-800">{formatCurrency(salesReport.summary.totalRevenue, currency)}</strong></span>
            <span>Orders: <strong className="text-gray-800">{salesReport.summary.totalOrders}</strong></span>
            <span>Tax: <strong className="text-gray-800">{formatCurrency(salesReport.summary.totalTax, currency)}</strong></span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={salesReport.rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatCurrency(v, currency)} />
              <Bar dataKey="total" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Top products table */}
      <div className="rounded-xl border bg-white overflow-hidden">
        <div className="px-4 py-3 border-b">
          <h2 className="font-semibold text-gray-700">Top Products ({fromDate} — {toDate})</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-600">
              <th className="px-4 py-2 text-left font-medium">Product</th>
              <th className="px-4 py-2 text-left font-medium">Category</th>
              <th className="px-4 py-2 text-right font-medium">Sold</th>
              <th className="px-4 py-2 text-right font-medium">Revenue</th>
              <th className="px-4 py-2 text-right font-medium">Cost</th>
              <th className="px-4 py-2 text-right font-medium">Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {productReport.map((row: any, i: number) => (
              <tr key={i} className="hover:bg-gray-50">
                <td className="px-4 py-2 font-medium">{row.productName}</td>
                <td className="px-4 py-2 text-gray-500">{row.category}</td>
                <td className="px-4 py-2 text-right">{row.quantitySold}</td>
                <td className="px-4 py-2 text-right text-primary font-semibold">{formatCurrency(row.revenue, currency)}</td>
                <td className="px-4 py-2 text-right text-gray-500">{formatCurrency(row.cost, currency)}</td>
                <td className="px-4 py-2 text-right text-green-600 font-semibold">{formatCurrency(row.profit, currency)}</td>
              </tr>
            ))}
            {productReport.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No data for selected period</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
