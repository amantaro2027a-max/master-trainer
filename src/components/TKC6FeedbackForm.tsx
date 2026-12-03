import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import type { CoachingProject, RecordStatus, TKC6Feedback } from '../shared/tkcSchema';
import { validateTKC6Eligibility } from '../shared/continuityEngine';
import { AIActionButton } from './AIActionButton';
import { apiGenerateSimulatedTKC6 } from '../lib/apiClient';
import { ValidationSummary } from './ValidationSummary';

interface TKC6FeedbackFormProps {
  project: CoachingProject;
  completedSessionsCount: number;
  feedback: TKC6Feedback | null;
  preferredModel?: string;
  readOnly?: boolean;
  onSave: (
    data: Omit<TKC6Feedback, 'id' | 'ownerUserId' | 'projectId'>,
    isNew: boolean
  ) => Promise<void>;
}

export function TKC6FeedbackForm({
  project,
  completedSessionsCount,
  feedback,
  preferredModel,
  readOnly = false,
  onSave,
}: TKC6FeedbackFormProps) {
  const isSim = project.mode === 'SIMULASI';
  const eligibility = validateTKC6Eligibility({
    agreedSessionCount: project.agreedSessionCount,
    completedSessionsCount,
  });
  const isLocked = readOnly || project.status === 'Selesai' || feedback?.recordStatus === 'Dimuktamadkan';

  const [q1MindOpening, setQ1MindOpening] = useState<'Ya' | 'Tidak' | 'Kurang Pasti'>(
    feedback?.q1MindOpening || 'Ya'
  );
  const [q2ManagementInsights, setQ2ManagementInsights] = useState(
    feedback?.q2ManagementInsights || ''
  );
  const [q3InvolvementLevel, setQ3InvolvementLevel] = useState<'Tinggi' | 'Sederhana' | 'Rendah'>(
    feedback?.q3InvolvementLevel || 'Tinggi'
  );
  const [q4FutureExpectations, setQ4FutureExpectations] = useState(
    feedback?.q4FutureExpectations || ''
  );
  const [q5DailyWorkImpact, setQ5DailyWorkImpact] = useState<'Ada' | 'Tidak' | 'Kurang Pasti'>(
    feedback?.q5DailyWorkImpact || 'Ada'
  );
  const [submittedBy, setSubmittedBy] = useState(
    feedback?.submittedBy || project.coacheeName
  );
  const [recordStatus, setRecordStatus] = useState<RecordStatus>(
    feedback?.recordStatus || 'Draf'
  );

  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (feedback) {
      setQ1MindOpening(feedback.q1MindOpening);
      setQ2ManagementInsights(feedback.q2ManagementInsights);
      setQ3InvolvementLevel(feedback.q3InvolvementLevel);
      setQ4FutureExpectations(feedback.q4FutureExpectations);
      setQ5DailyWorkImpact(feedback.q5DailyWorkImpact);
      setSubmittedBy(feedback.submittedBy);
      setRecordStatus(feedback.recordStatus);
    }
  }, [feedback]);

  const handleGenerateSim = async () => {
    if (!isSim) return;
    setErrors([]);
    setAiLoading(true);
    try {
      const draft = await apiGenerateSimulatedTKC6({
        mode: 'SIMULASI',
        coacheeName: project.coacheeName,
        coacheePosition: project.coacheePosition,
        coachingIssue: project.coachingIssue,
        agreedSessionCount: project.agreedSessionCount,
        model: preferredModel,
      });
      setQ1MindOpening(draft.q1MindOpening);
      setQ2ManagementInsights(draft.q2ManagementInsights);
      setQ3InvolvementLevel(draft.q3InvolvementLevel);
      setQ4FutureExpectations(draft.q4FutureExpectations);
      setQ5DailyWorkImpact(draft.q5DailyWorkImpact);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana TKC 6 simulasi.']);
    } finally {
      setAiLoading(false);
    }
  };

  const handleReset = () => {
    setQ1MindOpening(feedback?.q1MindOpening || 'Ya');
    setQ2ManagementInsights(feedback?.q2ManagementInsights || '');
    setQ3InvolvementLevel(feedback?.q3InvolvementLevel || 'Tinggi');
    setQ4FutureExpectations(feedback?.q4FutureExpectations || '');
    setQ5DailyWorkImpact(feedback?.q5DailyWorkImpact || 'Ada');
    setSubmittedBy(feedback?.submittedBy || project.coacheeName);
    setRecordStatus(feedback?.recordStatus || 'Draf');
    setErrors([]);
    setSavedMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSavedMsg(null);

    if (!eligibility.eligible) {
      setErrors([eligibility.reason || 'Kitaran sesi belum selesai.']);
      return;
    }

    if (!q2ManagementInsights.trim() || !q4FutureExpectations.trim()) {
      setErrors(['Sila lengkapkan jawapan soalan 2 dan soalan 4 daripada Coachee.']);
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          mode: project.mode,
          coacheeName: project.coacheeName,
          completedCycleConfirmed: true,
          q1MindOpening,
          q2ManagementInsights,
          q3InvolvementLevel,
          q4FutureExpectations,
          q5DailyWorkImpact,
          submittedBy: isSim ? `${project.coacheeName} (SIMULASI)` : submittedBy,
          recordStatus,
        },
        !feedback
      );
      setSavedMsg('Borang Maklum Balas Coachee (TKC 6) berjaya disimpan.');
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan TKC 6.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
      {isSim && (
        <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs font-semibold text-amber-900 text-center">
          DOKUMEN SIMULASI – BUKAN REKOD SEBENAR
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <p className="text-xs font-semibold text-teal-700 font-mono">TKC 6</p>
          <h3 className="text-lg font-bold text-[#0F2744]">BORANG MAKLUM BALAS COACHEE</h3>
          <p className="text-xs text-slate-500">
            * Diisi oleh Coachee setelah selesai 'cycle' (seperti mana kontrak coaching dipersetujui)
          </p>
        </div>

        {isSim && eligibility.eligible && !isLocked && (
          <AIActionButton
            label="Jana Contoh TKC 6 (Simulasi)"
            loading={aiLoading}
            onClick={() => void handleGenerateSim()}
            variant="secondary"
          />
        )}
      </div>

      {!eligibility.eligible && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-4 text-xs text-amber-900">
          {eligibility.reason}
        </div>
      )}

      {!isSim && eligibility.eligible && (
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs text-slate-700">
          Mod Rekod Sebenar: Maklum balas TKC 6 mesti diisi atau disahkan berdasarkan maklum balas sebenar Coachee (AI tidak akan menjana maklum balas sebenar).
        </div>
      )}

      <ValidationSummary errors={errors} />

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-md px-4 py-2.5">
          {savedMsg}
        </div>
      )}

      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-900">
            1. Sesi coaching yang saya lalui berupaya membuka minda saya untuk merancang tindakan yang akan saya ambil?
          </p>
          <div className="flex flex-wrap gap-6">
            {(['Ya', 'Tidak', 'Kurang Pasti'] as const).map((opt) => (
              <label key={opt} className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="q1"
                  disabled={!eligibility.eligible || isLocked}
                  checked={q1MindOpening === opt}
                  onChange={() => setQ1MindOpening(opt)}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-900">
            2. Sesi coaching yang saya lalui dapat memberi pencerahan kepada beberapa perkara berkaitan pengurusan dan kepimpinan. Sebagai contoh:
          </label>
          <textarea
            rows={4}
            disabled={!eligibility.eligible || isLocked}
            value={q2ManagementInsights}
            onChange={(e) => setQ2ManagementInsights(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-900">
            3. Apakah tahap penglibatan anda dalam sesi coaching?
          </p>
          <div className="flex flex-wrap gap-6">
            {(['Tinggi', 'Sederhana', 'Rendah'] as const).map((opt) => (
              <label key={opt} className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="q3"
                  disabled={!eligibility.eligible || isLocked}
                  checked={q3InvolvementLevel === opt}
                  onChange={() => setQ3InvolvementLevel(opt)}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-900">
            4. Apakah harapan anda bagi sesi coaching akan datang?
          </label>
          <textarea
            rows={3}
            disabled={!eligibility.eligible || isLocked}
            value={q4FutureExpectations}
            onChange={(e) => setQ4FutureExpectations(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-900">
            5. Adakah sesi coaching memberi kesan kepada pemikiran / sikap / prestasi kerja harian anda?
          </p>
          <div className="flex flex-wrap gap-6">
            {(['Ada', 'Tidak', 'Kurang Pasti'] as const).map((opt) => (
              <label key={opt} className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="q5"
                  disabled={!eligibility.eligible || isLocked}
                  checked={q5DailyWorkImpact === opt}
                  onChange={() => setQ5DailyWorkImpact(opt)}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Diserahkan oleh (Coachee)</label>
            <input
              type="text"
              disabled={!eligibility.eligible || isLocked || isSim}
              value={submittedBy}
              onChange={(e) => setSubmittedBy(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Status Rekod</label>
            <select
              disabled={!eligibility.eligible || isLocked}
              value={recordStatus}
              onChange={(e) => setRecordStatus(e.target.value as RecordStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="Draf">Draf</option>
              <option value="Disemak">Disemak</option>
              <option value="Dimuktamadkan">Dimuktamadkan</option>
            </select>
          </div>
        </div>
      </div>

      {!isLocked && (
        <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleReset}
            disabled={!eligibility.eligible || saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-md hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Set Semula</span>
          </button>
          <button
            type="submit"
            disabled={!eligibility.eligible || saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Maklum Balas TKC 6'}</span>
          </button>
        </div>
      )}
    </form>
  );
}
