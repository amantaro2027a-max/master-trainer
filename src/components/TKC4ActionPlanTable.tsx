import { Plus, Trash2 } from 'lucide-react';
import type { ActionStatus, CoachingMode, TKC4Action, TKC4Data } from '../shared/tkcSchema';
import { validateTKC4AndDeriveContinuity } from '../shared/continuityEngine';

interface TKC4ActionPlanTableProps {
  value: TKC4Data;
  mode: CoachingMode;
  sessionNumber: number;
  agreedSessionCount: number;
  readOnly?: boolean;
  onChange: (next: TKC4Data) => void;
}

export function TKC4ActionPlanTable({
  value,
  mode,
  sessionNumber,
  agreedSessionCount,
  readOnly = false,
  onChange,
}: TKC4ActionPlanTableProps) {
  const isSim = mode === 'SIMULASI';
  const continuity = validateTKC4AndDeriveContinuity({
    mode,
    sessionNumber,
    agreedSessionCount,
    tkc4: value,
  });

  const updateAction = (idx: number, patch: Partial<TKC4Action>) => {
    const nextActions = value.actions.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    onChange({ ...value, actions: nextActions });
  };

  const addAction = () => {
    onChange({
      ...value,
      actions: [
        ...value.actions,
        {
          actionId: `act-${sessionNumber}-${Date.now()}`,
          actionText: '',
          evidenceText: '',
          status: 'Selesai',
          followUpNote: '',
        },
      ],
    });
  };

  const removeAction = (idx: number) => {
    onChange({
      ...value,
      actions: value.actions.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      {isSim && (
        <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs font-semibold text-amber-900 text-center">
          DOKUMEN SIMULASI – BUKAN REKOD SEBENAR
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <p className="text-xs font-semibold text-teal-700 font-mono">TKC 4</p>
          <h3 className="text-base font-bold text-[#0F2744]">
            PELAN TINDAKAN COACHEE (WAY FORWARD)
          </h3>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={addAction}
            disabled={isSim && value.actions.length >= 4}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Tindakan
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-800">
          Matlamat / Objektif yang dihasratkan oleh Coachee (Goal)
        </label>
        <textarea
          rows={2}
          disabled={readOnly}
          value={value.goal}
          onChange={(e) => onChange({ ...value, goal: e.target.value })}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#0F2744] text-white">
              <th className="p-2.5 border border-slate-300 w-[30%]">
                Tindakan-tindakan Coachee bagi Melaksanakan 'Way Forward'
              </th>
              <th className="p-2.5 border border-slate-300 w-[26%]">
                Eviden (Bukti tindakan telah dilaksanakan)
              </th>
              <th className="p-2.5 border border-slate-300 w-[16%]">
                *FUFT: Status Pelaksanaan
              </th>
              <th className="p-2.5 border border-slate-300 w-[23%]">
                *FUFT: Catatan Tindakan Susulan
              </th>
              {!readOnly && <th className="p-2.5 border border-slate-300 w-[5%]">Padam</th>}
            </tr>
          </thead>
          <tbody>
            {value.actions.map((act, idx) => (
              <tr key={act.actionId || idx} className="align-top">
                <td className="p-2 border border-slate-200">
                  <textarea
                    rows={3}
                    disabled={readOnly}
                    value={act.actionText}
                    onChange={(e) => updateAction(idx, { actionText: e.target.value })}
                    className="w-full p-2 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </td>
                <td className="p-2 border border-slate-200">
                  <textarea
                    rows={3}
                    disabled={readOnly}
                    value={act.evidenceText}
                    onChange={(e) => updateAction(idx, { evidenceText: e.target.value })}
                    placeholder={isSim ? 'Contoh eviden simulasi...' : 'Nyatakan eviden sebenar jika ada...'}
                    className="w-full p-2 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </td>
                <td className="p-2 border border-slate-200">
                  <select
                    disabled={readOnly}
                    value={act.status}
                    onChange={(e) =>
                      updateAction(idx, { status: e.target.value as ActionStatus })
                    }
                    className={`w-full p-2 text-xs font-semibold border rounded ${
                      act.status === 'Belum Selesai'
                        ? 'border-amber-400 bg-amber-50 text-amber-900'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    <option value="Selesai">Selesai</option>
                    <option value="Belum Selesai">Belum Selesai</option>
                  </select>
                </td>
                <td className="p-2 border border-slate-200">
                  <textarea
                    rows={3}
                    disabled={readOnly}
                    value={act.followUpNote}
                    onChange={(e) => updateAction(idx, { followUpNote: e.target.value })}
                    className="w-full p-2 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </td>
                {!readOnly && (
                  <td className="p-2 border border-slate-200 text-center">
                    <button
                      type="button"
                      onClick={() => removeAction(idx)}
                      disabled={value.actions.length <= 1}
                      aria-label="Padam tindakan"
                      className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-800">
          *FUFT: Ringkasan Penyeliaan Perkembangan Pelan Tindakan (Pilihan)
        </label>
        <textarea
          rows={2}
          disabled={readOnly}
          value={value.fuftSummary || ''}
          onChange={(e) => onChange({ ...value, fuftSummary: e.target.value })}
          placeholder="Ringkasan keseluruhan penyeliaan perkembangan pelan tindakan bersama Coachee..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
      </div>

      {/* Live Continuity Banner */}
      <div
        className={`rounded-md border p-3.5 text-xs space-y-1 ${
          continuity.valid
            ? 'bg-teal-50/70 border-teal-200 text-teal-950'
            : 'bg-red-50 border-red-200 text-red-900'
        }`}
      >
        {continuity.valid ? (
          <>
            <p className="font-semibold">
              {continuity.isFinalSession
                ? 'Keselanjaran Sesi Akhir (Tindakan Susulan Pasca-Kitaran):'
                : `Keselanjaran Automatik ke Fokus Sesi ${continuity.nextSessionNumber}:`}
            </p>
            <p className="leading-relaxed">
              {continuity.unfinishedActionText || 'Tiada tindakan belum selesai.'}
            </p>
          </>
        ) : (
          <ul className="list-disc pl-4 space-y-0.5">
            {continuity.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[11px] italic text-slate-500">
        *FUFT: Diisi oleh Coach semasa sesi susulan: Kompetensi yang ke-10, Standard Kompetensi
        Coach IAB (Penyeliaan Perkembangan Pelan Tindakan bersama Coachee).
      </p>
    </div>
  );
}
