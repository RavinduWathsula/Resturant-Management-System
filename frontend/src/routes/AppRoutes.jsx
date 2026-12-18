import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute } from '../components/guards/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { LoginPage } from '../pages/auth/LoginPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { ChangePasswordPage } from '../pages/auth/ChangePasswordPage';
import { UnauthorizedPage } from '../pages/auth/UnauthorizedPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { StaffPage } from '../pages/staff/StaffPage';
import { RolesPage } from '../pages/roles/RolesPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { AuditLogsPage } from '../pages/audit/AuditLogsPage';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { TablesPage } from '../pages/tables/TablesPage';
import { ReservationsPage } from '../pages/reservations/ReservationsPage';
import { MenuPage } from '../pages/menu/MenuPage';
import { RecipesPage } from '../pages/recipes/RecipesPage';
import { NewOrderPage } from '../pages/orders/NewOrderPage';
import { OrdersPage } from '../pages/orders/OrdersPage';
import { WaiterDashboardPage } from '../pages/orders/WaiterDashboardPage';
import { KdsPage } from '../pages/kds/KdsPage';
import { PosPage } from '../pages/pos/PosPage';
import { PaymentsPage } from '../pages/pos/PaymentsPage';
import { CashSessionsPage } from '../pages/pos/CashSessionsPage';
import { InventoryPage } from '../pages/inventory/InventoryPage';
import { SuppliersPage } from '../pages/suppliers/SuppliersPage';
import { PurchasesPage } from '../pages/purchases/PurchasesPage';
import { AttendancePage } from '../pages/attendance/AttendancePage';
import { ExpensesPage } from '../pages/expenses/ExpensesPage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';
import { HomePage } from '../pages/public/HomePage';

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
    </BrowserRouter>
  );
}
