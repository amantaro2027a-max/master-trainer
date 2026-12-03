import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import type { DialogueTurn } from '../shared/tkcSchema';

interface CoachingDialoguePanelProps {
  dialogue: DialogueTurn[];
  isSimulation: boolean;
  editable?: boolean;
  onChange?: (updated: DialogueTurn[]) => void;
}

export function CoachingDialoguePanel({
  dialogue,
  isSimulation,
  editable = false,
  onChange,
}: CoachingDialoguePanelProps) {
  const handleTurnChange = (idx: number, patch: Partial<DialogueTurn>) => {
    if (!onChange) return;
    const next = dialogue.map((turn, i) => (i === idx ? { ...turn, ...patch } : turn));
    onChange(next);
  };

  const addTurn = () => {
    if (!onChange) return;
    const last = dialogue[dialogue.length - 1];
    onChange([
      ...dialogue,
      {
        speaker: last?.speaker === 'Coach' ? 'Coachee' : 'Coach',
        phase: 'Way Forward',
        text: '',
      },
    ]);
  };

  const removeTurn = (idx: number) => {
    if (!onChange) return;
    onChange(dialogue.filter((_, i) => i !== idx));
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-teal-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Transkrip Dialog Coaching {isSimulation ? '(Simulasi)' : '(Nota Perbualan Sebenar)'}
          </h3>
        </div>
        {editable && onChange && (
          <button
            type="button"
            onClick={addTurn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Giliran
          </button>
        )}
      </div>

      {dialogue.length === 0 ? (
        <p className="text-sm text-slate-500">
          Tiada rekod dialog buat masa ini.
        </p>
      ) : (
        <div className="space-y-3">
          {dialogue.map((turn, idx) => {
            const isCoach = turn.speaker === 'Coach';
            return (
              <div
                key={idx}
                className={`p-4 rounded-lg border ${
                  isCoach ? 'bg-slate-50 border-slate-200' : 'bg-teal-50/40 border-teal-200/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    {editable && onChange ? (
                      <select
                        value={turn.speaker}
                        onChange={(e) =>
                          handleTurnChange(idx, {
                            speaker: e.target.value as 'Coach' | 'Coachee',
                          })
                        }
                        className="px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                      >
                        <option value="Coach">Coach</option>
                        <option value="Coachee">Coachee</option>
                      </select>
                    ) : (
                      <span
                        className={`font-bold ${
                          isCoach ? 'text-[#0F2744]' : 'text-teal-800'
                        }`}
                      >
                        {turn.speaker}
                      </span>
                    )}
                    {turn.phase && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 font-medium">{turn.phase}</span>
                      </>
                    )}
                  </div>
                  {editable && onChange && (
                    <button
                      type="button"
                      onClick={() => removeTurn(idx)}
                      aria-label="Padam giliran dialog"
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {editable && onChange ? (
                  <textarea
                    rows={2}
                    value={turn.text}
                    onChange={(e) => handleTurnChange(idx, { text: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                ) : (
                  <p className="text-sm text-slate-800 leading-relaxed">{turn.text}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
