import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, Megaphone } from 'lucide-react';
import { notificationsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { Badge, Button, Card, EmptyState, Input, LoadingSkeleton, Modal, PageHeader, Select } from '../../components/ui';

const NOTIFICATION_TYPE_OPTIONS = [
  'NEW_ORDER',
  'ORDER_ACCEPTED',
  'FOOD_READY',
  'ORDER_DELAYED',
  'RESERVATION_RECEIVED',
  'RESERVATION_CANCELLED',
  'LOW_INVENTORY',
  'PURCHASE_RECEIVED',
  'SHIFT_REMINDER',
  'LEAVE_APPROVAL',
  'LEAVE_REJECTION',
  'MANAGER_ANNOUNCEMENT',
];

const ROLE_OPTIONS = [
  'Restaurant Manager',
  'Cashier',
  'Waiter',
  'Head Chef',
  'Kitchen Staff',
  'Inventory Manager',
  'Accountant',
  'HR Manager',
  'Receptionist',
];

export function NotificationsPage() {
  const { hasPermission } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const canAnnounce = hasPermission('settings.manage') || hasPermission('staff.manage');

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [announceOpen, setAnnounceOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [announceForm, setAnnounceForm] = useState({
    title: '',
    message: '',
    targetRoles: [],
  });

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationsApi.list({
        limit: 50,
        ...(typeFilter ? { type: typeFilter } : {}),
        ...(unreadOnly ? { unreadOnly: 'true' } : {}),
      });
      setItems(res.data?.items || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      toast.error('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, unreadOnly, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => loadNotifications();
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationsApi.markRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      toast.error('Could not mark notification as read.');
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch {
      toast.error('Failed to update notifications.');
    }
  };

  const toggleRole = (role) => {
    setAnnounceForm((prev) => ({
      ...prev,
      targetRoles: prev.targetRoles.includes(role)
        ? prev.targetRoles.filter((r) => r !== role)
        : [...prev.targetRoles, role],
    }));
  };

  const handleAnnounce = async (e) => {
    e.preventDefault();
    if (!announceForm.title.trim() || !announceForm.message.trim()) return;
    setSending(true);
    try {
      await notificationsApi.announce(announceForm);
      toast.success('Announcement broadcast in real time.');
      setAnnounceForm({ title: '', message: '', targetRoles: [] });
      setAnnounceOpen(false);
      loadNotifications();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send announcement.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications Center"
        subtitle={`Real-time operational alerts and role-based announcements (${unreadCount} unread).`}
        actions={
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button variant="secondary" onClick={handleMarkAll}>
                <CheckCheck className="h-4 w-4" /> Mark All Read
              </Button>
            )}
            {canAnnounce && (
              <Button onClick={() => setAnnounceOpen(true)}>
                <Megaphone className="h-4 w-4" /> Send Announcement
              </Button>
            )}
          </div>
        }
      />

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-56">
          <option value="">All Notification Types</option>
          {NOTIFICATION_TYPE_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t.replace(/_/g, ' ')}
            </option>
          ))}
        </Select>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="rounded border-slate-300"
          />
          Unread only
        </label>
      </Card>

      <Card className="divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications found"
            description="Real-time order, kitchen, inventory, reservation, and shift alerts will appear here."
          />
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 p-4 ${!n.isRead ? 'bg-brand-50/30' : 'bg-white'}`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={!n.isRead ? 'brand' : 'neutral'}>{n.type.replace(/_/g, ' ')}</Badge>
                  <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                  <span className="text-xs text-slate-400">{formatDateTime(n.createdAt)}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
              </div>
              {!n.isRead && (
                <Button size="sm" variant="secondary" onClick={() => handleMarkRead(n.id)}>
                  <Check className="h-3.5 w-3.5" /> Read
                </Button>
              )}
            </div>
          ))
        )}
      </Card>

      <Modal open={announceOpen} onClose={() => setAnnounceOpen(false)} title="Broadcast Manager Announcement">
        <form onSubmit={handleAnnounce} className="space-y-4">
          <Input
            label="Announcement Title"
            required
            placeholder="e.g., Dinner Rush Prep Briefing"
            value={announceForm.title}
            onChange={(e) => setAnnounceForm((f) => ({ ...f, title: e.target.value }))}
          />
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Message *</label>
            <textarea
              rows={3}
              required
              value={announceForm.message}
              onChange={(e) => setAnnounceForm((f) => ({ ...f, message: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 p-2.5 text-sm focus:border-brand-500 focus:outline-none"
              placeholder="Write your announcement to staff..."
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-700">
              Target Roles (leave empty to notify all roles)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleRole(role)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    announceForm.targetRoles.includes(role)
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAnnounceOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={sending}>
              Broadcast Now
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
