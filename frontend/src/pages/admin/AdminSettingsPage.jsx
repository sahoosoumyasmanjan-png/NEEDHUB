import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Activity, Camera, CheckCircle2, KeyRound, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import api from '../../api';
import useAuth from '../../context/useAuth';
import useOdishaLocations from '../../hooks/useOdishaLocations';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
} from '../../components/admin/AdminUI';

const emptyAddress = { street: '', locality: '', city: '', district: '', state: 'Odisha', pinCode: '' };

export default function AdminSettingsPage() {
  const { user, setUser } = useAuth();
  const { districts, cities } = useOdishaLocations();

  const [profile, setProfile] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [profileRes, healthRes] = await Promise.all([
        api.get('/users/profile'),
        api.get('/health'),
      ]);
      const data = profileRes.data.data || {};
      setProfile({
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '',
        profileImage: data.profileImage || '',
        address: { ...emptyAddress, ...(data.address || {}) },
      });
      setHealth(healthRes.data);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load admin settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddressChange = (field, value) => {
    setProfile((current) => ({
      ...current,
      address: {
        ...current.address,
        [field]: value,
        ...(field === 'district' ? { city: '' } : {}),
        state: 'Odisha',
      },
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address,
      });
      const updated = data.data;
      setProfile((current) => ({
        ...current,
        name: updated.name,
        phone: updated.phone,
        address: { ...emptyAddress, ...(updated.address || {}) },
      }));
      setUser((current) => ({
        ...current,
        name: updated.name,
        phone: updated.phone,
        address: updated.address,
      }));
      toast.success('Admin profile saved');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await api.post('/users/profile/image', formData);
      const profileImage = data.data?.profileImage || '';
      setProfile((current) => ({ ...current, profileImage }));
      setUser((current) => ({ ...current, profileImage }));
      toast.success('Profile photo updated');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to upload photo');
    } finally {
      setUploadingPhoto(false);
      event.target.value = '';
    }
  };

  const checkHealth = async () => {
    try {
      const { data } = await api.get('/health');
      setHealth(data);
      toast.success('System health refreshed');
    } catch {
      setHealth({ status: 'degraded', database: 'disconnected' });
      toast.error('Unable to reach backend API');
    }
  };

  if (loading) return <AdminLoadingState message="Loading admin settings…" />;
  if (error || !profile) return <AdminErrorState message={error} onRetry={() => { setLoading(true); loadData(); }} />;

  const districtCities = cities.filter((city) => city.district === profile.address.district);

  return (
    <div>
      <AdminPageHeader
        kicker="Account & System"
        title="Settings"
        subtitle="Manage your administrator profile, security options, and live platform health."
      />

      <div className="adm-grid-main-side">
        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Administrator Profile</h2>
              <span>Changes are saved directly to your NEEDHUB account</span>
            </div>
          </div>
          <form className="adm-card-pad" style={{ display: 'grid', gap: 18 }} onSubmit={handleSave}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <span className="adm-avatar is-lg">
                {profile.profileImage ? <img src={profile.profileImage} alt="" /> : (profile.name?.[0] || 'A').toUpperCase()}
              </span>
              <div>
                <strong>{profile.name}</strong>
                <small style={{ display: 'block', color: '#6b7893' }}>{profile.email}</small>
              </div>
              <label className="adm-btn adm-btn-soft" style={{ marginLeft: 'auto' }}>
                <Camera size={14} /> {uploadingPhoto ? 'Uploading…' : 'Change Photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePhotoUpload} disabled={uploadingPhoto} />
              </label>
            </div>

            <div className="adm-form-grid">
              <label className="adm-field">
                <span>Full Name</span>
                <input className="adm-input" required maxLength={80} value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} />
              </label>
              <label className="adm-field">
                <span>Email Address</span>
                <input className="adm-input" type="email" disabled value={profile.email} style={{ background: '#f5f7fc', color: '#6b7893' }} />
              </label>
              <label className="adm-field">
                <span>Phone Number</span>
                <input className="adm-input" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} placeholder="10-digit mobile number" />
              </label>
              <label className="adm-field">
                <span>Street / Building</span>
                <input className="adm-input" maxLength={160} value={profile.address.street} onChange={(e) => handleAddressChange('street', e.target.value)} />
              </label>
              <label className="adm-field">
                <span>District (Odisha)</span>
                <select className="adm-select" value={profile.address.district} onChange={(e) => handleAddressChange('district', e.target.value)}>
                  <option value="">Select district</option>
                  {districts.map((dist) => <option key={dist.name} value={dist.name}>{dist.name}</option>)}
                </select>
              </label>
              <label className="adm-field">
                <span>City / Town</span>
                <select className="adm-select" value={profile.address.city} disabled={!profile.address.district} onChange={(e) => handleAddressChange('city', e.target.value)}>
                  <option value="">Select city</option>
                  {districtCities.map((city) => <option key={city.name} value={city.name}>{city.name}</option>)}
                </select>
              </label>
              <label className="adm-field">
                <span>Locality</span>
                <input className="adm-input" maxLength={120} value={profile.address.locality} onChange={(e) => handleAddressChange('locality', e.target.value)} />
              </label>
              <label className="adm-field">
                <span>PIN Code</span>
                <input className="adm-input" inputMode="numeric" maxLength={6} value={profile.address.pinCode} onChange={(e) => handleAddressChange('pinCode', e.target.value)} placeholder="e.g. 751001" />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>

        <div style={{ display: 'grid', gap: 18, alignContent: 'start' }}>
          <section className="adm-card" style={{ marginBottom: 0 }}>
            <div className="adm-card-header">
              <h2>Security &amp; Access</h2>
              <ShieldCheck size={18} color="#426cf5" aria-hidden="true" />
            </div>
            <div className="adm-card-pad" style={{ display: 'grid', gap: 12 }}>
              <div className="adm-detail-item">
                <small>Account Role</small>
                <div style={{ marginTop: 4 }}><AdminStatusBadge status={user?.role || 'admin'} label="Administrator" /></div>
              </div>
              <div className="adm-detail-item">
                <small>Session Method</small>
                <span>HTTP-only secure cookie (JWT)</span>
              </div>
              <Link to="/forgot-password" className="adm-btn adm-btn-soft">
                <KeyRound size={15} /> Reset Password
              </Link>
            </div>
          </section>

          <section className="adm-card" style={{ marginBottom: 0 }}>
            <div className="adm-card-header">
              <h2>System Health</h2>
              <button type="button" className="adm-btn adm-btn-soft" onClick={checkHealth}>
                <RefreshCw size={13} /> Check
              </button>
            </div>
            <div className="adm-card-pad" style={{ display: 'grid', gap: 12 }}>
              <div className="adm-detail-item">
                <small>API Status</small>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4 }}>
                  <Activity size={15} color={health?.status === 'ok' ? '#10a372' : '#e11d48'} />
                  <AdminStatusBadge status={health?.status === 'ok' ? 'active' : 'failed'} label={health?.status || 'unknown'} />
                </div>
              </div>
              <div className="adm-detail-item">
                <small>MongoDB Connection</small>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4 }}>
                  <CheckCircle2 size={15} color={health?.database === 'connected' ? '#10a372' : '#e11d48'} />
                  <AdminStatusBadge status={health?.database === 'connected' ? 'active' : 'failed'} label={health?.database || 'unknown'} />
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
