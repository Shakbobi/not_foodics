import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';
import { usePosStore } from '@/store/posStore';
import { UserRole } from '@foodics/shared';

import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import PosScreen from '@/pages/pos/PosScreen';
import MenuPage from '@/pages/menu/MenuPage';
import OrdersPage from '@/pages/orders/OrdersPage';
import TablesPage from '@/pages/tables/TablesPage';
import KitchenPage from '@/pages/kitchen/KitchenPage';
import InventoryPage from '@/pages/inventory/InventoryPage';
import EmployeesPage from '@/pages/employees/EmployeesPage';
import ReportsPage from '@/pages/reports/ReportsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000, // 30s
      retry: 1,
    },
  },
});

const OWNER_MANAGER = [UserRole.OWNER, UserRole.MANAGER];
const ALL_STAFF = [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.KITCHEN];

function AppInitializer({ children }: { children: React.ReactNode }) {
  const { loadFromStorage, user } = useAuthStore();
  const { setBranchId } = usePosStore();

  useEffect(() => {
    loadFromStorage().then(() => {
      const { user } = useAuthStore.getState();
      if (user?.branchId) setBranchId(user.branchId);
    });
  }, []);

  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppInitializer>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* App shell */}
            <Route element={<ProtectedRoute allowedRoles={ALL_STAFF as string[]} />}>
              <Route element={<AppLayout />}>
                <Route index element={<Navigate to="/dashboard" replace />} />

                {/* Owner & Manager only */}
                <Route element={<ProtectedRoute allowedRoles={OWNER_MANAGER as string[]} />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/menu" element={<MenuPage />} />
                  <Route path="/inventory" element={<InventoryPage />} />
                  <Route path="/employees" element={<EmployeesPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                </Route>

                {/* Cashier + above */}
                <Route path="/pos" element={<PosScreen />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/tables" element={<TablesPage />} />

                {/* Kitchen */}
                <Route path="/kitchen" element={<KitchenPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AppInitializer>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
