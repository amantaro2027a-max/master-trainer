import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import { updateUserProfileSettings } from '../lib/firestoreService';

export function SettingsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [organization, setOrganization] = useState(profile?.organization || '');
  const [preferredModel, setPreferredModel] = useState(
    profile?.preferredModel || 'gemini-4-hydrogen'
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setOrganization(profile.organization);
      setPreferredModel(profile.preferredModel || 'gemini-4-hydrogen');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErrors([]);
    try {
      await updateUserProfileSettings({
        displayName: displayName.trim() || 'Pengguna TKC',
        organization: organization.trim(),
        preferredModel,
      });
      await refreshProfile();
      setMsg('Tetapan akaun dan model AI berjaya dikemas kini.');
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan tetapan akaun.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Tetapan' }]}>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Tetapan Sistem & Akaun</h1>
        <p className="text-sm text-slate-600">
          Kemas kini maklumat organisasi pengguna dan pilihan model Gemini AI pelayan.
        </p>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl space-y-5">
        <ValidationSummary errors={errors} />
        {msg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-md px-4 py-2.5">
            {msg}
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">E-mel Akaun</label>
          <input
            type="text"
            readOnly
            value={user?.email || ''}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-600"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Nama Paparan</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Organisasi / IAB / JPN / PPD / Sekolah</label>
          <input
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">
            Konfigurasi Model Gemini AI (Pelayan)
          </label>
          <select
            value={preferredModel}
            onChange={(e) => setPreferredModel(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          >
            <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Disyorkan – Pantas & Seimbang)</option>
            <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Ringan)</option>
          </select>
          <p className="text-[11px] text-slate-500">
            Semua panggilan AI diproses secara selamat di bahagian pelayan menggunakan kunci rahsia pelayan.
          </p>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Tetapan'}</span>
          </button>
        </div>
      </form>
    </AppLayout>
  );
}
