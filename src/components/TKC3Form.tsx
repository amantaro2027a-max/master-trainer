import type { TKC3Data } from '../shared/tkcSchema';

interface TKC3FormProps {
  value: TKC3Data;
  isSimulation: boolean;
  readOnly?: boolean;
  onChange: (next: TKC3Data) => void;
}

export function TKC3Form({ value, isSimulation, readOnly = false, onChange }: TKC3FormProps) {
  const updateLines = (
    field: 'tujuanSesiCoaching' | 'hasilDaripadaSesiCoaching',
    raw: string
  ) => {
    onChange({
      ...value,
      [field]: raw
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      {isSimulation && (
        <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs font-semibold text-amber-900 text-center">
          DOKUMEN SIMULASI – BUKAN REKOD SEBENAR
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <p className="text-xs font-semibold text-teal-700 font-mono">TKC 3</p>
          <h3 className="text-base font-bold text-[#0F2744]">
            BORANG LAKARAN MINDA COACH (SEMASA SESI COACHING)
          </h3>
        </div>
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          Nama Coachee: <strong>{value.coacheeName}</strong> · Tarikh: {value.date} · Sesi{' '}
          {value.sessionNumber}
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            A. Fokus Coaching
          </label>
          <textarea
            rows={2}
            disabled={readOnly}
            value={value.fokusCoaching}
            onChange={(e) => onChange({ ...value, fokusCoaching: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            B. Tujuan Sesi Coaching{' '}
            <span className="font-normal text-slate-500">
              (Apa yang Coach ingin capai dalam mengupayakan Coachee — satu butiran setiap baris)
            </span>
          </label>
          <textarea
            rows={3}
            disabled={readOnly}
            value={value.tujuanSesiCoaching.join('\n')}
            onChange={(e) => updateLines('tujuanSesiCoaching', e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            C. Hasil daripada Sesi Coaching{' '}
            <span className="font-normal text-slate-500">
              (Nilai Tambah / Hasil kepada Coachee dari segi pengetahuan/kesedaran/kemahiran/sikap/pelan/strategi)
            </span>
          </label>
          <textarea
            rows={3}
            disabled={readOnly}
            value={value.hasilDaripadaSesiCoaching.join('\n')}
            onChange={(e) => updateLines('hasilDaripadaSesiCoaching', e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Catatan Lakaran Minda (Mental Sketch Notes)
            </label>
            <textarea
              rows={2}
              disabled={readOnly}
              value={value.mentalSketchNotes}
              onChange={(e) => onChange({ ...value, mentalSketchNotes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Tandatangan Coach (Cap Jawatan)
            </label>
            <input
              type="text"
              disabled={readOnly || isSimulation}
              value={value.coachSignature}
              onChange={(e) => onChange({ ...value, coachSignature: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>
      </div>

      <p className="text-[11px] italic text-slate-500 border-t border-slate-100 pt-3">
        Catatan: Coach perlu melakarkan dalam Minda (Mental Sketch) semasa sesi coaching berjalan.
        Borang ini diisi oleh Coach selepas tamat satu sesi coaching.
      </p>
    </div>
  );
}
