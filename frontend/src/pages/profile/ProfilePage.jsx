import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { Badge, Button, Card, Input } from '../../components/ui';

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const toast = useToast();

  const [phone, setPhone] = useState(user?.staffProfile?.phone || '');
  const [address, setAddress] = useState(user?.staffProfile?.address || '');
  const [emergencyContact, setEmergencyContact] = useState(
    user?.staffProfile?.emergencyContact || ''
  );
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.updateProfile({
        phone: phone.trim() || null,
        address: address.trim() || null,
        emergencyContact: emergencyContact.trim() || null,
      });
      await refreshProfile();
      toast.success('Profile contact details updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            View your role assignment, employee details, and contact information.
          </p>
        </div>
        <Link to="/change-password">
          <Button variant="secondary">
            <KeyRound className="w-4 h-4" />
            Change Password
          </Button>
        </Link>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {user?.staffProfile?.fullName || user?.email}
              </h2>
              <p className="text-xs text-slate-500">
                {user?.email} {user?.username ? `• @${user.username}` : ''}
              </p>
            </div>
          </div>
          <Badge variant="brand">{user?.role?.name}</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <p className="text-slate-400">Employee Code</p>
            <p className="font-semibold text-slate-800 mt-0.5">
              {user?.staffProfile?.employeeCode || '—'}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Department</p>
            <p className="font-semibold text-slate-800 mt-0.5">
              {user?.staffProfile?.department || '—'}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Granted Permissions</p>
            <p className="font-semibold text-slate-800 mt-0.5">
              {user?.permissions?.length || 0} active
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Contact Details</h2>
        <form onSubmit={handleSaveProfile} className="space-y-4 max-w-lg">
          <Input
            label="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+94 77 123 4567"
          />
          <Input
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Colombo, Sri Lanka"
          />
          <Input
            label="Emergency Contact"
            value={emergencyContact}
            onChange={(e) => setEmergencyContact(e.target.value)}
            placeholder="Name & phone number"
          />
          <Button type="submit" loading={saving}>
            <Save className="w-4 h-4" />
            Save Profile
          </Button>
        </form>
      </Card>
    </div>
  );
}
