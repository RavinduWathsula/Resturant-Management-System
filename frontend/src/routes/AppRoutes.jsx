import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute } from '../components/guards/ProtectedRoute';
import { useAuth } from '../context/AuthContext';

function loadNamedPage(importer, name) {
  return lazy(() => importer().then((module) => ({ default: module[name] })));
}

function PageLoading() {
  return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" role="status" aria-busy="true">Loading page…</div>;
}

const LoginPage = loadNamedPage(() => import('../pages/auth/LoginPage'), 'LoginPage');
const ForgotPasswordPage = loadNamedPage(() => import('../pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = loadNamedPage(() => import('../pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const ChangePasswordPage = loadNamedPage(() => import('../pages/auth/ChangePasswordPage'), 'ChangePasswordPage');
const UnauthorizedPage = loadNamedPage(() => import('../pages/auth/UnauthorizedPage'), 'UnauthorizedPage');
const DashboardPage = loadNamedPage(() => import('../pages/dashboard/DashboardPage'), 'DashboardPage');
const StaffPage = loadNamedPage(() => import('../pages/staff/StaffPage'), 'StaffPage');
const RolesPage = loadNamedPage(() => import('../pages/roles/RolesPage'), 'RolesPage');
const SettingsPage = loadNamedPage(() => import('../pages/settings/SettingsPage'), 'SettingsPage');
const AuditLogsPage = loadNamedPage(() => import('../pages/audit/AuditLogsPage'), 'AuditLogsPage');
const ProfilePage = loadNamedPage(() => import('../pages/profile/ProfilePage'), 'ProfilePage');
const TablesPage = loadNamedPage(() => import('../pages/tables/TablesPage'), 'TablesPage');
const ReservationsPage = loadNamedPage(() => import('../pages/reservations/ReservationsPage'), 'ReservationsPage');
const MenuPage = loadNamedPage(() => import('../pages/menu/MenuPage'), 'MenuPage');
const RecipesPage = loadNamedPage(() => import('../pages/recipes/RecipesPage'), 'RecipesPage');
const NewOrderPage = loadNamedPage(() => import('../pages/orders/NewOrderPage'), 'NewOrderPage');
const OrdersPage = loadNamedPage(() => import('../pages/orders/OrdersPage'), 'OrdersPage');
const WaiterDashboardPage = loadNamedPage(() => import('../pages/orders/WaiterDashboardPage'), 'WaiterDashboardPage');
const KdsPage = loadNamedPage(() => import('../pages/kds/KdsPage'), 'KdsPage');
const PosPage = loadNamedPage(() => import('../pages/pos/PosPage'), 'PosPage');
const PaymentsPage = loadNamedPage(() => import('../pages/pos/PaymentsPage'), 'PaymentsPage');
const CashSessionsPage = loadNamedPage(() => import('../pages/pos/CashSessionsPage'), 'CashSessionsPage');
const InventoryPage = loadNamedPage(() => import('../pages/inventory/InventoryPage'), 'InventoryPage');
const SuppliersPage = loadNamedPage(() => import('../pages/suppliers/SuppliersPage'), 'SuppliersPage');
const PurchasesPage = loadNamedPage(() => import('../pages/purchases/PurchasesPage'), 'PurchasesPage');
const AttendancePage = loadNamedPage(() => import('../pages/attendance/AttendancePage'), 'AttendancePage');
const ExpensesPage = loadNamedPage(() => import('../pages/expenses/ExpensesPage'), 'ExpensesPage');
const ReportsPage = loadNamedPage(() => import('../pages/reports/ReportsPage'), 'ReportsPage');
const NotificationsPage = loadNamedPage(() => import('../pages/notifications/NotificationsPage'), 'NotificationsPage');
const HomePage = loadNamedPage(() => import('../pages/public/HomePage'), 'HomePage');

function RoleHomeRedirect() {
  const { defaultRoute } = useAuth();
  return <Navigate to={defaultRoute || '/dashboard'} replace />;
}

function RoleDashboardSwitch() {
  const { user } = useAuth();
  if (user?.role?.name === 'Waiter') {
    return <WaiterDashboardPage />;
  }
  return <DashboardPage />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoading />}>
      <Routes>
        {/* Public restaurant website */}
        <Route path="/" element={<HomePage />} />

        {/* Public Auth Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected Enterprise Workspace */}
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          {/* Live Connected Modules */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute permission="dashboard.view">
                <RoleDashboardSwitch />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff"
            element={
              <ProtectedRoute permission="staff.view">
                <StaffPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/roles"
            element={
              <ProtectedRoute permission="roles.view">
                <RolesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute permission="settings.view">
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <ProtectedRoute permission="audit.view">
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/profile" element={<ProfilePage />} />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute permission="notifications.view">
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Role-Protected Module Routes (Ready for Subsequent Business Phases) */}
          <Route
            path="/tables"
            element={
              <ProtectedRoute permission="tables.view">
                <TablesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/menu"
            element={
              <ProtectedRoute permission="menu.view">
                <MenuPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute permission="orders.view">
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/new"
            element={
              <ProtectedRoute permission="orders.create">
                <NewOrderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/my"
            element={
              <ProtectedRoute permission="orders.view">
                <OrdersPage mineOnly title="My Orders" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/active"
            element={
              <ProtectedRoute permission="orders.view">
                <OrdersPage defaultFilter="ACTIVE" title="Active Kitchen Orders" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/completed"
            element={
              <ProtectedRoute permission="orders.view">
                <OrdersPage defaultFilter="COMPLETED" title="Completed Orders" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kitchen"
            element={
              <ProtectedRoute permission="kds.view">
                <KdsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pos"
            element={
              <ProtectedRoute permission="pos.view">
                <PosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute permission="pos.view">
                <PosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments"
            element={
              <ProtectedRoute permission="payments.view">
                <PaymentsPage defaultTab="payments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/refunds"
            element={
              <ProtectedRoute permission="payments.view">
                <PaymentsPage defaultTab="refunds" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cash-sessions"
            element={
              <ProtectedRoute permission="pos.view">
                <CashSessionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory"
            element={
              <ProtectedRoute permission="inventory.view">
                <InventoryPage defaultTab="stock" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ingredients"
            element={
              <ProtectedRoute permission="inventory.view">
                <InventoryPage defaultTab="stock" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/stock"
            element={
              <ProtectedRoute permission="inventory.view">
                <InventoryPage defaultTab="movements" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recipes"
            element={
              <ProtectedRoute permission="recipes.view">
                <RecipesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/suppliers"
            element={
              <ProtectedRoute permission="suppliers.view">
                <SuppliersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/purchases"
            element={
              <ProtectedRoute permission="purchases.view">
                <PurchasesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wastage"
            element={
              <ProtectedRoute permission="inventory.view">
                <InventoryPage defaultTab="wastage" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reservations"
            element={
              <ProtectedRoute permission="reservations.view">
                <ReservationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/attendance"
            element={
              <ProtectedRoute permission="attendance.self">
                <AttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/expenses"
            element={
              <ProtectedRoute permission="expenses.view">
                <ExpensesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute permission="reports.view">
                <ReportsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<RoleHomeRedirect />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
