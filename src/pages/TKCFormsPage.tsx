import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RotateCcw, Save } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { DocumentPreview } from '../components/DocumentPreview';
import { TKC1Table } from '../components/TKC1Table';
import { TKC2ContractForm } from '../components/TKC2ContractForm';
import { TKC3Form } from '../components/TKC3Form';
import { TKC4ActionPlanTable } from '../components/TKC4ActionPlanTable';
import { TKC5ReflectionForm } from '../components/TKC5ReflectionForm';
import { TKC6FeedbackForm } from '../components/TKC6FeedbackForm';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import { apiValidateContinuity } from '../lib/apiClient';
import {
  getTKC2,
  getTKC6,
  listProjects,
  listSessions,
  saveSession,
  saveTKC2,
  saveTKC6,
} from '../lib/firestoreService';
import { validateSessionCompleteness } from '../shared/continuityEngine';
import type {
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC3Data,
  TKC4Data,
  TKC5Data,
  TKC6Feedback,
} from '../shared/tkcSchema';

export function TKCFormsPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tkc2, setTkc2] = useState<TKC2Contract | null>(null);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [tkc6, setTkc6] = useState<TKC6Feedback | null>(null);
  const [formTab, setFormTab] = useState<
    'tkc1' | 'tkc2' | 'tkc3' | 'tkc4' | 'tkc5' | 'tkc6' | 'preview'
  >('tkc1');
  const [selectedSessionNum, setSelectedSessionNum] = useState(1);

  const [draftTkc3, setDraftTkc3] = useState<TKC3Data | null>(null);
  const [draftTkc4, setDraftTkc4] = useState<TKC4Data | null>(null);
  const [draftTkc5, setDraftTkc5] = useState<TKC5Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSession, setSavingSession] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadProjectData = async (pid: string) => {
    setErrors([]);
    setSavedMsg(null);
    try {
      const [c, s, f] = await Promise.all([getTKC2(pid), listSessions(pid), getTKC6(pid)]);
      setTkc2(c);
      setSessions(s);
      setTkc6(f);
      if (s.length) {
        const nextNum = s.some((x) => x.sessionNumber === selectedSessionNum)
          ? selectedSessionNum
          : s[0].sessionNumber;
        setSelectedSessionNum(nextNum);
      }
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal memuatkan data borang TKC.']);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const list = await listProjects();
        setProjects(list);
        if (list.length) {
          setSelectedId(list[0].id);
          await loadProjectData(list[0].id);
        }
      } catch (err) {
        setErrors([err instanceof Error ? err.message : 'Gagal memuatkan senarai projek.']);
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, []);

  const project = projects.find((p) => p.id === selectedId) || null;
  const activeSession = sessions.find((s) => s.sessionNumber === selectedSessionNum) || null;

  useEffect(() => {
    if (activeSession) {
      setDraftTkc3(activeSession.tkc3);
      setDraftTkc4(activeSession.tkc4);
      setDraftTkc5(activeSession.tkc5);
    } else {
      setDraftTkc3(null);
      setDraftTkc4(null);
      setDraftTkc5(null);
    }
    setErrors([]);
    setSavedMsg(null);
  }, [activeSession?.id, selectedSessionNum]);

  const isSessionLocked =
    !project ||
    !activeSession ||
    project.status === 'Selesai' ||
    activeSession.recordStatus === 'Dimuktamadkan';

  const handleResetSessionForms = () => {
    if (!activeSession) return;
    setDraftTkc3(activeSession.tkc3);
    setDraftTkc4(activeSession.tkc4);
    setDraftTkc5(activeSession.tkc5);
    setErrors([]);
    setSavedMsg(null);
  };

  const handleSaveSessionForms = async () => {
    if (!project || !activeSession?.id || !draftTkc3 || !draftTkc4 || !draftTkc5) return;
    setErrors([]);
    setSavedMsg(null);

    const check = validateSessionCompleteness({
      mode: project.mode,
      sessionNumber: activeSession.sessionNumber,
      agreedSessionCount: project.agreedSessionCount,
      tkc3: draftTkc3,
      tkc4: draftTkc4,
      tkc5: draftTkc5,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setSavingSession(true);
    try {
      const continuity = await apiValidateContinuity({
        mode: project.mode,
        sessionNumber: activeSession.sessionNumber,
        agreedSessionCount: project.agreedSessionCount,
        tkc4: draftTkc4,
      });
      if (!continuity.valid) {
        setErrors(continuity.errors);
        return;
      }

      const derivedNextFocus = continuity.unfinishedActionText || '';
      await saveSession(
        project.id,
        {
          mode: project.mode,
          sessionNumber: activeSession.sessionNumber,
          date: activeSession.date,
          startTime: activeSession.startTime,
          endTime: activeSession.endTime,
          location: activeSession.location,
          deliveryMethod: activeSession.deliveryMethod,
          coacheeSignatureStatus: activeSession.coacheeSignatureStatus,
          sessionFocusSource: activeSession.sessionFocusSource,
          sessionPlan: activeSession.sessionPlan,
          growAnalysis: activeSession.growAnalysis,
          dialogue: activeSession.dialogue,
          tkc3: draftTkc3,
          tkc4: draftTkc4,
          tkc5: draftTkc5,
          nextSessionFocus: derivedNextFocus,
          recordStatus: activeSession.recordStatus,
        },
        activeSession.id,
        continuity.isFinalSession ? continuity.postCycleFollowUp : undefined
      );

      await loadProjectData(project.id);
      setSavedMsg(`Borang TKC 3–5 bagi Sesi ${activeSession.sessionNumber} berjaya disimpan.`);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan perubahan borang sesi.']);
    } finally {
      setSavingSession(false);
    }
  };

  return (
    <AppLayout breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Borang TKC 1–6' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hab Borang Rasmi TKC 1 – TKC 6</h1>
          <p className="text-sm text-slate-600">
            Semak, sunting, pratonton dan cetak kesemua enam borang rekod coaching mengikut projek.
          </p>
        </div>
        {projects.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              void loadProjectData(e.target.value);
            }}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md min-w-64"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.mode}] {p.title}
              </option>
            ))}
          </select>
        )}
      </div>

      <ValidationSummary errors={errors} />

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium rounded-md px-4 py-2.5">
          {savedMsg}
        </div>
      )}

      {loading ? (
        <div className="h-40 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : !project ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
          Tiada projek coaching lagi. Sila cipta projek dahulu.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {(
                [
                  { id: 'tkc1', label: 'TKC 1 Log' },
                  { id: 'tkc2', label: 'TKC 2 Kontrak' },
                  { id: 'tkc3', label: 'TKC 3 Lakaran Minda' },
                  { id: 'tkc4', label: 'TKC 4 Pelan Tindakan' },
                  { id: 'tkc5', label: 'TKC 5 Refleksi' },
                  { id: 'tkc6', label: 'TKC 6 Maklum Balas' },
                  { id: 'preview', label: 'Pratonton A4' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setFormTab(t.id);
                    setSavedMsg(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    formTab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(formTab === 'tkc3' || formTab === 'tkc4' || formTab === 'tkc5') && sessions.length > 0 && (
              <select
                value={selectedSessionNum}
                onChange={(e) => setSelectedSessionNum(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono"
              >
                {sessions.map((s) => (
                  <option key={s.sessionNumber} value={s.sessionNumber}>
                    Sesi {s.sessionNumber} ({s.date})
                  </option>
                ))}
              </select>
            )}
          </div>

          {formTab === 'tkc1' && (
            <TKC1Table
              project={project}
              sessions={sessions}
              onSelectSession={(num) => {
                const found = sessions.find((s) => s.sessionNumber === num);
                if (found?.id) navigate(`/projects/${project.id}/sessions/${found.id}`);
              }}
            />
          )}

          {formTab === 'tkc2' && (
            <TKC2ContractForm
              project={project}
              contract={tkc2}
              preferredModel={profile?.preferredModel}
              readOnly={project.status === 'Selesai'}
              onSave={async (d, isNew) => {
                await saveTKC2(project.id, d, isNew);
                await loadProjectData(project.id);
              }}
            />
          )}

          {(formTab === 'tkc3' || formTab === 'tkc4' || formTab === 'tkc5') && !activeSession && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-2">
              <p className="text-sm text-slate-700">Tiada sesi direkodkan untuk projek ini lagi.</p>
              <Link to={`/projects/${project.id}`} className="text-xs font-semibold text-teal-700 underline">
                Buka Projek untuk Tambah Sesi
              </Link>
            </div>
          )}

          {(formTab === 'tkc3' || formTab === 'tkc4' || formTab === 'tkc5') &&
            activeSession && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    {isSessionLocked
                      ? 'Rekod sesi ini telah dimuktamadkan atau projek selesai (baca sahaja).'
                      : 'Sunting terus butiran borang atau buka halaman sesi penuh untuk dialog & GROW.'}
                  </p>
                  <Link
                    to={`/projects/${project.id}/sessions/${activeSession.id}`}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Buka Halaman Sesi {activeSession.sessionNumber} →
                  </Link>
                </div>

                {formTab === 'tkc3' && draftTkc3 && (
                  <TKC3Form
                    value={draftTkc3}
                    isSimulation={project.mode === 'SIMULASI'}
                    readOnly={isSessionLocked}
                    onChange={setDraftTkc3}
                  />
                )}

                {formTab === 'tkc4' && draftTkc4 && (
                  <TKC4ActionPlanTable
                    value={draftTkc4}
                    mode={project.mode}
                    sessionNumber={activeSession.sessionNumber}
                    agreedSessionCount={project.agreedSessionCount}
                    readOnly={isSessionLocked}
                    onChange={setDraftTkc4}
                  />
                )}

                {formTab === 'tkc5' && draftTkc5 && (
                  <TKC5ReflectionForm
                    value={draftTkc5}
                    isSimulation={project.mode === 'SIMULASI'}
                    readOnly={isSessionLocked}
                    onChange={setDraftTkc5}
                  />
                )}

                {!isSessionLocked && (
                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      onClick={handleResetSessionForms}
                      disabled={savingSession}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Set Semula</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveSessionForms()}
                      disabled={savingSession}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {savingSession
                          ? 'Menyimpan...'
                          : `Simpan Perubahan Sesi ${activeSession.sessionNumber}`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

          {formTab === 'tkc6' && (
            <TKC6FeedbackForm
              project={project}
              completedSessionsCount={sessions.length}
              feedback={tkc6}
              preferredModel={profile?.preferredModel}
              readOnly={project.status === 'Selesai'}
              onSave={async (d, isNew) => {
                await saveTKC6(project.id, d, isNew);
                await loadProjectData(project.id);
              }}
            />
          )}

          {formTab === 'preview' && (
            <DocumentPreview
              project={project}
              tkc2={tkc2}
              sessions={sessions}
              tkc6={tkc6}
            />
          )}
        </>
      )}
    </AppLayout>
  );
}
