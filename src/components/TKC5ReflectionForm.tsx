import {
  TKC5_KEBERHASILAN_ELEMENTS,
  TKC5_PENGENDALIAN_ELEMENTS,
  type TKC5Data,
} from '../shared/tkcSchema';

interface TKC5ReflectionFormProps {
  value: TKC5Data;
  isSimulation: boolean;
  readOnly?: boolean;
  onChange: (next: TKC5Data) => void;
}

export function TKC5ReflectionForm({
  value,
  isSimulation,
  readOnly = false,
  onChange,
}: TKC5ReflectionFormProps) {
  const toggleItem = (
    field: 'pengendalianSesiCoaching' | 'keberhasilanCoaching',
    item: string
  ) => {
    if (readOnly) return;
    const current = value[field] || [];
    const next = current.includes(item)
      ? current.filter((x) => x !== item)
      : [...current, item];
    onChange({ ...value, [field]: next });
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
          <p className="text-xs font-semibold text-teal-700 font-mono">TKC 5</p>
          <h3 className="text-base font-bold text-[#0F2744]">
            REFLEKSI COACH (PENILAIAN KENDIRI SESI COACHING)
          </h3>
        </div>
        <p className="text-xs text-slate-600 font-mono tabular-nums">
          Tarikh: {value.date} · No. Sesi: {value.sessionNumber}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-slate-200 rounded-md p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#0F2744]">
            A. PENGENDALIAN SESI COACHING
          </p>
          <p className="text-[11px] text-slate-500">
            Tandakan elemen yang dilakukan refleksi dalam sesi ini:
          </p>
          <div className="space-y-2">
            {TKC5_PENGENDALIAN_ELEMENTS.map((elem) => (
              <label key={elem} className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={value.pengendalianSesiCoaching.includes(elem)}
                  onChange={() => toggleItem('pengendalianSesiCoaching', elem)}
                  className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>{elem}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 rounded-md p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#0F2744]">
            B. KEBERHASILAN COACHING
          </p>
          <p className="text-[11px] text-slate-500">
            Tandakan elemen keberhasilan yang dicapai bersama Coachee:
          </p>
          <div className="space-y-2">
            {TKC5_KEBERHASILAN_ELEMENTS.map((elem) => (
              <label key={elem} className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={value.keberhasilanCoaching.includes(elem)}
                  onChange={() => toggleItem('keberhasilanCoaching', elem)}
                  className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>{elem}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            CATATAN REFLEKSI (Perspektif Kendiri Coach)
          </label>
          <textarea
            rows={4}
            disabled={readOnly}
            value={value.catatanRefleksi}
            onChange={(e) => onChange({ ...value, catatanRefleksi: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            PERLUKAN PENAMBAHBAIKAN
          </label>
          <textarea
            rows={4}
            disabled={readOnly}
            value={value.perlukanPenambahbaikan}
            onChange={(e) => onChange({ ...value, perlukanPenambahbaikan: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      <p className="text-[11px] italic text-slate-500 border-t border-slate-100 pt-3">
        **Borang ini diisi setiap kali sesi coaching. Refleksi kendiri menekankan kepada keupayaan
        Coach mengimbas semula proses termasuk cabaran, kekurangan dan kejayaan untuk sesi akan datang.
      </p>
    </div>
  );
}
