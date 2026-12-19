import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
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
  Clock3,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { getNavigationForRole, ROUTE_BREADCRUMBS } from '../../config/navigation';
import { notificationsApi } from '../../api/endpoints';
import { formatDateTime } from '../../utils/formatters';
import { Badge, Dropdown } from '../ui';

export function AppShell() {
  const { user, logout, hasPermission, defaultRoute } = useAuth();
  const { socket, connected } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifError, setNotifError] = useState('');
  const [colomboDateTime, setColomboDateTime] = useState(() => new Date());
  const notifRef = useRef(null);

  useEffect(() => {
    const timer = window.setInterval(() => setColomboDateTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const originalTitle = document.title;
    const originalThemeColor = themeColor?.content;
    document.title = 'RestroCore RMS — Enterprise Restaurant Management';
    if (themeColor) themeColor.content = '#0f172a';
    return () => {
      document.title = originalTitle;
      if (themeColor && originalThemeColor) themeColor.content = originalThemeColor;
    };
  }, []);

  const colomboDate = new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo', month: 'short', day: '2-digit', year: 'numeric',
  }).format(colomboDateTime);
  const colomboTime = new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  }).format(colomboDateTime);

  useEffect(() => {
    if (!user?.id || !hasPermission('notifications.view')) return undefined;
    let active = true;
    setNotifError('');
    notificationsApi
      .list({ limit: 15 })
      .then((res) => {
        if (!active) return;
        setNotifications(res.data?.items || []);
        setUnreadCount(res.data?.unreadCount || 0);
      })
      .catch((err) => {
        if (!active) return;
        setNotifError(err?.response?.data?.message || 'Unable to load notifications.');
      });
    return () => {
      active = false;
    };
  }, [user?.id, hasPermission]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNewNotif = (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 20));
      setUnreadCount((c) => c + 1);
      toast.info(notif.title);
    };
    socket.on('notification:new', onNewNotif);
    return () => {
      socket.off('notification:new', onNewNotif);
    };
  }, [socket, toast]);

  useEffect(() => {
    const onOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const markOneRead = async (notif) => {
    if (!notif.isRead) {
      try {
        await notificationsApi.markRead(notif.id);
        setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Could not mark notification as read.');
      }
    }
    if (notif.linkUrl) {
      setNotifOpen(false);
      navigate(notif.linkUrl);
    }
  };

  const markAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not mark all notifications as read.');
    }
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
    <nav className="min-h-0 flex-1 px-3 py-4 space-y-5 overflow-y-auto overscroll-y-contain">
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
                    } py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm shadow-brand-950/40'
                        : 'text-slate-300/90 hover:bg-slate-800/80 hover:text-white'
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
    <div className="min-h-screen flex bg-[#f6f7f9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 h-screen bg-[#0b1120] text-white flex flex-col border-r border-slate-800/70 transition-all duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Brand Logo Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80 shrink-0">
          <Link to={defaultRoute} className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center shadow-sm shadow-brand-950/40 shrink-0">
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
        <div className="shrink-0 border-t border-slate-800 px-3 py-3">
          <button
            type="button"
            onClick={handleLogout}
            className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3'} py-2.5 rounded-xl text-[13px] font-medium text-slate-300/90 hover:bg-slate-800/80 hover:text-white transition-colors`}
            title="Sign out"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>

          <div className="hidden lg:flex items-center justify-between pt-2">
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
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 flex items-center justify-between px-4 lg:px-8 gap-4">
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
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500" title="Asia/Colombo">
              <Clock3 className="w-3.5 h-3.5" />
              <span>{colomboDate}</span>
              <span className="font-semibold tabular-nums text-slate-700">{colomboTime}</span>
            </div>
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
                className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                aria-haspopup="menu"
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
                    {notifError ? (
                      <p className="px-4 py-5 text-center text-xs text-rose-600">{notifError}</p>
                    ) : notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        You are all caught up.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markOneRead(n)}
                          className={`w-full text-left px-4 py-3 text-xs transition hover:bg-slate-50 ${
                            !n.isRead ? 'bg-brand-50/40' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900 truncate">{n.title}</p>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1 leading-relaxed line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2 text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-semibold text-brand-600 hover:underline"
                    >
                      View all notification history
                    </Link>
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
        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500" role="status" aria-busy="true">Loading workspace…</div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
