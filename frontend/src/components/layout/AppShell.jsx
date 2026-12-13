import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  LogOut,
  Menu,
  X,
  UserCircle,
  KeyRound,
  Wifi,
  WifiOff,
  Bell,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { getNavigationForRole, ROUTE_BREADCRUMBS } from '../../config/navigation';
import { Badge, Dropdown } from '../ui';

const INITIAL_NOTIFICATIONS = [
  {
    id: 1,
    title: 'RBAC & Audit Security Active',
    message: 'All protected routes verify permissions on both client and server.',
    time: 'Just now',
    unread: true,
  },
  {
    id: 2,
    title: 'Colombo Flagship Branch Ready',
    message: 'Timezone set to Asia/Colombo and currency formatted in LKR (Rs.).',
    time: 'Today',
    unread: true,
  },
];

export function AppShell() {
  const { user, logout, hasPermission, defaultRoute } = useAuth();
  const { connected } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const notifRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleLogout = async () => {
    await logout();
    toast.info('You have been signed out.');
    navigate('/login', { replace: true });
  };

  const displayName = user?.staffProfile?.fullName || user?.email || 'Staff Member';
  const roleName = user?.role?.name || 'Staff';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navSections = useMemo(() => {
    const sections = getNavigationForRole(roleName);
    return sections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => hasPermission(item.permission)),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [roleName, hasPermission]);

  const currentBreadcrumb = ROUTE_BREADCRUMBS[location.pathname] || 'Workspace';

  const profileMenuItems = [
    { label: 'My Profile', icon: UserCircle, onClick: () => navigate('/profile') },
    { label: 'Change Password', icon: KeyRound, onClick: () => navigate('/change-password') },
    { divider: true },
    { label: 'Sign Out', icon: LogOut, danger: true, onClick: handleLogout },
  ];

  const renderNav = (isCompact = false) => (
    <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
      {navSections.map((section) => (
        <div key={section.label}>
          {!isCompact && (
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {section.label}
            </p>
          )}
          <div className="space-y-1">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={isCompact ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center ${
                      isCompact ? 'justify-center px-2' : 'gap-3 px-3'
                    } py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-slate-900 text-white flex flex-col transition-all duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Brand Logo Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800 shrink-0">
          <Link to={defaultRoute} className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center shadow-sm shrink-0">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-tight text-white leading-none truncate">
                  Ceylon Spice
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">RestroCore RMS</p>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {renderNav(collapsed)}

        {/* Sidebar Collapse Toggle (Desktop) */}
        <div className="hidden lg:flex items-center justify-between px-3 py-3 border-t border-slate-800">
          {!collapsed && (
            <span className="text-[11px] text-slate-400 truncate px-2">Colombo Flagship</span>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 mx-auto lg:mx-0"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 flex items-center justify-between px-4 lg:px-8 gap-4">
          {/* Left: Mobile Trigger + Breadcrumb Navigation */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
              <Link
                to={defaultRoute}
                className="text-slate-400 hover:text-slate-700 font-medium hidden sm:inline"
              >
                RestroCore
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline shrink-0" />
              <span className="font-semibold text-slate-900 truncate">{currentBreadcrumb}</span>
            </nav>
          </div>

          {/* Right: Live Status, Notifications Dropdown, User Profile Menu */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
              title={connected ? 'Real-time Socket.IO connected' : 'Real-time socket offline'}
            >
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{connected ? 'Live' : 'Offline'}</span>
            </div>

            {/* Notification Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-lg z-50 overflow-hidden animate-rms-fade">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                    <span className="text-xs font-semibold text-slate-900">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:text-brand-700"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-3 text-xs ${n.unread ? 'bg-brand-50/30' : 'bg-white'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <span className="text-[10px] text-slate-400 shrink-0">{n.time}</span>
                        </div>
                        <p className="text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <Dropdown
              align="right"
              width="w-60"
              header={
                <div>
                  <p className="text-xs font-semibold text-slate-900 truncate">{displayName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                  <div className="mt-1.5">
                    <Badge variant="brand">{roleName}</Badge>
                  </div>
                </div>
              }
              items={profileMenuItems}
              trigger={
                <div className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
                  <div className="w-7 h-7 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">
                    {initials}
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <p className="text-xs font-semibold text-slate-900 max-w-[120px] truncate">
                      {displayName}
                    </p>
                    <p className="text-[10px] text-slate-500">{roleName}</p>
                  </div>
                </div>
              }
            />
          </div>
        </header>

        {/* Responsive Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
