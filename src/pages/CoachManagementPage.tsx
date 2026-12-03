import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { ValidationSummary } from '../components/ValidationSummary';
import { deleteCoach, listCoaches, saveCoach } from '../lib/firestoreService';
import type { CoachProfile } from '../shared/tkcSchema';

export function CoachManagementPage() {
  const [coaches, setCoaches] = useState<CoachProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [certification, setCertification] = useState('Certified Coach IAB');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [listErrors, setListErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<CoachProfile | null>(null);

  const refresh = async () => {
    setLoading(true);
    setListErrors([]);
    try {
      setCoaches(await listCoaches());
    } catch (err) {
      setListErrors([err instanceof Error ? err.message : 'Gagal memuatkan senarai profil Coach.']);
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
    setPosition('Pensyarah Kanan / Coach Pendidikan');
    setOrganization('Institut Aminuddin Baki (IAB)');
    setPhone('');
    setEmail('');
    setCertification('Certified Coach IAB');
    setErrors([]);
    setShowForm(true);
  };

  const openEdit = (c: CoachProfile) => {
    setEditingId(c.id);
    setName(c.name);
    setPosition(c.position);
    setOrganization(c.organization);
    setPhone(c.phone);
    setEmail(c.email);
    setCertification(c.certification);
    setErrors([]);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: string[] = [];
    if (!name.trim()) errs.push('Nama Coach wajib diisi.');
    if (!position.trim()) errs.push('Jawatan wajib diisi.');
    if (!organization.trim()) errs.push('Organisasi / Jabatan wajib diisi.');
    if (errs.length) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    setErrors([]);
    try {
      await saveCoach(
        { name: name.trim(), position: position.trim(), organization: organization.trim(), phone: phone.trim(), email: email.trim(), certification: certification.trim() },
        editingId || undefined
      );
      setShowForm(false);
      await refresh();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan profil Coach.']);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setListErrors([]);
    try {
      await deleteCoach(deleteTarget.id);
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      setListErrors([err instanceof Error ? err.message : 'Gagal memadam profil Coach.']);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Profil Coach' }]}
      primaryAction={{ label: 'Tambah Coach', onClick: openNew }}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Pengurusan Profil Coach</h1>
        <p className="text-sm text-slate-600">
          Urus direktori Coach bertauliah untuk dipautkan kepada projek simulasi dan rekod sebenar.
        </p>
      </div>

      <ValidationSummary errors={listErrors} />

      {showForm && (
        <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Kemaskini Profil Coach' : 'Daftar Profil Coach Baharu'}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs text-slate-500 hover:text-slate-800">
              Tutup
            </button>
          </div>
          <ValidationSummary errors={errors} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Nama Penuh Coach *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Jawatan *</label>
              <input value={position} onChange={(e) => setPosition(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Organisasi / Bahagian *</label>
              <input value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Pentauliahan</label>
              <input value={certification} onChange={(e) => setCertification(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">No. Telefon</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">E-mel</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-md">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan Profil Coach'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Coach</th>
                <th className="py-3 px-4">Jawatan</th>
                <th className="py-3 px-4">Organisasi</th>
                <th className="py-3 px-4">No. Telefon</th>
                <th className="py-3 px-4">Pentauliahan</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="p-6 text-center text-slate-500 text-xs">Memuatkan profil Coach...</td></tr>
              ) : coaches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center space-y-2">
                    <p className="text-sm text-slate-700 font-medium">Tiada profil Coach berdaftar lagi.</p>
                    <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F2744] text-white rounded-md">
                      <Plus className="w-3.5 h-3.5" /> Daftar Coach Pertama
                    </button>
                  </td>
                </tr>
              ) : (
                coaches.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-3 px-4 text-slate-700">{c.position}</td>
                    <td className="py-3 px-4 text-slate-700">{c.organization}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs">{c.phone || '-'}</td>
                    <td className="py-3 px-4 text-xs text-teal-800 font-medium">{c.certification}</td>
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
        title="Padam Profil Coach?"
        description={`Adakah anda pasti mahu memadam profil Coach "${deleteTarget?.name}"?`}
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
