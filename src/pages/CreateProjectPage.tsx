import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { AIActionButton } from '../components/AIActionButton';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import { apiGenerateIssue } from '../lib/apiClient';
import { createProject, listCoachees, listCoaches } from '../lib/firestoreService';
import {
  COACHING_ISSUE_CATEGORIES,
  COACHING_MODELS,
  type CoacheeProfile,
  type CoachingMode,
  type CoachProfile,
} from '../shared/tkcSchema';

export function CreateProjectPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [coaches, setCoaches] = useState<CoachProfile[]>([]);
  const [coachees, setCoachees] = useState<CoacheeProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);

  const [mode, setMode] = useState<CoachingMode>('SIMULASI');
  const [title, setTitle] = useState('');
  const [coachId, setCoachId] = useState('');
  const [coacheeId, setCoacheeId] = useState('');
  const [issueCategory, setIssueCategory] = useState<string>(COACHING_ISSUE_CATEGORIES[8]); // Kokurikulum default
  const [customIssueCategory, setCustomIssueCategory] = useState('');
  const [coachingIssue, setCoachingIssue] = useState('');
  const [background, setBackground] = useState('');
  const [currentSituation, setCurrentSituation] = useState('');
  const [desiredOutcome, setDesiredOutcome] = useState('');
  const [agreedSessionCount, setAgreedSessionCount] = useState(3);
  const [plannedDates, setPlannedDates] = useState<string[]>([
    new Date().toISOString().slice(0, 10),
    '',
    '',
  ]);
  const [deliveryMethod, setDeliveryMethod] = useState('Bersemuka');
  const [coachingModel, setCoachingModel] = useState('GROW');

  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [cList, ceList] = await Promise.all([listCoaches(), listCoachees()]);
        setCoaches(cList);
        setCoachees(ceList);
        if (cList.length) setCoachId(cList[0].id);
        if (ceList.length) setCoacheeId(ceList[0].id);
      } catch (err) {
        setErrors([err instanceof Error ? err.message : 'Gagal memuatkan senarai Coach & Coachee.']);
      } finally {
        setLoadingProfiles(false);
      }
    };
    void load();
  }, []);

  const handleSessionCountChange = (count: number) => {
    if (!Number.isFinite(count)) return;
    const clamped = Math.max(1, Math.min(12, Math.floor(count)));
    setAgreedSessionCount(clamped);
    setPlannedDates((prev) =>
      Array.from({ length: clamped }, (_, i) => prev[i] || '')
    );
  };

  const selectedCoach = coaches.find((c) => c.id === coachId);
  const selectedCoachee = coachees.find((c) => c.id === coacheeId);
  const effectiveCategory =
    issueCategory === 'Isu Lain' && customIssueCategory.trim()
      ? customIssueCategory.trim()
      : issueCategory;

  const handleAiIssue = async () => {
    setErrors([]);
    setAiLoading(true);
    try {
      const draft = await apiGenerateIssue({
        category: effectiveCategory,
        coacheePosition: selectedCoachee?.position || 'Guru Besar / Pengetua',
        organization: selectedCoachee?.organization || 'Sekolah Menengah / Kebangsaan',
        customHint: coachingIssue || undefined,
        mode,
        model: profile?.preferredModel,
      });
      setCoachingIssue(draft.coachingIssue);
      setBackground(draft.background);
      setCurrentSituation(draft.currentSituation);
      setDesiredOutcome(draft.desiredOutcome);
      if (!title.trim()) {
        setTitle(`Projek Coaching: ${effectiveCategory}`);
      }
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana cadangan isu AI.']);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: string[] = [];
    if (title.trim().length < 2) errs.push('Tajuk projek wajib diisi (minimum 2 aksara).');
    if (!selectedCoach) errs.push('Sila pilih atau daftar profil Coach terlebih dahulu.');
    if (!selectedCoachee) errs.push('Sila pilih atau daftar profil Coachee terlebih dahulu.');
    if (issueCategory === 'Isu Lain' && !customIssueCategory.trim()) {
      errs.push('Sila nyatakan kategori isu tersuai.');
    }
    if (!coachingIssue.trim()) errs.push('Isu utama coaching wajib diisi.');

    if (errs.length) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    setErrors([]);
    try {
      const id = await createProject({
        mode,
        title: title.trim(),
        coachId: selectedCoach!.id,
        coacheeId: selectedCoachee!.id,
        coachName: selectedCoach!.name,
        coacheeName: selectedCoachee!.name,
        coacheePosition: selectedCoachee!.position,
        organization: selectedCoachee!.organization,
        district: selectedCoachee!.district,
        state: selectedCoachee!.state,
        coacheePhone: selectedCoachee!.phone,
        coachingIssueCategory: effectiveCategory,
        coachingIssue: coachingIssue.trim(),
        background: background.trim(),
        currentSituation: currentSituation.trim(),
        desiredOutcome: desiredOutcome.trim(),
        agreedSessionCount,
        plannedDates,
        deliveryMethod,
        coachingModel,
        status: 'Aktif',
      });
      navigate(`/projects/${id}`);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal mencipta projek coaching.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      breadcrumbs={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Projek Coaching', to: '/projects' },
        { label: 'Cipta Projek Baharu' },
      ]}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Cipta Projek Coaching Baharu</h1>
        <p className="text-sm text-slate-600">
          Tetapkan mod projek (Simulasi atau Rekod Sebenar), Coach, Coachee, dan isu coaching pendidikan.
        </p>
      </div>

      {!loadingProfiles && (coaches.length === 0 || coachees.length === 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900 space-y-2">
          <p className="font-semibold">Profil Coach & Coachee Diperlukan</p>
          <p className="text-xs">
            Sila daftar sekurang-kurangnya satu profil Coach dan satu profil Coachee sebelum mencipta projek.
          </p>
          <div className="flex gap-3">
            {coaches.length === 0 && (
              <Link to="/coaches" className="text-xs font-semibold underline text-[#0F2744]">
                Daftar Profil Coach
              </Link>
            )}
            {coachees.length === 0 && (
              <Link to="/coachees" className="text-xs font-semibold underline text-[#0F2744]">
                Daftar Profil Coachee
              </Link>
            )}
          </div>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
        <ValidationSummary errors={errors} />

        {/* Mode Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Mod Projek Coaching (Mandatori & Tidak Boleh Dicampur) *
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setMode('SIMULASI')}
              className={`p-4 text-left border rounded-lg transition-colors ${
                mode === 'SIMULASI'
                  ? 'border-amber-500 bg-amber-50/70'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">MOD SIMULASI (Latihan & Pembelajaran)</p>
              <p className="text-xs text-slate-600 mt-1">
                Menjana senario latihan fiksyen, dialog GROW, contoh eviden, dan dokumen bertanda SIMULASI.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('REKOD_SEBENAR')}
              className={`p-4 text-left border rounded-lg transition-colors ${
                mode === 'REKOD_SEBENAR'
                  ? 'border-teal-600 bg-teal-50/60'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">MOD REKOD SEBENAR (Dokumentasi Rasmi)</p>
              <p className="text-xs text-slate-600 mt-1">
                Pengguna memasukkan dan mengesahkan rekod sebenar. AI hanya membantu draf tanpa mereka fakta.
              </p>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Tajuk Projek Coaching *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Pemerkasaan Pengurusan Kokurikulum Sekolah Berkesan"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Pilih Coach *</label>
            <select
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="">-- Pilih Coach --</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.organization})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Pilih Coachee *</label>
            <select
              value={coacheeId}
              onChange={(e) => setCoacheeId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="">-- Pilih Coachee --</option>
              {coachees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} – {c.position} ({c.organization})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Kategori Isu Coaching *</label>
            <select
              value={issueCategory}
              onChange={(e) => setIssueCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              {COACHING_ISSUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {issueCategory === 'Isu Lain' && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Nyatakan Kategori Isu Tersuai</label>
              <input
                value={customIssueCategory}
                onChange={(e) => setCustomIssueCategory(e.target.value)}
                placeholder="Tulis kategori isu tersuai"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Model Coaching</label>
            <select
              value={coachingModel}
              onChange={(e) => setCoachingModel(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              {COACHING_MODELS.map((m) => (
                <option key={m} value={m}>
                  Model {m}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Bilangan Sesi Dipersetujui</label>
            <input
              type="number"
              min={1}
              max={12}
              value={agreedSessionCount}
              onChange={(e) => handleSessionCountChange(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Kaedah Penyampaian Utama</label>
            <select
              value={deliveryMethod}
              onChange={(e) => setDeliveryMethod(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="Bersemuka">Bersemuka</option>
              <option value="Perbincangan">Perbincangan</option>
              <option value="GM Online">GM Online</option>
              <option value="eCoaching">eCoaching</option>
            </select>
          </div>
        </div>

        {/* Planned Session Dates */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Tarikh Sesi Dirancang ({agreedSessionCount} Sesi)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {plannedDates.map((d, idx) => (
              <div key={idx} className="space-y-1">
                <span className="text-[11px] text-slate-500 font-mono">Sesi {idx + 1}</span>
                <input
                  type="date"
                  value={d}
                  onChange={(e) => {
                    const next = [...plannedDates];
                    next[idx] = e.target.value;
                    setPlannedDates(next);
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Issue & Background */}
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Huraian Isu Coaching</h3>
            <AIActionButton
              label={mode === 'SIMULASI' ? 'Jana Senario Isu (AI)' : 'Bantu Draf Isu (AI)'}
              loading={aiLoading}
              onClick={() => void handleAiIssue()}
              variant="secondary"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Isu Utama Coaching *</label>
            <textarea
              rows={2}
              value={coachingIssue}
              onChange={(e) => setCoachingIssue(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Latar Belakang Isu</label>
              <textarea
                rows={3}
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Situasi Semasa</label>
              <textarea
                rows={3}
                value={currentSituation}
                onChange={(e) => setCurrentSituation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Situasi Diingini (Matlamat)</label>
              <textarea
                rows={3}
                value={desiredOutcome}
                onChange={(e) => setDesiredOutcome(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Link to="/projects" className="px-4 py-2 text-sm border border-slate-300 rounded-md text-slate-700">
            Batal
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
          >
            {saving ? 'Menyimpan Projek...' : 'Cipta Projek Coaching'}
          </button>
        </div>
      </form>
    </AppLayout>
  );
}
