import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { settingsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, Input, LoadingSkeleton, ErrorBanner } from '../../components/ui';

export function SettingsPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await settingsApi.get();
      setForm(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load restaurant settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    try {
      const res = await settingsApi.update({
        name: form.name,
        tagline: form.tagline,
        address: form.address,
        phone: form.phone,
        email: form.email || '',
        website: form.website,
        currencyCode: form.currencyCode,
        currencySymbol: form.currencySymbol,
        taxRate: Number(form.taxRate),
        serviceChargeRate: Number(form.serviceChargeRate),
        receiptFooter: form.receiptFooter,
      });
      setForm(res.data);
      toast.success('Restaurant settings saved successfully');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Restaurant Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure business identity, billing currency, tax rates, and receipt preferences.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadSettings} />}

      {loading || !form ? (
        <Card className="p-6">
          <LoadingSkeleton rows={6} />
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
              Business Profile
            </h2>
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
                label="Phone"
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
            <Input
              label="Street Address"
              disabled={!canManage}
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
              Billing, Tax & Currency
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Input
                label="Currency Code"
                required
                disabled={!canManage}
                value={form.currencyCode || 'USD'}
                onChange={(e) => setForm({ ...form, currencyCode: e.target.value.toUpperCase() })}
              />
              <Input
                label="Currency Symbol"
                required
                disabled={!canManage}
                value={form.currencySymbol || '$'}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              />
              <Input
                label="Tax Rate (%)"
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
            <Input
              label="Receipt Footer Message"
              disabled={!canManage}
              value={form.receiptFooter || ''}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
            />
          </Card>

          {canManage && (
            <div className="flex justify-end">
              <Button type="submit" loading={saving}>
                <Save className="w-4 h-4" />
                Save Settings
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
