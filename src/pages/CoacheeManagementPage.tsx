import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { ValidationSummary } from '../components/ValidationSummary';
import { deleteCoachee, listCoachees, saveCoachee } from '../lib/firestoreService';
import type { CoacheeProfile } from '../shared/tkcSchema';

export function CoacheeManagementPage() {
  const [coachees, setCoachees] = useState<CoacheeProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [position, setPosition] = useState('Guru Besar / Pengetua');
  const [organization, setOrganization] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [listErrors, setListErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<CoacheeProfile | null>(null);

  const refresh = async () => {
    setLoading(true);
    setListErrors([]);
    try {
      setCoachees(await listCoachees());
    } catch (err) {
      setListErrors([err instanceof Error ? err.message : 'Gagal memuatkan senarai profil Coachee.']);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const openNew = () => {
    setEditingId(null);
    setName('');
    setPosition('Guru Besar');
    setOrganization('');
    setDistrict('');
    setState('');
    setPhone('');
    setEmail('');
    setErrors([]);
    setShowForm(true);
  };

  const openEdit = (c: CoacheeProfile) => {
    setEditingId(c.id);
    setName(c.name);
    setPosition(c.position);
    setOrganization(c.organization);
    setDistrict(c.district);
    setState(c.state);
    setPhone(c.phone);
    setEmail(c.email);
    setErrors([]);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: string[] = [];
    if (!name.trim()) errs.push('Nama Coachee wajib diisi.');
    if (!position.trim()) errs.push('Jawatan Coachee wajib diisi.');
    if (!organization.trim()) errs.push('Sekolah / Organisasi wajib diisi.');
    if (errs.length) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    setErrors([]);
    try {
      await saveCoachee(
        {
          name: name.trim(),
          position: position.trim(),
          organization: organization.trim(),
          district: district.trim(),
          state: state.trim(),
          phone: phone.trim(),
          email: email.trim(),
        },
        editingId || undefined
      );
      setShowForm(false);
      await refresh();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan profil Coachee.']);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setListErrors([]);
    try {
      await deleteCoachee(deleteTarget.id);
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      setListErrors([err instanceof Error ? err.message : 'Gagal memadam profil Coachee.']);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Profil Coachee' }]}
      primaryAction={{ label: 'Tambah Coachee', onClick: openNew }}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Pengurusan Profil Coachee</h1>
        <p className="text-sm text-slate-600">
          Daftar Pengetua, Guru Besar, Guru Penolong Kanan, atau pemimpin pendidikan sebagai Coachee.
        </p>
      </div>

      <ValidationSummary errors={listErrors} />

      {showForm && (
        <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Kemaskini Profil Coachee' : 'Daftar Profil Coachee Baharu'}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs text-slate-500 hover:text-slate-800">
              Tutup
            </button>
          </div>
          <ValidationSummary errors={errors} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Nama Coachee *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Jawatan *</label>
              <input value={position} onChange={(e) => setPosition(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Sekolah / Organisasi *</label>
              <input value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Daerah (PPD)</label>
              <input value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Negeri</label>
              <input value={state} onChange={(e) => setState(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">No. Telefon (untuk TKC 1)</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">E-mel</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-md">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan Profil Coachee'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Coachee</th>
                <th className="py-3 px-4">Jawatan</th>
                <th className="py-3 px-4">Sekolah / Organisasi</th>
                <th className="py-3 px-4">Daerah / Negeri</th>
                <th className="py-3 px-4">No. Telefon</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="p-6 text-center text-slate-500 text-xs">Memuatkan profil Coachee...</td></tr>
              ) : coachees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center space-y-2">
                    <p className="text-sm text-slate-700 font-medium">Tiada profil Coachee berdaftar lagi.</p>
                    <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F2744] text-white rounded-md">
                      <Plus className="w-3.5 h-3.5" /> Daftar Coachee Pertama
                    </button>
                  </td>
                </tr>
              ) : (
                coachees.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-3 px-4 text-slate-700">{c.position}</td>
                    <td className="py-3 px-4 text-slate-700">{c.organization}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{[c.district, c.state].filter(Boolean).join(', ') || '-'}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs">{c.phone || '-'}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(c)} aria-label="Sunting" className="p-1.5 text-slate-500 hover:text-[#0F2744]">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(c)} aria-label="Padam" className="p-1.5 text-slate-500 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Padam Profil Coachee?"
        description={`Adakah anda pasti mahu memadam profil Coachee "${deleteTarget?.name}"?`}
        confirmLabel="Padam"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </AppLayout>
  );
}
