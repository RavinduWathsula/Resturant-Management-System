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
import { ModulePreviewPage } from '../pages/common/ModulePreviewPage';

function RoleHomeRedirect() {
  const { defaultRoute } = useAuth();
  return <Navigate to={defaultRoute || '/dashboard'} replace />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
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
          <Route path="/" element={<RoleHomeRedirect />} />

          {/* Live Connected Modules */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute permission="dashboard.view">
                <DashboardPage />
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
                <ModulePreviewPage title="Menu Management" subtitle="Configure categories, LKR pricing, portion variants, and modifiers." phase="Phase 06" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute permission="orders.view">
                <ModulePreviewPage title="Order Management" subtitle="Track dine-in, takeaway, and delivery orders in real time." phase="Phase 07" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/new"
            element={
              <ProtectedRoute permission="orders.create">
                <ModulePreviewPage title="New Order" subtitle="Create dine-in or takeaway orders and route tickets to kitchen stations." phase="Phase 07" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/my"
            element={
              <ProtectedRoute permission="orders.view">
                <ModulePreviewPage title="My Orders" subtitle="Track active tables and orders assigned to you." phase="Phase 07" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/active"
            element={
              <ProtectedRoute permission="orders.view">
                <ModulePreviewPage title="Active Kitchen Orders" subtitle="Monitor orders currently queued and preparing in the kitchen." phase="Phase 08" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/completed"
            element={
              <ProtectedRoute permission="orders.view">
                <ModulePreviewPage title="Completed Orders" subtitle="Review recently bumped and served kitchen orders." phase="Phase 08" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kitchen"
            element={
              <ProtectedRoute permission="kds.view">
                <ModulePreviewPage title="Kitchen Display System (KDS)" subtitle="Real-time station tickets, prep timers, and instant waiter readiness alerts." phase="Phase 08" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pos"
            element={
              <ProtectedRoute permission="pos.view">
                <ModulePreviewPage title="POS Terminal" subtitle="Fast touch-friendly checkout, split bills, discounts, and receipt printing." phase="Phase 09" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute permission="pos.view">
                <ModulePreviewPage title="Billing & Invoices" subtitle="Manage open bills, tax/service charge calculations, and printed receipts." phase="Phase 09" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments"
            element={
              <ProtectedRoute permission="payments.view">
                <ModulePreviewPage title="Payments" subtitle="Review Cash, Card, Bank Transfer, and LankaQR payment settlements." phase="Phase 09" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/refunds"
            element={
              <ProtectedRoute permission="payments.view">
                <ModulePreviewPage title="Refunds" subtitle="Process and audit partial or full customer payment refunds." phase="Phase 09" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cash-sessions"
            element={
              <ProtectedRoute permission="pos.view">
                <ModulePreviewPage title="Cash Drawer Sessions" subtitle="Open/close cashier shifts, record opening float, and reconcile cash variance." phase="Phase 09" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory"
            element={
              <ProtectedRoute permission="inventory.view">
                <ModulePreviewPage title="Inventory Management" subtitle="Monitor live stock levels, reorder alerts, and movement ledgers." phase="Phase 10" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ingredients"
            element={
              <ProtectedRoute permission="inventory.view">
                <ModulePreviewPage title="Ingredients Catalog" subtitle="Manage raw ingredients, units, unit costs (LKR), and reorder thresholds." phase="Phase 10" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/stock"
            element={
              <ProtectedRoute permission="inventory.view">
                <ModulePreviewPage title="Stock Levels & Adjustments" subtitle="Inspect branch stock quantities and audit stock movements." phase="Phase 10" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recipes"
            element={
              <ProtectedRoute permission="recipes.view">
                <ModulePreviewPage title="Recipe Management" subtitle="Link menu items to ingredient quantities for automated stock deduction." phase="Phase 10" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/suppliers"
            element={
              <ProtectedRoute permission="suppliers.view">
                <ModulePreviewPage title="Supplier Management" subtitle="Maintain vendor directory, payment terms, and procurement history." phase="Phase 11" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/purchases"
            element={
              <ProtectedRoute permission="purchases.view">
                <ModulePreviewPage title="Purchase Orders & Receiving" subtitle="Create POs, approve vendor orders, and record goods receipts." phase="Phase 11" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wastage"
            element={
              <ProtectedRoute permission="inventory.view">
                <ModulePreviewPage title="Wastage Tracking" subtitle="Log kitchen spoilage and calculate LKR wastage impact." phase="Phase 10" />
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
              <ProtectedRoute permission="attendance.view">
                <ModulePreviewPage title="Attendance, Shifts & Leave" subtitle="Manage staff shift rosters, clock-in/out records, and leave approvals." phase="Phase 12" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/expenses"
            element={
              <ProtectedRoute permission="expenses.view">
                <ModulePreviewPage title="Expense Management" subtitle="Track utilities, maintenance, and operational expenses in LKR." phase="Phase 12" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute permission="reports.view">
                <ModulePreviewPage title="Reports & Analytics" subtitle="Analyze revenue, top-selling dishes, food cost margins, and P&L exports." phase="Phase 13" />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<RoleHomeRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
