import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Armchair,
  Utensils,
  ClipboardList,
  PlusCircle,
  ChefHat,
  MonitorSmartphone,
  Receipt,
  CreditCard,
  RotateCcw,
  Wallet,
  Package,
  Boxes,
  BookOpen,
  Truck,
  ShoppingCart,
  Trash2,
  CalendarClock,
  Clock,
  Banknote,
  BarChart3,
  Settings,
  FileClock,
  CheckCircle2,
  Flame,
} from 'lucide-react';

export const ROUTE_BREADCRUMBS = {
  '/dashboard': 'Dashboard',
  '/staff': 'Staff Management',
  '/roles': 'Roles & Permissions',
  '/tables': 'Tables & Floor Plan',
  '/menu': 'Menu Management',
  '/orders': 'Orders',
  '/orders/new': 'New Order',
  '/orders/my': 'My Orders',
  '/orders/active': 'Active Orders',
  '/orders/completed': 'Completed Orders',
  '/kitchen': 'Kitchen Display (KDS)',
  '/pos': 'POS Terminal',
  '/billing': 'Billing & Invoices',
  '/payments': 'Payments',
  '/refunds': 'Refunds',
  '/cash-sessions': 'Cash Sessions',
  '/inventory': 'Inventory Overview',
  '/ingredients': 'Ingredients',
  '/stock': 'Stock Levels',
  '/recipes': 'Recipes',
  '/suppliers': 'Suppliers',
  '/purchases': 'Purchase Orders',
  '/wastage': 'Wastage Log',
  '/reservations': 'Reservations',
  '/attendance': 'Attendance & Shifts',
  '/expenses': 'Expenses',
  '/reports': 'Reports & Analytics',
  '/settings': 'Restaurant Settings',
  '/audit-logs': 'Audit Logs',
  '/notifications': 'Notifications',
  '/profile': 'My Profile',
  '/change-password': 'Change Password',
  '/unauthorized': 'Access Restricted',
};

