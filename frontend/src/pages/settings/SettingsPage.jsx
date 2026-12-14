import { useCallback, useEffect, useState } from 'react';
import { Bell, Building2, ChefHat, Receipt, Save, Sliders, Upload } from 'lucide-react';
import { settingsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, ErrorBanner, Input, LoadingSkeleton, PageHeader, Select } from '../../components/ui';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

const TABS = [
  { key: 'profile', label: 'Restaurant Profile', icon: Building2 },
  { key: 'billing', label: 'Billing & Receipts', icon: Receipt },
  { key: 'operations', label: 'Kitchen & Operations', icon: ChefHat },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'preferences', label: 'My Preferences', icon: Sliders },
];

export function SettingsPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [activeTab, setActiveTab] = useState('profile');
  const [form, setForm] = useState(null);
  const [prefs, setPrefs] = useState({
    compactTables: false,
    soundAlerts: true,
    desktopToasts: true,
    defaultLandingPage: '/dashboard',
  });
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [settingsRes, prefsRes] = await Promise.all([
        settingsApi.get(),
        settingsApi.getPreferences().catch(() => ({ data: null })),
      ]);
      setForm(settingsRes.data);
      if (prefsRes?.data) setPrefs(prefsRes.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load restaurant settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSaveSystemSettings = async (e) => {
    e.preventDefault();
    if (!canManage || !form) return;
    setSaving(true);
    try {
      const res = await settingsApi.update({
        name: form.name,
        tagline: form.tagline,
        logoUrl: form.logoUrl,
        ...(logoDataUrl ? { logoDataUrl } : {}),
        address: form.address,
        phone: form.phone,
        email: form.email || '',
        website: form.website,
        timezone: form.timezone || 'Asia/Colombo',
        currencyCode: form.currencyCode || 'LKR',
        currencySymbol: form.currencySymbol || 'Rs.',
        taxRate: Number(form.taxRate),
        serviceChargeRate: Number(form.serviceChargeRate),
        stockConsumptionTrigger: form.stockConsumptionTrigger || 'CONFIRMED',
        orderNumberPrefix: form.orderNumberPrefix || 'ORD',
        receiptNumberPrefix: form.receiptNumberPrefix || 'RCP',
        receiptHeader: form.receiptHeader || '',
        receiptFooter: form.receiptFooter || '',
        defaultReservationDuration: Number(form.defaultReservationDuration || 90),
        kitchenStationsJson: form.kitchenStationsJson,
        notificationSettingsJson: form.notificationSettingsJson,
      });
      setForm(res.data);
      setLogoDataUrl('');
      toast.success('System settings saved and audited.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await settingsApi.updatePreferences(prefs);
      setPrefs(res.data);
      toast.success('Personal user preferences saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleStation = (key) => {
    if (!canManage || !form?.kitchenStationsJson?.stations) return;
    setForm((prev) => ({
      ...prev,
      kitchenStationsJson: {
        ...prev.kitchenStationsJson,
        stations: prev.kitchenStationsJson.stations.map((s) =>
          s.key === key ? { ...s, enabled: !s.enabled } : s
        ),
      },
    }));
  };

  const updateStationDelay = (key, minutes) => {
    if (!canManage || !form?.kitchenStationsJson?.stations) return;
    setForm((prev) => ({
      ...prev,
      kitchenStationsJson: {
        ...prev.kitchenStationsJson,
        stations: prev.kitchenStationsJson.stations.map((s) =>
          s.key === key ? { ...s, delayThresholdMin: Number(minutes) || 15 } : s
        ),
      },
    }));
  };

  const toggleNotifType = (typeKey) => {
    if (!canManage || !form?.notificationSettingsJson) return;
    setForm((prev) => ({
      ...prev,
      notificationSettingsJson: {
        ...prev.notificationSettingsJson,
        enabledTypes: {
          ...(prev.notificationSettingsJson.enabledTypes || {}),
          [typeKey]: !(prev.notificationSettingsJson.enabledTypes?.[typeKey] ?? true),
        },
      },
    }));
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="System Settings"
        subtitle="Configure restaurant profile, logo, LKR tax/service charge, receipts, order numbering, reservations, KDS stations, and notifications."
      />

      {error && <ErrorBanner message={error} onRetry={loadSettings} />}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                activeTab === t.key
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading || !form ? (
        <Card className="p-6">
          <LoadingSkeleton rows={6} />
        </Card>
      ) : activeTab === 'preferences' ? (
        <form onSubmit={handleSavePreferences} className="space-y-4">
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              Personal User Preferences
            </h2>
            <div className="space-y-3 text-sm text-slate-700">
              <label className="flex items-center justify-between gap-4">
                <span>Compact Data Tables</span>
                <input
                  type="checkbox"
                  checked={!!prefs.compactTables}
                  onChange={(e) => setPrefs((p) => ({ ...p, compactTables: e.target.checked }))}
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Sound Alerts for New Orders &amp; Kitchen Ready</span>
                <input
                  type="checkbox"
                  checked={!!prefs.soundAlerts}
                  onChange={(e) => setPrefs((p) => ({ ...p, soundAlerts: e.target.checked }))}
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Real-time Toast Notifications</span>
                <input
                  type="checkbox"
                  checked={!!prefs.desktopToasts}
                  onChange={(e) => setPrefs((p) => ({ ...p, desktopToasts: e.target.checked }))}
                />
              </label>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                <Save className="w-4 h-4" /> Save My Preferences
              </Button>
            </div>
          </Card>
        </form>
      ) : (
        <form onSubmit={handleSaveSystemSettings} className="space-y-6">
          {activeTab === 'profile' && (
            <Card className="p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
                Restaurant Identity &amp; Logo
              </h2>
              <div className="flex flex-wrap items-center gap-4">
                {(logoDataUrl || form.logoUrl) && (
                  <img
                    src={logoDataUrl || `${API_ORIGIN}${form.logoUrl}`}
                    alt="Restaurant logo"
                    className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                  />
                )}
                {canManage && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-4 w-4" />
                    Upload Restaurant Logo
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleLogoUpload} />
                  </label>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Restaurant Name"
                  required
                  disabled={!canManage}
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <Input
                  label="Tagline"
                  disabled={!canManage}
                  value={form.tagline || ''}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Phone Number"
                  disabled={!canManage}
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
                <Input
                  label="Business Email"
                  type="email"
                  disabled={!canManage}
                  value={form.email || ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Address"
                  disabled={!canManage}
                  value={form.address || ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
                <Input
                  label="Time Zone"
                  disabled={!canManage}
                  value={form.timezone || 'Asia/Colombo'}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                />
              </div>
            </Card>
          )}

          {activeTab === 'billing' && (
            <Card className="p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
                Currency, Tax, Service Charge, Numbering &amp; Receipts
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Input
                  label="Currency Code"
                  required
                  disabled={!canManage}
                  value={form.currencyCode || 'LKR'}
                  onChange={(e) => setForm({ ...form, currencyCode: e.target.value.toUpperCase() })}
                />
                <Input
                  label="Currency Symbol"
                  required
                  disabled={!canManage}
                  value={form.currencySymbol || 'Rs.'}
                  onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                />
                <Input
                  label="Tax / VAT (%)"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  required
                  disabled={!canManage}
                  value={form.taxRate ?? 0}
                  onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                />
                <Input
                  label="Service Charge (%)"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  required
                  disabled={!canManage}
                  value={form.serviceChargeRate ?? 0}
                  onChange={(e) => setForm({ ...form, serviceChargeRate: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Order Number Prefix"
                  disabled={!canManage}
                  value={form.orderNumberPrefix || 'ORD'}
                  onChange={(e) => setForm({ ...form, orderNumberPrefix: e.target.value.toUpperCase() })}
                />
                <Input
                  label="Receipt Number Prefix"
                  disabled={!canManage}
                  value={form.receiptNumberPrefix || 'RCP'}
                  onChange={(e) => setForm({ ...form, receiptNumberPrefix: e.target.value.toUpperCase() })}
                />
              </div>
              <Input
                label="Receipt Header"
                disabled={!canManage}
                value={form.receiptHeader || ''}
                onChange={(e) => setForm({ ...form, receiptHeader: e.target.value })}
              />
              <Input
                label="Receipt Footer Message"
                disabled={!canManage}
                value={form.receiptFooter || ''}
                onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              />
            </Card>
          )}

          {activeTab === 'operations' && (
            <Card className="p-6 space-y-5">
              <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
                Reservation Duration, Inventory Trigger &amp; Kitchen Stations
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Default Reservation Duration (minutes)"
                  type="number"
                  min="30"
                  max="480"
                  disabled={!canManage}
                  value={form.defaultReservationDuration || 90}
                  onChange={(e) => setForm({ ...form, defaultReservationDuration: e.target.value })}
                />
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Automatic Stock Deduction Trigger
                  </label>
                  <Select
                    disabled={!canManage}
                    value={form.stockConsumptionTrigger || 'CONFIRMED'}
                    onChange={(e) => setForm({ ...form, stockConsumptionTrigger: e.target.value })}
                  >
                    <option value="CONFIRMED">Order Confirmed</option>
                    <option value="PREPARING">Kitchen Preparing</option>
                    <option value="READY">Order Ready</option>
                    <option value="COMPLETED">Order Completed</option>
                  </Select>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Kitchen Display Stations &amp; Delay Thresholds
                </p>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {(form.kitchenStationsJson?.stations || []).map((st) => (
                    <div key={st.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <label className="inline-flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={!!st.enabled}
                          onChange={() => toggleStation(st.key)}
                        />
                        {st.label}
                      </label>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>Delay alert (min):</span>
                        <input
                          type="number"
                          min="5"
                          max="120"
                          disabled={!canManage}
                          value={st.delayThresholdMin || 20}
                          onChange={(e) => updateStationDelay(st.key, e.target.value)}
                          className="w-16 rounded border border-slate-200 px-2 py-1 text-center text-slate-800"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card className="p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
                Real-Time Notification Triggers
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(form.notificationSettingsJson?.enabledTypes || {}).map(([key, enabled]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700"
                  >
                    <span>{key.replace(/_/g, ' ')}</span>
                    <input
                      type="checkbox"
                      disabled={!canManage || key === 'MANAGER_ANNOUNCEMENT'}
                      checked={!!enabled}
                      onChange={() => toggleNotifType(key)}
                    />
                  </label>
                ))}
              </div>
            </Card>
          )}

          {canManage && (
            <div className="flex justify-end">
              <Button type="submit" loading={saving}>
                <Save className="w-4 h-4" />
                Save System Settings
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
