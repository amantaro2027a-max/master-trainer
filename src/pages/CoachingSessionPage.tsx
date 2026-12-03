import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, ShieldCheck } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { AIActionButton } from '../components/AIActionButton';
import { CoachingDialoguePanel } from '../components/CoachingDialoguePanel';
import { GrowPanel } from '../components/GrowPanel';
import { TKC3Form } from '../components/TKC3Form';
import { TKC4ActionPlanTable } from '../components/TKC4ActionPlanTable';
import { TKC5ReflectionForm } from '../components/TKC5ReflectionForm';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import {
  apiGenerateActualAssist,
  apiGenerateCoachingDialogue,
  apiGenerateSimulatedSession,
  apiGenerateTKC3,
  apiGenerateTKC4,
  apiGenerateTKC5,
  apiValidateContinuity,
} from '../lib/apiClient';
import { getProject, listSessions, saveSession } from '../lib/firestoreService';
import {
  validateSessionCompleteness,
  validateSessionCreationOrder,
  validateTKC4AndDeriveContinuity,
} from '../shared/continuityEngine';
import type {
  CoachingProject,
  CoachingSession,
  DialogueTurn,
  GrowAnalysis,
  RecordStatus,
  SessionPlan,
  TKC3Data,
  TKC4Data,
  TKC5Data,
} from '../shared/tkcSchema';

