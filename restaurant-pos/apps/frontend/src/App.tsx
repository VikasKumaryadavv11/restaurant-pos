import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './pages/dashboard/DashboardPage';
import {
  POSPage, OrdersPage, KitchenPage, MenuPage, TablesPage,
  CustomersPage, InventoryPage, PurchaseRegisterPage, QuickGroceryPurchasePage, EmployeesPage, ReportsPage, SettingsPage,
} from './pages/index';

export default function App() {
  return (
    <Routes>
      {/* Login is disabled: existing /login links open the dashboard. */}
      <Route path="/login" element={<Navigate to="/dashboard" replace />} />

      <Route
        path="/"
        element={<AppLayout />}
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"  element={<DashboardPage />} />
        <Route path="pos"        element={<POSPage />} />
        <Route path="orders"     element={<OrdersPage />} />
        <Route path="kitchen"    element={<KitchenPage />} />
        <Route path="menu"       element={<MenuPage />} />
        <Route path="tables"     element={<TablesPage />} />
        <Route path="customers"  element={<CustomersPage />} />
        <Route path="inventory"  element={<InventoryPage />} />
        <Route path="purchase-register" element={<PurchaseRegisterPage />} />
        <Route path="quick-grocery-purchase" element={<QuickGroceryPurchasePage />} />
        <Route path="employees"  element={<EmployeesPage />} />
        <Route path="reports"    element={<ReportsPage />} />
        <Route path="settings"   element={<SettingsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
