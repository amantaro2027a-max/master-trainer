import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import {
  DEFAULT_TKC2_PRINCIPLES,
  type CoachingProject,
  type RecordStatus,
  type TKC2Contract,
} from '../shared/tkcSchema';
import { AIActionButton } from './AIActionButton';
import { apiGenerateContract } from '../lib/apiClient';
import { ValidationSummary } from './ValidationSummary';

interface TKC2ContractFormProps {
  project: CoachingProject;
  contract: TKC2Contract | null;
  preferredModel?: string;
  readOnly?: boolean;
  onSave: (
    data: Omit<TKC2Contract, 'id' | 'ownerUserId' | 'projectId'>,
    isNew: boolean
  ) => Promise<void>;
}

export function TKC2ContractForm({
  project,
  contract,
  preferredModel,
  readOnly = false,
  onSave,
}: TKC2ContractFormProps) {
  const isSim = project.mode === 'SIMULASI';
  const isLocked = readOnly || project.status === 'Selesai' || contract?.approvalStatus === 'Dimuktamadkan';

  const [firstSessionDate, setFirstSessionDate] = useState(
    contract?.firstSessionDate || project.plannedDates[0] || new Date().toISOString().slice(0, 10)
  );
  const [coachResponsibilities, setCoachResponsibilities] = useState(
    (contract?.coachResponsibilities || DEFAULT_TKC2_PRINCIPLES.coachResponsibilities).join('\n')
  );
  const [coachingStyle, setCoachingStyle] = useState(
    (contract?.coachingStyle || DEFAULT_TKC2_PRINCIPLES.coachingStyle).join('\n')
  );
  const [coacheeResponsibilities, setCoacheeResponsibilities] = useState(
    (contract?.coacheeResponsibilities || DEFAULT_TKC2_PRINCIPLES.coacheeResponsibilities).join('\n')
  );
  const [confidentialityAgreement, setConfidentialityAgreement] = useState(
    contract?.confidentialityAgreement || DEFAULT_TKC2_PRINCIPLES.coachAgreements.join(' ')
  );
  const [mutualCommitment, setMutualCommitment] = useState(
    contract?.mutualCommitment ||
      'Coach dan Coachee komited mewujudkan persekitaran yang selamat, jujur, dan berfokuskan matlamat.'
  );
  const [reschedulingNotice, setReschedulingNotice] = useState(
    contract?.reschedulingNotice || DEFAULT_TKC2_PRINCIPLES.reschedulingNotice
  );
  const [coachSignatureName, setCoachSignatureName] = useState(
    contract?.coachSignatureName || (isSim ? `${project.coachName} (SIMULASI)` : project.coachName)
  );
  const [coachSignatureDate, setCoachSignatureDate] = useState(
    contract?.coachSignatureDate || firstSessionDate
  );
  const [coacheeSignatureName, setCoacheeSignatureName] = useState(
    contract?.coacheeSignatureName || (isSim ? `${project.coacheeName} (SIMULASI)` : project.coacheeName)
  );
  const [coacheeSignatureDate, setCoacheeSignatureDate] = useState(
    contract?.coacheeSignatureDate || firstSessionDate
  );
  const [approvalStatus, setApprovalStatus] = useState<RecordStatus>(
    contract?.approvalStatus || 'Draf'
  );

  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (contract) {
      setFirstSessionDate(contract.firstSessionDate);
      setCoachResponsibilities(contract.coachResponsibilities.join('\n'));
      setCoachingStyle(contract.coachingStyle.join('\n'));
      setCoacheeResponsibilities(contract.coacheeResponsibilities.join('\n'));
      setConfidentialityAgreement(contract.confidentialityAgreement);
      setMutualCommitment(contract.mutualCommitment);
      setReschedulingNotice(contract.reschedulingNotice);
      setCoachSignatureName(contract.coachSignatureName);
      setCoachSignatureDate(contract.coachSignatureDate);
      setCoacheeSignatureName(contract.coacheeSignatureName);
      setCoacheeSignatureDate(contract.coacheeSignatureDate);
      setApprovalStatus(contract.approvalStatus);
    }
  }, [contract]);

  const handleAiDraft = async () => {
    setErrors([]);
    setSavedNotice(null);
    setAiLoading(true);
    try {
      const draft = await apiGenerateContract({
        coachName: project.coachName,
        coacheeName: project.coacheeName,
        coachingModel: project.coachingModel,
        agreedSessionCount: project.agreedSessionCount,
        coachingIssue: project.coachingIssue,
        model: preferredModel,
      });
      setCoachResponsibilities(draft.coachResponsibilities.join('\n'));
      setCoacheeResponsibilities(draft.coacheeResponsibilities.join('\n'));
      setCoachingStyle(draft.coachingStyle.join('\n'));
      setConfidentialityAgreement(draft.confidentialityAgreement);
      setMutualCommitment(draft.mutualCommitment);
      setReschedulingNotice(draft.reschedulingNotice);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana draf kontrak TKC 2.']);
    } finally {
      setAiLoading(false);
    }
  };

  const handleReset = () => {
    const fallbackDate = project.plannedDates[0] || new Date().toISOString().slice(0, 10);
    setFirstSessionDate(contract?.firstSessionDate || fallbackDate);
    setCoachResponsibilities(
      (contract?.coachResponsibilities || DEFAULT_TKC2_PRINCIPLES.coachResponsibilities).join('\n')
    );
    setCoachingStyle(
      (contract?.coachingStyle || DEFAULT_TKC2_PRINCIPLES.coachingStyle).join('\n')
    );
    setCoacheeResponsibilities(
      (contract?.coacheeResponsibilities || DEFAULT_TKC2_PRINCIPLES.coacheeResponsibilities).join('\n')
    );
    setConfidentialityAgreement(
      contract?.confidentialityAgreement || DEFAULT_TKC2_PRINCIPLES.coachAgreements.join(' ')
    );
    setMutualCommitment(
      contract?.mutualCommitment ||
        'Coach dan Coachee komited mewujudkan persekitaran yang selamat, jujur, dan berfokuskan matlamat.'
    );
    setReschedulingNotice(
      contract?.reschedulingNotice || DEFAULT_TKC2_PRINCIPLES.reschedulingNotice
    );
    setCoachSignatureName(
      contract?.coachSignatureName || (isSim ? `${project.coachName} (SIMULASI)` : project.coachName)
    );
    setCoachSignatureDate(contract?.coachSignatureDate || contract?.firstSessionDate || fallbackDate);
    setCoacheeSignatureName(
      contract?.coacheeSignatureName || (isSim ? `${project.coacheeName} (SIMULASI)` : project.coacheeName)
    );
    setCoacheeSignatureDate(
      contract?.coacheeSignatureDate || contract?.firstSessionDate || fallbackDate
    );
    setApprovalStatus(contract?.approvalStatus || 'Draf');
    setErrors([]);
    setSavedNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSavedNotice(null);

    const coachList = coachResponsibilities.split('\n').map((s) => s.trim()).filter(Boolean);
    const styleList = coachingStyle.split('\n').map((s) => s.trim()).filter(Boolean);
    const coacheeList = coacheeResponsibilities.split('\n').map((s) => s.trim()).filter(Boolean);

    const errs: string[] = [];
    if (!firstSessionDate.trim()) errs.push('Tarikh sesi pertama wajib diisi.');
    if (!coachList.length) errs.push('Peranan & tanggungjawab Coach wajib diisi.');
    if (!coacheeList.length) errs.push('Persetujuan Coachee wajib diisi.');
    if (!confidentialityAgreement.trim()) errs.push('Klausa kerahsiaan wajib diisi.');
    if (!mutualCommitment.trim()) errs.push('Klausa komitmen bersama wajib diisi.');
    if (!reschedulingNotice.trim()) errs.push('Klausa notis penjadualan semula (48 jam) wajib diisi.');

    if (errs.length) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          mode: project.mode,
          coachName: project.coachName,
          coacheeName: project.coacheeName,
          firstSessionDate,
          agreedSessionCount: project.agreedSessionCount,
          coachResponsibilities: coachList,
          coacheeResponsibilities: coacheeList,
          coachingStyle: styleList.length ? styleList : DEFAULT_TKC2_PRINCIPLES.coachingStyle,
          coachingModel: project.coachingModel,
          confidentialityAgreement,
          mutualCommitment,
          reschedulingNotice,
          coachSignatureName: isSim ? `${project.coachName} (SIMULASI)` : coachSignatureName,
          coachSignatureDate,
          coacheeSignatureName: isSim ? `${project.coacheeName} (SIMULASI)` : coacheeSignatureName,
          coacheeSignatureDate,
          approvalStatus,
        },
        !contract
      );
      setSavedNotice('Kontrak Coaching (TKC 2) berjaya disimpan.');
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan TKC 2.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
      {isSim && (
        <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs font-semibold text-amber-900 text-center">
          DOKUMEN SIMULASI – BUKAN REKOD SEBENAR (TIADA TANDATANGAN SEBENAR)
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <p className="text-xs font-semibold text-teal-700 font-mono">TKC 2</p>
          <h3 className="text-lg font-bold text-[#0F2744]">KONTRAK COACHING</h3>
          <p className="text-xs text-slate-500">
            Perjanjian antara Coach ({project.coachName}) dan Coachee ({project.coacheeName})
          </p>
        </div>
        {!isLocked && (
          <AIActionButton
            label="Jana Draf AI (TKC 2)"
            loading={aiLoading}
            onClick={() => void handleAiDraft()}
            variant="secondary"
          />
        )}
      </div>

      <ValidationSummary errors={errors} />

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-md px-4 py-2.5">
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Tarikh Sesi Pertama</label>
          <input
            type="date"
            disabled={isLocked}
            value={firstSessionDate}
            onChange={(e) => setFirstSessionDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Jumlah Sesi Dipersetujui</label>
          <input
            type="text"
            readOnly
            value={`${project.agreedSessionCount} sesi (${project.coachingModel})`}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-700 font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Status Pengesahan</label>
          <select
            disabled={isLocked}
            value={approvalStatus}
            onChange={(e) => setApprovalStatus(e.target.value as RecordStatus)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          >
            <option value="Draf">Draf</option>
            <option value="Disemak">Disemak</option>
            <option value="Dimuktamadkan">Dimuktamadkan (Kunci Rekod)</option>
          </select>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Peranan & Tanggungjawab Coach (satu butiran setiap baris)
          </label>
          <textarea
            rows={4}
            disabled={isLocked}
            value={coachResponsibilities}
            onChange={(e) => setCoachResponsibilities(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Gaya Coaching (Coaching bukan kaunseling atau mentoring)
          </label>
          <textarea
            rows={3}
            disabled={isLocked}
            value={coachingStyle}
            onChange={(e) => setCoachingStyle(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Persetujuan Kerahsiaan Coach
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              value={confidentialityAgreement}
              onChange={(e) => setConfidentialityAgreement(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Komitmen Bersama & Persekitaran Selamat
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              value={mutualCommitment}
              onChange={(e) => setMutualCommitment(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Persetujuan Notis Penjadualan Semula (Sekurang-kurangnya 48 Jam)
          </label>
          <textarea
            rows={2}
            disabled={isLocked}
            value={reschedulingNotice}
            onChange={(e) => setReschedulingNotice(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Coachee Bersetuju (satu butiran setiap baris)
          </label>
          <textarea
            rows={4}
            disabled={isLocked}
            value={coacheeResponsibilities}
            onChange={(e) => setCoacheeResponsibilities(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0F2744]">Pengesahan Coach</p>
            <input
              type="text"
              disabled={isLocked || isSim}
              value={coachSignatureName}
              onChange={(e) => setCoachSignatureName(e.target.value)}
              placeholder="Nama Coach"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="date"
              disabled={isLocked}
              value={coachSignatureDate}
              onChange={(e) => setCoachSignatureDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0F2744]">Pengesahan Coachee</p>
            <input
              type="text"
              disabled={isLocked || isSim}
              value={coacheeSignatureName}
              onChange={(e) => setCoacheeSignatureName(e.target.value)}
              placeholder="Nama Coachee"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="date"
              disabled={isLocked}
              value={coacheeSignatureDate}
              onChange={(e) => setCoacheeSignatureDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
        </div>
      </div>

      {!isLocked && (
        <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-md hover:bg-slate-50 disabled:opacity-60"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Set Semula</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Kontrak TKC 2'}</span>
          </button>
        </div>
      )}
    </form>
  );
}