const ROLE_NAV_MAP = {
  ADMIN: [
    {
      label: 'Overview',
      items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' }],
    },
    {
      label: 'Operations',
      items: [
        { to: '/tables', label: 'Tables', icon: Armchair, permission: 'tables.view' },
        { to: '/menu', label: 'Menu', icon: Utensils, permission: 'menu.view' },
        { to: '/recipes', label: 'Recipes', icon: BookOpen, permission: 'recipes.view' },
        { to: '/orders', label: 'Orders', icon: ClipboardList, permission: 'orders.view' },
        { to: '/kitchen', label: 'Kitchen', icon: ChefHat, permission: 'kds.view' },
        { to: '/pos', label: 'POS', icon: MonitorSmartphone, permission: 'pos.view' },
        { to: '/reservations', label: 'Reservations', icon: CalendarClock, permission: 'reservations.view' },
      ],
    },
    {
      label: 'Inventory & Supply',
      items: [
        { to: '/inventory', label: 'Inventory', icon: Package, permission: 'inventory.view' },
        { to: '/suppliers', label: 'Suppliers', icon: Truck, permission: 'suppliers.view' },
        { to: '/purchases', label: 'Purchases', icon: ShoppingCart, permission: 'purchases.view' },
      ],
    },
    {
      label: 'People & Finance',
      items: [
        { to: '/staff', label: 'Staff', icon: Users, permission: 'staff.view' },
        { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck, permission: 'roles.view' },
        { to: '/attendance', label: 'Attendance', icon: Clock, permission: 'attendance.view' },
        { to: '/expenses', label: 'Expenses', icon: Banknote, permission: 'expenses.view' },
        { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.view' },
      ],
    },
    {
      label: 'System',
      items: [
        { to: '/settings', label: 'Settings', icon: Settings, permission: 'settings.view' },
        { to: '/audit-logs', label: 'Audit Logs', icon: FileClock, permission: 'audit.view' },
      ],
    },
  ],
  Waiter: [
    {
      label: 'Floor Service',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/tables', label: 'Tables', icon: Armchair, permission: 'tables.view' },
        { to: '/orders/new', label: 'New Order', icon: PlusCircle, permission: 'orders.create' },
        { to: '/orders/my', label: 'My Orders', icon: ClipboardList, permission: 'orders.view' },
        { to: '/pos', label: 'POS & Billing', icon: MonitorSmartphone, permission: 'pos.view' },
        { to: '/payments', label: 'Payments', icon: CreditCard, permission: 'payments.view' },
        { to: '/reservations', label: 'Reservations', icon: CalendarClock, permission: 'reservations.view' },
        { to: '/attendance', label: 'My Attendance', icon: Clock, permission: 'attendance.self' },
      ],
    },
  ],
  Cashier: [
    {
      label: 'POS & Billing',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/tables', label: 'Tables & Booking', icon: Armchair, permission: 'tables.view' },
        { to: '/orders/new', label: 'New Order', icon: PlusCircle, permission: 'orders.create' },
        { to: '/orders', label: 'Orders', icon: ClipboardList, permission: 'orders.view' },
        { to: '/reservations', label: 'Reservations', icon: CalendarClock, permission: 'reservations.view' },
        { to: '/pos', label: 'POS', icon: MonitorSmartphone, permission: 'pos.view' },
        { to: '/billing', label: 'Billing', icon: Receipt, permission: 'pos.view' },
        { to: '/payments', label: 'Payments', icon: CreditCard, permission: 'payments.view' },
        { to: '/refunds', label: 'Refunds', icon: RotateCcw, permission: 'payments.view' },
        { to: '/cash-sessions', label: 'Cash Sessions', icon: Wallet, permission: 'pos.view' },
        { to: '/attendance', label: 'My Attendance', icon: Clock, permission: 'attendance.self' },
      ],
    },
  ],
  CHEF: [
    {
      label: 'Kitchen Operations',
      items: [
        { to: '/kitchen', label: 'Kitchen Display', icon: ChefHat, permission: 'kds.view' },
        { to: '/orders/active', label: 'Active Orders', icon: Flame, permission: 'orders.view' },
        { to: '/orders/completed', label: 'Completed Orders', icon: CheckCircle2, permission: 'orders.view' },
        { to: '/attendance', label: 'My Attendance', icon: Clock, permission: 'attendance.self' },
      ],
    },
  ],
  'Inventory Manager': [
    {
      label: 'Stock & Procurement',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/ingredients', label: 'Ingredients', icon: Package, permission: 'inventory.view' },
        { to: '/stock', label: 'Stock', icon: Boxes, permission: 'inventory.view' },
        { to: '/recipes', label: 'Recipes', icon: BookOpen, permission: 'recipes.view' },
        { to: '/suppliers', label: 'Suppliers', icon: Truck, permission: 'suppliers.view' },
        { to: '/purchases', label: 'Purchases', icon: ShoppingCart, permission: 'purchases.view' },
        { to: '/wastage', label: 'Wastage', icon: Trash2, permission: 'inventory.view' },
      ],
    },
  ],
  Accountant: [
    {
      label: 'Finance & Compliance',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/payments', label: 'Payments', icon: CreditCard, permission: 'payments.view' },
        { to: '/expenses', label: 'Expenses', icon: Banknote, permission: 'expenses.view' },
        { to: '/purchases', label: 'Purchases', icon: ShoppingCart, permission: 'purchases.view' },
        { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.financial' },
        { to: '/audit-logs', label: 'Audit Logs', icon: FileClock, permission: 'audit.view' },
      ],
    },
  ],
  'HR Manager': [
    {
      label: 'Human Resources',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/staff', label: 'Staff', icon: Users, permission: 'staff.view' },
        { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck, permission: 'roles.view' },
        { to: '/attendance', label: 'Attendance', icon: Clock, permission: 'attendance.view' },
        { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.view' },
      ],
    },
  ],
  Receptionist: [
    {
      label: 'Front Desk',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/reservations', label: 'Reservations', icon: CalendarClock, permission: 'reservations.view' },
        { to: '/tables', label: 'Tables', icon: Armchair, permission: 'tables.view' },
      ],
    },
  ],
};

export function getNavigationForRole(roleName) {
  if (['Super Admin', 'Owner', 'Restaurant Manager'].includes(roleName)) {
    return ROLE_NAV_MAP.ADMIN;
  }
  if (['Head Chef', 'Kitchen Staff'].includes(roleName)) {
    return ROLE_NAV_MAP.CHEF;
  }
  return ROLE_NAV_MAP[roleName] || ROLE_NAV_MAP.ADMIN;
}
