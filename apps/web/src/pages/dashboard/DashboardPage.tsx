import { useNavigate } from 'react-router-dom';
import { ShoppingCart, UtensilsCrossed, Grid3x3, ChefHat, Package, Users, BarChart3, ClipboardList } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { UserRole } from '@foodics/shared';

const modules = [
  { to: '/pos', icon: ShoppingCart, label: 'Point of Sale', description: 'Take orders & process payments', color: 'bg-orange-500', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER] },
  { to: '/orders', icon: ClipboardList, label: 'Orders', description: 'View and manage all orders', color: 'bg-blue-500', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER] },
  { to: '/tables', icon: Grid3x3, label: 'Tables', description: 'Manage table status & floor plan', color: 'bg-teal-500', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER] },
  { to: '/kitchen', icon: ChefHat, label: 'Kitchen Display', description: 'Real-time kitchen order display', color: 'bg-red-500', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.KITCHEN] },
  { to: '/menu', icon: UtensilsCrossed, label: 'Menu', description: 'Manage categories, products & modifiers', color: 'bg-purple-500', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/inventory', icon: Package, label: 'Inventory', description: 'Track ingredients & stock levels', color: 'bg-green-500', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/employees', icon: Users, label: 'Employees', description: 'Manage staff, roles & shifts', color: 'bg-indigo-500', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/reports', icon: BarChart3, label: 'Reports', description: 'Sales analytics & business insights', color: 'bg-pink-500', roles: [UserRole.OWNER, UserRole.MANAGER] },
];

export default function DashboardPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const visible = modules.filter((m) => m.roles.includes(user?.role as UserRole));

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Welcome back, {user?.name?.split(' ')[0]}!</h1>
        <p className="text-gray-500 mt-1">{user?.businessName} · {new Date().toLocaleDateString('en-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {visible.map((mod) => (
          <button
            key={mod.to}
            onClick={() => navigate(mod.to)}
            className="group flex flex-col rounded-2xl bg-white border border-gray-200 p-5 text-left shadow-sm hover:shadow-md hover:border-primary transition-all"
          >
            <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${mod.color} text-white mb-4 group-hover:scale-105 transition-transform`}>
              <mod.icon className="h-6 w-6" />
            </div>
            <h2 className="font-semibold text-gray-800">{mod.label}</h2>
            <p className="text-xs text-gray-400 mt-1 leading-snug">{mod.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