export function CoachingSessionPage() {
  const { projectId, sessionId } = useParams<{ projectId: string; sessionId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const isNew = !sessionId || sessionId === 'new';

  const [project, setProject] = useState<CoachingProject | null>(null);
  const [existingSessions, setExistingSessions] = useState<CoachingSession[]>([]);
  const [loading, setLoading] = useState(true);

  const [sessionNumber, setSessionNumber] = useState<number>(
    Number(searchParams.get('num') || 1)
  );
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('8.00mlm');
  const [endTime, setEndTime] = useState('9.15mlm');
  const [location, setLocation] = useState('GM');
  const [deliveryMethod, setDeliveryMethod] = useState('Bersemuka');
  const [coacheeSignatureStatus, setCoacheeSignatureStatus] = useState('Disahkan');
  const [sessionFocusSource, setSessionFocusSource] = useState('');
  const [recordStatus, setRecordStatus] = useState<RecordStatus>('Draf');
  const [actualUserNotes, setActualUserNotes] = useState('');

  const [sessionPlan, setSessionPlan] = useState<SessionPlan>({
    sessionTitle: '',
    objectives: [''],
    growQuestions: { goal: [], reality: [], options: [], wayForward: [] },
  });
  const [growAnalysis, setGrowAnalysis] = useState<GrowAnalysis>({
    goal: '',
    reality: [],
    options: [],
    wayForward: [],
  });
  const [dialogue, setDialogue] = useState<DialogueTurn[]>([]);
  const [tkc3, setTkc3] = useState<TKC3Data>({
    coacheeName: '',
    date: new Date().toISOString().slice(0, 10),
    sessionNumber: 1,
    fokusCoaching: '',
    tujuanSesiCoaching: [''],
    hasilDaripadaSesiCoaching: [''],
    mentalSketchNotes: '',
    coachSignature: '',
  });
  const [tkc4, setTkc4] = useState<TKC4Data>({
    coacheeName: '',
    date: new Date().toISOString().slice(0, 10),
    goal: '',
    actions: [
      { actionId: 'act-1', actionText: '', evidenceText: '', status: 'Selesai', followUpNote: '' },
      { actionId: 'act-2', actionText: '', evidenceText: '', status: 'Belum Selesai', followUpNote: '' },
    ],
    fuftSummary: '',
  });
  const [tkc5, setTkc5] = useState<TKC5Data>({
    date: new Date().toISOString().slice(0, 10),
    sessionNumber: 1,
    pengendalianSesiCoaching: ['Komunikasi berkesan', 'Pendengar yang aktif'],
    keberhasilanCoaching: ['Penetapan matlamat bersama Coachee'],
    catatanRefleksi: '',
    perlukanPenambahbaikan: '',
  });

  const [aiLoading, setAiLoading] = useState(false);
  const [sectionAiLoading, setSectionAiLoading] = useState<'dialogue' | 'tkc3' | 'tkc4' | 'tkc5' | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!projectId) return;
      setLoading(true);
      try {
        const [proj, sessList] = await Promise.all([
          getProject(projectId),
          listSessions(projectId),
        ]);
        setProject(proj);
        setExistingSessions(sessList);

        if (!proj) return;

        if (!isNew && sessionId) {
          const found = sessList.find((s) => s.id === sessionId);
          if (found) {
            setSessionNumber(found.sessionNumber);
            setDate(found.date);
            setStartTime(found.startTime);
            setEndTime(found.endTime);
            setLocation(found.location);
            setDeliveryMethod(found.deliveryMethod);
            setCoacheeSignatureStatus(found.coacheeSignatureStatus);
            setSessionFocusSource(found.sessionFocusSource);
            setRecordStatus(found.recordStatus);
            setSessionPlan(found.sessionPlan);
            setGrowAnalysis(found.growAnalysis);
            setDialogue(found.dialogue);
            setTkc3(found.tkc3);
            setTkc4(found.tkc4);
            setTkc5(found.tkc5);
          }
        } else {
          const targetNum = Number(searchParams.get('num') || sessList.length + 1);
          const plannedDate = proj.plannedDates[targetNum - 1] || new Date().toISOString().slice(0, 10);
          const orderCheck = validateSessionCreationOrder({
            mode: proj.mode,
            targetSessionNumber: targetNum,
            agreedSessionCount: proj.agreedSessionCount,
            existingSessions: sessList,
          });
          if (!orderCheck.valid) {
            setErrors(orderCheck.errors);
          }

          const carriedFocus = orderCheck.requiredFocusText || proj.coachingIssue;
          setSessionNumber(targetNum);
          setDate(plannedDate);
          setDeliveryMethod(proj.deliveryMethod);
          setSessionFocusSource(carriedFocus);
          setCoacheeSignatureStatus(proj.mode === 'SIMULASI' ? 'SIMULASI' : 'Disahkan');
          setTkc3({
            coacheeName: proj.coacheeName,
            date: plannedDate,
            sessionNumber: targetNum,
            fokusCoaching: carriedFocus,
            tujuanSesiCoaching: [`Membimbing Coachee menangani: ${carriedFocus}`],
            hasilDaripadaSesiCoaching: [''],
            mentalSketchNotes: '',
            coachSignature: proj.mode === 'SIMULASI' ? `${proj.coachName} [SIMULASI]` : proj.coachName,
          });
          setTkc4({
            coacheeName: proj.coacheeName,
            date: plannedDate,
            goal: carriedFocus,
            actions: [
              { actionId: `act-${targetNum}-1`, actionText: '', evidenceText: '', status: 'Selesai', followUpNote: '' },
              { actionId: `act-${targetNum}-2`, actionText: '', evidenceText: '', status: 'Belum Selesai', followUpNote: '' },
            ],
            fuftSummary: '',
          });
          setTkc5({
            date: plannedDate,
            sessionNumber: targetNum,
            pengendalianSesiCoaching: ['Komunikasi berkesan', 'Pendengar yang aktif'],
            keberhasilanCoaching: ['Penetapan matlamat bersama Coachee'],
            catatanRefleksi: '',
            perlukanPenambahbaikan: '',
          });
        }
      } catch (err) {
        setErrors([
          err instanceof Error ? err.message : 'Gagal memuatkan data sesi coaching.',
        ]);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [projectId, sessionId]);

  if (loading) {
    return (
      <AppLayout breadcrumbs={[{ label: 'Projek Coaching', to: '/projects' }, { label: 'Sesi' }]}>
        <div className="h-48 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </AppLayout>
    );
  }

  if (!project) {
    return (
      <AppLayout breadcrumbs={[{ label: 'Projek Coaching', to: '/projects' }, { label: 'Tidak Ditemui' }]}>
        <ValidationSummary errors={errors.length ? errors : ['Projek atau rekod sesi tidak ditemui.']} />
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="mt-3 px-4 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md"
        >
          Kembali ke Senarai Projek
        </button>
      </AppLayout>
    );
  }

  const isSim = project.mode === 'SIMULASI';
  const isLocked =
    (!isNew && recordStatus === 'Dimuktamadkan') || project.status === 'Selesai';

  const handleAiGenerate = async () => {
    setErrors([]);
    setInfoMsg(null);
    setAiLoading(true);
    try {
      if (isSim) {
        const priorSessions = existingSessions.filter((s) => s.sessionNumber < sessionNumber);
        const res = await apiGenerateSimulatedSession({
          mode: 'SIMULASI',
          projectTitle: project.title,
          coachName: project.coachName,
          coacheeName: project.coacheeName,
          coacheePosition: project.coacheePosition,
          organization: project.organization,
          coachingIssue: project.coachingIssue,
          desiredOutcome: project.desiredOutcome,
          coachingModel: project.coachingModel,
          sessionNumber,
          agreedSessionCount: project.agreedSessionCount,
          existingSessions: priorSessions.map((s) => ({
            sessionNumber: s.sessionNumber,
            tkc4: s.tkc4,
            nextSessionFocus: s.nextSessionFocus,
          })),
          model: profile?.preferredModel,
        });

        const d = res.data;
        setSessionFocusSource(res.sessionFocusSource);
        setSessionPlan({
          sessionTitle: d.sessionTitle,
          objectives: d.objectives,
          growQuestions: d.growQuestions,
        });
        setGrowAnalysis(d.grow);
        setDialogue(d.dialogue);
        setTkc3({
          coacheeName: project.coacheeName,
          date,
          sessionNumber,
          fokusCoaching: d.tkc3.fokusCoaching,
          tujuanSesiCoaching: d.tkc3.tujuanSesiCoaching,
          hasilDaripadaSesiCoaching: d.tkc3.hasilDaripadaSesiCoaching,
          mentalSketchNotes: d.tkc3.mentalSketchNotes,
          coachSignature: `${project.coachName} [SIMULASI]`,
        });
        setTkc4({
          coacheeName: project.coacheeName,
          date,
          goal: d.tkc4.goal,
          actions: d.tkc4.actions.map((a, idx) => ({
            actionId: `act-${sessionNumber}-${idx + 1}`,
            actionText: a.actionText,
            evidenceText: a.evidenceText,
            status: a.status,
            followUpNote: a.followUpNote,
          })),
          fuftSummary: '',
        });
        setTkc5({
          date,
          sessionNumber,
          pengendalianSesiCoaching: d.tkc5.pengendalianSesiCoaching,
          keberhasilanCoaching: d.tkc5.keberhasilanCoaching,
          catatanRefleksi: d.tkc5.catatanRefleksi,
          perlukanPenambahbaikan: d.tkc5.perlukanPenambahbaikan,
        });
        setInfoMsg(
          `Simulasi Sesi ${sessionNumber} berjaya dijana oleh Gemini AI. Sila semak dan sunting sebelum menyimpan.`
        );
      } else {
        const prev = existingSessions.find((s) => s.sessionNumber === sessionNumber - 1);
        const prevUnfinished =
          prev?.tkc4.actions.find((a) => a.status === 'Belum Selesai')?.actionText || null;

        const assist = await apiGenerateActualAssist({
          mode: 'REKOD_SEBENAR',
          coachName: project.coachName,
          coacheeName: project.coacheeName,
          coacheePosition: project.coacheePosition,
          coachingIssue: project.coachingIssue,
          sessionNumber,
          agreedSessionCount: project.agreedSessionCount,
          previousUnfinishedAction: prevUnfinished,
          userNotes: actualUserNotes,
          model: profile?.preferredModel,
        });

        setSessionPlan({
          sessionTitle: assist.sessionTitle,
          objectives: assist.objectives,
          growQuestions: assist.growQuestions,
        });
        setTkc3((curr) => ({
          ...curr,
          fokusCoaching: assist.tkc3Draft.fokusCoaching,
          tujuanSesiCoaching: assist.tkc3Draft.tujuanSesiCoaching,
          hasilDaripadaSesiCoaching: assist.tkc3Draft.hasilDaripadaSesiCoaching,
          mentalSketchNotes: assist.tkc3Draft.mentalSketchNotes || curr.mentalSketchNotes,
        }));
        setTkc5((curr) => ({
          ...curr,
          pengendalianSesiCoaching: assist.tkc5Draft.pengendalianSesiCoaching,
          keberhasilanCoaching: assist.tkc5Draft.keberhasilanCoaching,
          catatanRefleksi: assist.tkc5Draft.catatanRefleksi,
          perlukanPenambahbaikan: assist.tkc5Draft.perlukanPenambahbaikan,
        }));
        setInfoMsg(
          'Draf panduan GROW, TKC 3 & TKC 5 disediakan sebagai bantuan penyusunan sahaja. Sahkan fakta sebenar sebelum menyimpan.'
        );
      }
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Penjanaan AI gagal.']);
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateDialogueSection = async () => {
    if (!isSim) return;
    setErrors([]);
    setInfoMsg(null);
    setSectionAiLoading('dialogue');
    try {
      const focusText = sessionFocusSource || tkc3.fokusCoaching || project.coachingIssue;
      const res = await apiGenerateCoachingDialogue({
        mode: 'SIMULASI',
        coachName: project.coachName,
        coacheeName: project.coacheeName,
        coacheePosition: project.coacheePosition,
        organization: project.organization,
        coachingModel: project.coachingModel,
        sessionNumber,
        agreedSessionCount: project.agreedSessionCount,
        focusText,
        model: profile?.preferredModel,
      });
      setGrowAnalysis({
        goal: res.growAnalysis.goal,
        reality: res.growAnalysis.reality ? [res.growAnalysis.reality] : [],
        options: res.growAnalysis.options ? [res.growAnalysis.options] : [],
        wayForward: res.growAnalysis.wayForward ? [res.growAnalysis.wayForward] : [],
      });
      setDialogue(res.dialogue);
      setInfoMsg(`GROW & dialog simulasi Sesi ${sessionNumber} berjaya dikemas kini oleh AI.`);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana semula dialog simulasi.']);
    } finally {
      setSectionAiLoading(null);
    }
  };

  const handleGenerateTKC3Section = async () => {
    setErrors([]);
    setInfoMsg(null);
    setSectionAiLoading('tkc3');
    try {
      const focusText = sessionFocusSource || tkc3.fokusCoaching || project.coachingIssue;
      const res = await apiGenerateTKC3({
        mode: project.mode,
        coacheeName: project.coacheeName,
        sessionNumber,
        focusText,
        userNotes: isSim ? undefined : actualUserNotes,
        model: profile?.preferredModel,
      });
      setTkc3({
        ...res,
        date,
        sessionNumber,
        coacheeName: project.coacheeName,
        coachSignature: isSim ? `${project.coachName} [SIMULASI]` : res.coachSignature || project.coachName,
      });
      setInfoMsg(`Draf Borang Lakaran Minda (TKC 3) Sesi ${sessionNumber} berjaya dijana.`);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana draf TKC 3.']);
    } finally {
      setSectionAiLoading(null);
    }
  };

  const handleGenerateTKC4Section = async () => {
    setErrors([]);
    setInfoMsg(null);
    setSectionAiLoading('tkc4');
    try {
      const focusText = tkc3.fokusCoaching || sessionFocusSource || project.coachingIssue;
      const res = await apiGenerateTKC4({
        mode: project.mode,
        coacheeName: project.coacheeName,
        sessionNumber,
        agreedSessionCount: project.agreedSessionCount,
        focusText,
        userNotes: isSim ? undefined : actualUserNotes,
        model: profile?.preferredModel,
      });
      setTkc4((curr) => ({
        ...curr,
        coacheeName: project.coacheeName,
        date,
        goal: focusText,
        actions: res.actions.map((a, idx) => ({
          ...a,
          actionId: a.actionId || `act-${sessionNumber}-${idx + 1}`,
        })),
        fuftSummary: res.fuftSummary || curr.fuftSummary || '',
      }));
      setInfoMsg(
        isSim
          ? `Draf Pelan Tindakan TKC 4 Sesi ${sessionNumber} berjaya dijana.`
          : 'Draf tindakan cadangan TKC 4 disediakan. Sila masukkan eviden dan status pelaksanaan sebenar.'
      );
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana draf TKC 4.']);
    } finally {
      setSectionAiLoading(null);
    }
  };

  const handleGenerateTKC5Section = async () => {
    setErrors([]);
    setInfoMsg(null);
    setSectionAiLoading('tkc5');
    try {
      const focusText = tkc3.fokusCoaching || sessionFocusSource || project.coachingIssue;
      const res = await apiGenerateTKC5({
        mode: project.mode,
        sessionNumber,
        focusText,
        userNotes: isSim ? undefined : actualUserNotes,
        model: profile?.preferredModel,
      });
      setTkc5({
        ...res,
        date,
        sessionNumber,
      });
      setInfoMsg(`Draf Refleksi Coach (TKC 5) Sesi ${sessionNumber} berjaya dijana.`);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana draf TKC 5.']);
    } finally {
      setSectionAiLoading(null);
    }
  };

  const handleSave = async (targetStatus: RecordStatus) => {
    setErrors([]);
    setInfoMsg(null);

    const syncedTkc3: TKC3Data = { ...tkc3, date, sessionNumber, coacheeName: project.coacheeName };
    const syncedTkc4: TKC4Data = { ...tkc4, date, coacheeName: project.coacheeName };
    const syncedTkc5: TKC5Data = { ...tkc5, date, sessionNumber };

    if (isNew) {
      const orderCheck = validateSessionCreationOrder({
        mode: project.mode,
        targetSessionNumber: sessionNumber,
        agreedSessionCount: project.agreedSessionCount,
        existingSessions,
      });
      if (!orderCheck.valid) {
        setErrors(orderCheck.errors);
        return;
      }
    }

    const localCheck = validateSessionCompleteness({
      mode: project.mode,
      sessionNumber,
      agreedSessionCount: project.agreedSessionCount,
      tkc3: syncedTkc3,
      tkc4: syncedTkc4,
      tkc5: syncedTkc5,
    });

    if (!localCheck.valid) {
      setErrors(localCheck.errors);
      return;
    }

    setSaving(true);
    try {
      const prevSession = existingSessions.find((s) => s.sessionNumber === sessionNumber - 1);
      const prevUnfinished =
        prevSession?.tkc4.actions.find((a) => a.status === 'Belum Selesai')?.actionText;

      // Server-side continuity validation enforcement
      const serverCheck = await apiValidateContinuity({
        mode: project.mode,
        sessionNumber,
        agreedSessionCount: project.agreedSessionCount,
        tkc4: syncedTkc4,
        previousUnfinishedAction: sessionNumber > 1 ? prevUnfinished : undefined,
        declaredSessionFocusSource: sessionNumber > 1 ? sessionFocusSource : undefined,
      });

      if (!serverCheck.valid) {
        setErrors(serverCheck.errors);
        return;
      }

      const derivedNextFocus = serverCheck.unfinishedActionText || '';
      const savedId = await saveSession(
        project.id,
        {
          mode: project.mode,
          sessionNumber,
          date,
          startTime,
          endTime,
          location,
          deliveryMethod,
          coacheeSignatureStatus,
          sessionFocusSource,
          sessionPlan,
          growAnalysis,
          dialogue,
          tkc3: syncedTkc3,
          tkc4: syncedTkc4,
          tkc5: syncedTkc5,
          nextSessionFocus: derivedNextFocus,
          recordStatus: targetStatus,
        },
        isNew ? undefined : sessionId,
        serverCheck.isFinalSession ? serverCheck.postCycleFollowUp : undefined
      );

      setRecordStatus(targetStatus);
      setInfoMsg(`Rekod Sesi ${sessionNumber} berjaya disimpan (${targetStatus}).`);
      if (isNew) {
        navigate(`/projects/${project.id}/sessions/${savedId}`, { replace: true });
      }
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan sesi coaching.']);
    } finally {
      setSaving(false);
    }
  };

  const clientContinuity = validateTKC4AndDeriveContinuity({
    mode: project.mode,
    sessionNumber,
    agreedSessionCount: project.agreedSessionCount,
    tkc4,
  });

  return (
    <AppLayout
      breadcrumbs={[
        { label: 'Projek Coaching', to: '/projects' },
        { label: project.title, to: `/projects/${project.id}` },
        { label: `Sesi ${sessionNumber}` },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`/projects/${project.id}`)}
            className="p-2 bg-white border border-slate-200 rounded-md text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Sesi Coaching {sessionNumber} daripada {project.agreedSessionCount}
            </h1>
            <p className="text-xs text-slate-600">
              {project.coacheeName} · Mod {isSim ? 'SIMULASI' : 'REKOD SEBENAR'} · Status: {recordStatus}
            </p>
          </div>
        </div>

        {!isLocked && (
          <AIActionButton
            label={
              isSim
                ? `Jana Simulasi Lengkap Sesi ${sessionNumber} (AI)`
                : 'Bantu Susun Draf & Soalan GROW (AI)'
            }
            loading={aiLoading}
            onClick={() => void handleAiGenerate()}
          />
        )}
      </div>

      {sessionNumber > 1 && sessionFocusSource && (
        <div className="bg-teal-50 border border-teal-200 rounded-lg p-4 text-xs text-teal-950 space-y-1">
          <p className="font-bold">
            Keselanjaran Wajib daripada Tindakan "Belum Selesai" TKC 4 Sesi {sessionNumber - 1}:
          </p>
          <p>{sessionFocusSource}</p>
        </div>
      )}

      {!isSim && !isLocked && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Nota Ringkas Sebenar Sesi (Pilihan – untuk AI membantu draf bahasa & soalan GROW sahaja)
          </label>
          <textarea
            rows={2}
            value={actualUserNotes}
            onChange={(e) => setActualUserNotes(e.target.value)}
            placeholder="Masukkan catatan sebenar hasil perbincangan sesi untuk disusun menjadi draf..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
      )}

      <ValidationSummary errors={errors} />

      {infoMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium rounded-md px-4 py-3">
          {infoMsg}
        </div>
      )}

      {/* TKC 1 Session Log Metadata */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F2744] border-b border-slate-100 pb-2">
          Maklumat Log Sesi (TKC 1)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Tarikh Sesi</label>
            <input
              type="date"
              disabled={isLocked}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Waktu Mula</label>
            <input
              type="text"
              disabled={isLocked}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Waktu Tamat</label>
            <input
              type="text"
              disabled={isLocked}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Lokasi Pertemuan</label>
            <input
              type="text"
              disabled={isLocked}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Kaedah Penyampaian</label>
            <select
              disabled={isLocked}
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
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Tandatangan Coachee (TKC 1)
            </label>
            <input
              type="text"
              disabled={isLocked || isSim}
              value={isSim ? 'SIMULASI' : coacheeSignatureStatus}
              onChange={(e) => setCoacheeSignatureStatus(e.target.value)}
              placeholder="Cth: Disahkan / Tandatangan Digital"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* GROW & Dialogue */}
      {isSim && !isLocked && (
        <div className="flex justify-end">
          <AIActionButton
            label="Jana Semula GROW & Dialog (AI)"
            loading={sectionAiLoading === 'dialogue'}
            disabled={aiLoading || sectionAiLoading !== null}
            onClick={() => void handleGenerateDialogueSection()}
            variant="secondary"
          />
        </div>
      )}

      <GrowPanel
        grow={growAnalysis}
        questions={sessionPlan.growQuestions}
        editable={!isLocked}
        onChange={setGrowAnalysis}
      />

      <CoachingDialoguePanel
        dialogue={dialogue}
        isSimulation={isSim}
        editable={!isLocked}
        onChange={setDialogue}
      />

      {/* TKC 3 */}
      {!isLocked && (
        <div className="flex justify-end">
          <AIActionButton
            label="Jana Draf TKC 3 (AI)"
            loading={sectionAiLoading === 'tkc3'}
            disabled={aiLoading || sectionAiLoading !== null}
            onClick={() => void handleGenerateTKC3Section()}
            variant="secondary"
          />
        </div>
      )}
      <TKC3Form
        value={tkc3}
        isSimulation={isSim}
        readOnly={isLocked}
        onChange={setTkc3}
      />

      {/* TKC 4 */}
      {!isLocked && (
        <div className="flex justify-end">
          <AIActionButton
            label="Jana Draf TKC 4 (AI)"
            loading={sectionAiLoading === 'tkc4'}
            disabled={aiLoading || sectionAiLoading !== null}
            onClick={() => void handleGenerateTKC4Section()}
            variant="secondary"
          />
        </div>
      )}
      <TKC4ActionPlanTable
        value={tkc4}
        mode={project.mode}
        sessionNumber={sessionNumber}
        agreedSessionCount={project.agreedSessionCount}
        readOnly={isLocked}
        onChange={setTkc4}
      />

      {/* TKC 5 */}
      {!isLocked && (
        <div className="flex justify-end">
          <AIActionButton
            label="Jana Draf TKC 5 (AI)"
            loading={sectionAiLoading === 'tkc5'}
            disabled={aiLoading || sectionAiLoading !== null}
            onClick={() => void handleGenerateTKC5Section()}
            variant="secondary"
          />
        </div>
      )}
      <TKC5ReflectionForm
        value={tkc5}
        isSimulation={isSim}
        readOnly={isLocked}
        onChange={setTkc5}
      />

      {!isLocked && (
        <div className="sticky bottom-4 bg-white border border-slate-300 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm no-print">
          <p className="text-xs text-slate-600">
            Status keselanjaran TKC 4:{' '}
            <strong className={clientContinuity.valid ? 'text-emerald-700' : 'text-red-700'}>
              {clientContinuity.valid ? 'Sah' : 'Perlu Pembetulan'}
            </strong>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => navigate(`/projects/${project.id}`)}
              className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
            >
              Kembali
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('Draf')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Draf</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('Disemak')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-700"
            >
              <span>Simpan & Tandakan Disemak</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('Dimuktamadkan')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Muktamadkan Rekod Sesi</span>
            </button>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
