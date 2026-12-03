import { Edit3 } from 'lucide-react';
import type { CoachingProject, CoachingSession } from '../shared/tkcSchema';

interface TKC1TableProps {
  project: CoachingProject;
  sessions: CoachingSession[];
  onSelectSession?: (sessionNumber: number) => void;
}

export function TKC1Table({ project, sessions, onSelectSession }: TKC1TableProps) {
  const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
  const isSim = project.mode === 'SIMULASI';

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
      {isSim && (
        <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs font-semibold text-amber-900 text-center">
          DOKUMEN SIMULASI – BUKAN REKOD SEBENAR
        </div>
      )}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <p className="text-xs font-semibold text-teal-700 font-mono">TKC 1</p>
          <h3 className="text-base font-bold text-[#0F2744]">LOG COACHING</h3>
        </div>
        <p className="text-xs text-slate-500">
          Dijana secara automatik daripada rekod sesi projek
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#0F2744] text-white">
              <th className="p-2.5 border border-slate-300 font-semibold">No.</th>
              <th className="p-2.5 border border-slate-300 font-semibold">Tarikh</th>
              <th className="p-2.5 border border-slate-300 font-semibold">Nama Coachee</th>
              <th className="p-2.5 border border-slate-300 font-semibold">No. Telefon</th>
              <th className="p-2.5 border border-slate-300 font-semibold">Lokasi Pertemuan</th>
              <th className="p-2.5 border border-slate-300 font-semibold">Tandatangan Coachee</th>
              <th className="p-2.5 border border-slate-300 font-semibold">Waktu Mula</th>
              <th className="p-2.5 border border-slate-300 font-semibold">Waktu Tamat</th>
              <th className="p-2.5 border border-slate-300 font-semibold">* Kaedah Penyampaian</th>
              {onSelectSession && (
                <th className="p-2.5 border border-slate-300 font-semibold text-center">Tindakan</th>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td
                  colSpan={onSelectSession ? 10 : 9}
                  className="p-6 text-center text-slate-500 border border-slate-200"
                >
                  Belum ada rekod sesi coaching. Tambah atau jana sesi untuk mengisi Log TKC 1.
                </td>
              </tr>
            ) : (
              sorted.map((s) => (
                <tr
                  key={s.sessionNumber}
                  onClick={() => onSelectSession?.(s.sessionNumber)}
                  className={onSelectSession ? 'hover:bg-slate-50 cursor-pointer' : ''}
                >
                  <td className="p-2.5 border border-slate-200 font-mono tabular-nums font-semibold">
                    {s.sessionNumber}
                  </td>
                  <td className="p-2.5 border border-slate-200 font-mono tabular-nums whitespace-nowrap">
                    {s.date}
                  </td>
                  <td className="p-2.5 border border-slate-200 font-medium text-slate-900">
                    {project.coacheeName}
                  </td>
                  <td className="p-2.5 border border-slate-200 font-mono tabular-nums">
                    {project.coacheePhone || '-'}
                  </td>
                  <td className="p-2.5 border border-slate-200">{s.location}</td>
                  <td className="p-2.5 border border-slate-200 text-slate-600">
                    {isSim ? 'SIMULASI (Tiada Tandatangan)' : s.coacheeSignatureStatus || 'Disahkan'}
                  </td>
                  <td className="p-2.5 border border-slate-200 font-mono tabular-nums whitespace-nowrap">
                    {s.startTime}
                  </td>
                  <td className="p-2.5 border border-slate-200 font-mono tabular-nums whitespace-nowrap">
                    {s.endTime}
                  </td>
                  <td className="p-2.5 border border-slate-200">{s.deliveryMethod}</td>
                  {onSelectSession && (
                    <td className="p-2.5 border border-slate-200 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectSession(s.sessionNumber);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#0F2744] bg-slate-100 hover:bg-slate-200 rounded"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Sunting</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] italic text-slate-500">
        *Bersemuka / Perbincangan / GM Online / eCoaching
      </p>
    </div>
  );
}
