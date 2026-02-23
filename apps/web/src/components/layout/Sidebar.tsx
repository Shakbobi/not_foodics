import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  UtensilsCrossed,
  ClipboardList,
  Grid3x3,
  ChefHat,
  Package,
  Users,
  BarChart3,
  LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { UserRole } from '@foodics/shared';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/pos', icon: ShoppingCart, label: 'POS', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER] },
  { to: '/orders', icon: ClipboardList, label: 'Orders', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER] },
  { to: '/tables', icon: Grid3x3, label: 'Tables', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER] },
  { to: '/kitchen', icon: ChefHat, label: 'Kitchen', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.KITCHEN] },
  { to: '/menu', icon: UtensilsCrossed, label: 'Menu', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/inventory', icon: Package, label: 'Inventory', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/employees', icon: Users, label: 'Employees', roles: [UserRole.OWNER, UserRole.MANAGER] },
  { to: '/reports', icon: BarChart3, label: 'Reports', roles: [UserRole.OWNER, UserRole.MANAGER] },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();

  const visibleItems = navItems.filter((item) =>
    item.roles.includes(user?.role as UserRole),
  );

  return (
    <aside className="flex h-screen w-56 flex-col bg-gray-900 text-white">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-5 border-b border-gray-700">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white font-bold text-sm">
          F
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Foodics</p>
          <p className="text-xs text-gray-400 truncate max-w-[100px]">{user?.businessName}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2">
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 mb-1 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white',
              )
            }
          >
            <item.icon className="h-4 w-4 flex-shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* User info + logout */}
      <div className="border-t border-gray-700 p-4">
        <div className="mb-2">
          <p className="text-sm font-medium truncate">{user?.name}</p>
          <p className="text-xs text-gray-400 capitalize">{user?.role.toLowerCase()}</p>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}
