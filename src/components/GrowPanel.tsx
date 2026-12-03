import type { GrowAnalysis, SessionPlan } from '../shared/tkcSchema';

interface GrowPanelProps {
  grow: GrowAnalysis;
  questions?: SessionPlan['growQuestions'];
  editable?: boolean;
  onChange?: (updated: GrowAnalysis) => void;
}

export function GrowPanel({ grow, questions, editable = false, onChange }: GrowPanelProps) {
  const updateList = (key: 'reality' | 'options' | 'wayForward', raw: string) => {
    if (!onChange) return;
    onChange({
      ...grow,
      [key]: raw
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Analisis Model GROW</h3>
          <p className="text-xs text-slate-500">
            Goal · Reality · Options · Way Forward (Coach memudah cara pemikiran Coachee)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#0F2744]">
            G — Goal (Matlamat Sesi)
          </label>
          {editable && onChange ? (
            <textarea
              rows={3}
              value={grow.goal}
              onChange={(e) => onChange({ ...grow, goal: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          ) : (
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-md border border-slate-200">
              {grow.goal || '-'}
            </p>
          )}
          {questions?.goal?.length ? (
            <div className="text-xs text-slate-500 space-y-1 pt-1">
              <p className="font-medium text-slate-700">Soalan Pemudah Cara (Goal):</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {questions.goal.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#0F2744]">
            R — Reality (Realiti Semasa)
          </label>
          {editable && onChange ? (
            <textarea
              rows={3}
              value={grow.reality.join('\n')}
              onChange={(e) => updateList('reality', e.target.value)}
              placeholder="Satu perkara setiap baris"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          ) : (
            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1 bg-slate-50 p-3 rounded-md border border-slate-200">
              {grow.reality.length ? grow.reality.map((r, i) => <li key={i}>{r}</li>) : <li>-</li>}
            </ul>
          )}
          {questions?.reality?.length ? (
            <div className="text-xs text-slate-500 space-y-1 pt-1">
              <p className="font-medium text-slate-700">Soalan Probing (Reality):</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {questions.reality.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#0F2744]">
            O — Options (Pilihan Tindakan Coachee)
          </label>
          {editable && onChange ? (
            <textarea
              rows={3}
              value={grow.options.join('\n')}
              onChange={(e) => updateList('options', e.target.value)}
              placeholder="Satu pilihan setiap baris"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          ) : (
            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1 bg-slate-50 p-3 rounded-md border border-slate-200">
              {grow.options.length ? grow.options.map((o, i) => <li key={i}>{o}</li>) : <li>-</li>}
            </ul>
          )}
          {questions?.options?.length ? (
            <div className="text-xs text-slate-500 space-y-1 pt-1">
              <p className="font-medium text-slate-700">Soalan Penjanaan Pilihan (Options):</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {questions.options.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#0F2744]">
            W — Way Forward (Komitmen Hala Tuju)
          </label>
          {editable && onChange ? (
            <textarea
              rows={3}
              value={grow.wayForward.join('\n')}
              onChange={(e) => updateList('wayForward', e.target.value)}
              placeholder="Satu komitmen setiap baris"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          ) : (
            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1 bg-slate-50 p-3 rounded-md border border-slate-200">
              {grow.wayForward.length ? grow.wayForward.map((w, i) => <li key={i}>{w}</li>) : <li>-</li>}
            </ul>
          )}
          {questions?.wayForward?.length ? (
            <div className="text-xs text-slate-500 space-y-1 pt-1">
              <p className="font-medium text-slate-700">Soalan Komitmen (Way Forward):</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {questions.wayForward.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
