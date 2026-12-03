import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Play } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { AIActionButton } from '../components/AIActionButton';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import {
  apiGenerateContract,
  apiGenerateFinalReport,
  apiGenerateSimulatedSession,
  apiGenerateSimulatedTKC6,
} from '../lib/apiClient';
import {
  getTKC2,
  getTKC6,
  listProjects,
  listSessions,
  saveSession,
  saveTKC2,
  saveTKC6,
  updateProjectFields,
} from '../lib/firestoreService';
import {
  DEFAULT_TKC2_PRINCIPLES,
  type CoachingProject,
  type CoachingSession,
} from '../shared/tkcSchema';

export function AISimulationPage() {
  const { profile } = useAuth();
  const [simProjects, setSimProjects] = useState<CoachingProject[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [logSteps, setLogSteps] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const loadProjects = async () => {
    setLoading(true);
    setErrors([]);
    try {
      const all = await listProjects();
      const sims = all.filter((p) => p.mode === 'SIMULASI');
      setSimProjects(sims);
      if (sims.length && !selectedId) {
        setSelectedId(sims[0].id);
      }
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal memuatkan projek simulasi.']);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProjects();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setSessions([]);
      return;
    }
    listSessions(selectedId)
      .then(setSessions)
      .catch((err) => {
        setErrors([err instanceof Error ? err.message : 'Gagal memuatkan sesi simulasi.']);
      });
  }, [selectedId]);

  const selectedProject = simProjects.find((p) => p.id === selectedId) || null;

  const ensureSimContract = async (proj: CoachingProject, appendLog: (msg: string) => void) => {
    const existingContract = await getTKC2(proj.id);
    if (!existingContract) {
      appendLog('Menjana Kontrak Coaching TKC 2 (Simulasi)...');
      const cDraft = await apiGenerateContract({
        coachName: proj.coachName,
        coacheeName: proj.coacheeName,
        coachingModel: proj.coachingModel,
        agreedSessionCount: proj.agreedSessionCount,
        coachingIssue: proj.coachingIssue,
        model: profile?.preferredModel,
      });
      const firstDate = proj.plannedDates[0] || new Date().toISOString().slice(0, 10);
      await saveTKC2(
        proj.id,
        {
          mode: 'SIMULASI',
          coachName: proj.coachName,
          coacheeName: proj.coacheeName,
          firstSessionDate: firstDate,
          agreedSessionCount: proj.agreedSessionCount,
          coachResponsibilities: cDraft.coachResponsibilities,
          coacheeResponsibilities: cDraft.coacheeResponsibilities,
          coachingStyle: cDraft.coachingStyle,
          coachingModel: proj.coachingModel,
          confidentialityAgreement: cDraft.confidentialityAgreement,
          mutualCommitment: cDraft.mutualCommitment,
          reschedulingNotice: DEFAULT_TKC2_PRINCIPLES.reschedulingNotice,
          coachSignatureName: `${proj.coachName} (SIMULASI)`,
          coachSignatureDate: firstDate,
          coacheeSignatureName: `${proj.coacheeName} (SIMULASI)`,
          coacheeSignatureDate: firstDate,
          approvalStatus: 'Disemak',
        },
        true
      );
    }
  };

  const runNextSingleSession = async () => {
    if (!selectedProject || selectedProject.status === 'Selesai') return;
    setErrors([]);
    setLogSteps([]);
    setRunning(true);
    try {
      const proj = selectedProject;
      const appendLog = (msg: string) => setLogSteps((prev) => [...prev, msg]);
      await ensureSimContract(proj, appendLog);

      const currentSessions = await listSessions(proj.id);
      const num = currentSessions.length + 1;
      if (num > proj.agreedSessionCount) {
        setErrors(['Kesemua sesi dalam kontrak simulasi telah lengkap.']);
        return;
      }

      appendLog(`Menjana Sesi ${num}/${proj.agreedSessionCount} (GROW, Dialog, TKC 3–5)...`);
      const res = await apiGenerateSimulatedSession({
        mode: 'SIMULASI',
        projectTitle: proj.title,
        coachName: proj.coachName,
        coacheeName: proj.coacheeName,
        coacheePosition: proj.coacheePosition,
        organization: proj.organization,
        coachingIssue: proj.coachingIssue,
        desiredOutcome: proj.desiredOutcome,
        coachingModel: proj.coachingModel,
        sessionNumber: num,
        agreedSessionCount: proj.agreedSessionCount,
        existingSessions: currentSessions.map((s) => ({
          sessionNumber: s.sessionNumber,
          tkc4: s.tkc4,
          nextSessionFocus: s.nextSessionFocus,
        })),
        model: profile?.preferredModel,
      });

      const d = res.data;
      const sessDate = proj.plannedDates[num - 1] || new Date().toISOString().slice(0, 10);
      const isFinal = num >= proj.agreedSessionCount;

      await saveSession(
        proj.id,
        {
          mode: 'SIMULASI',
          sessionNumber: num,
          date: sessDate,
          startTime: '8.00mlm',
          endTime: '9.15mlm',
          location: 'GM',
          deliveryMethod: proj.deliveryMethod,
          coacheeSignatureStatus: 'SIMULASI',
          sessionFocusSource: res.sessionFocusSource,
          sessionPlan: {
            sessionTitle: d.sessionTitle,
            objectives: d.objectives,
            growQuestions: d.growQuestions,
          },
          growAnalysis: d.grow,
          dialogue: d.dialogue,
          tkc3: {
            coacheeName: proj.coacheeName,
            date: sessDate,
            sessionNumber: num,
            fokusCoaching: d.tkc3.fokusCoaching,
            tujuanSesiCoaching: d.tkc3.tujuanSesiCoaching,
            hasilDaripadaSesiCoaching: d.tkc3.hasilDaripadaSesiCoaching,
            mentalSketchNotes: d.tkc3.mentalSketchNotes,
            coachSignature: `${proj.coachName} [SIMULASI]`,
          },
          tkc4: {
            coacheeName: proj.coacheeName,
            date: sessDate,
            goal: d.tkc4.goal,
            actions: d.tkc4.actions.map((a, idx) => ({
              actionId: `act-${num}-${idx + 1}`,
              actionText: a.actionText,
              evidenceText: a.evidenceText,
              status: a.status,
              followUpNote: a.followUpNote,
            })),
            fuftSummary: '',
          },
          tkc5: {
            date: sessDate,
            sessionNumber: num,
            pengendalianSesiCoaching: d.tkc5.pengendalianSesiCoaching,
            keberhasilanCoaching: d.tkc5.keberhasilanCoaching,
            catatanRefleksi: d.tkc5.catatanRefleksi,
            perlukanPenambahbaikan: d.tkc5.perlukanPenambahbaikan,
          },
          nextSessionFocus: d.nextSessionFocus,
          recordStatus: 'Disemak',
        },
        undefined,
        isFinal ? d.nextSessionFocus : undefined
      );

      appendLog(
        `Sesi ${num} disimpan. Tindakan belum selesai: "${d.nextSessionFocus}" → ${
          isFinal ? 'Susulan Pasca-Kitaran' : `Fokus Sesi ${num + 1}`
        }`
      );
      const updated = await listSessions(proj.id);
      setSessions(updated);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Penjanaan sesi simulasi gagal.']);
    } finally {
      setRunning(false);
    }
  };

  const runFullCycleSimulation = async () => {
    if (!selectedProject) return;
    setErrors([]);
    setLogSteps([]);
    setRunning(true);

    try {
      const proj = selectedProject;
      const appendLog = (msg: string) => setLogSteps((prev) => [...prev, msg]);

      // 1. Ensure TKC 2 exists
      const existingContract = await getTKC2(proj.id);
      if (!existingContract) {
        appendLog('Menjana Kontrak Coaching TKC 2 (Simulasi)...');
        const cDraft = await apiGenerateContract({
          coachName: proj.coachName,
          coacheeName: proj.coacheeName,
          coachingModel: proj.coachingModel,
          agreedSessionCount: proj.agreedSessionCount,
          coachingIssue: proj.coachingIssue,
          model: profile?.preferredModel,
        });
        const firstDate = proj.plannedDates[0] || new Date().toISOString().slice(0, 10);
        await saveTKC2(
          proj.id,
          {
            mode: 'SIMULASI',
            coachName: proj.coachName,
            coacheeName: proj.coacheeName,
            firstSessionDate: firstDate,
            agreedSessionCount: proj.agreedSessionCount,
            coachResponsibilities: cDraft.coachResponsibilities,
            coacheeResponsibilities: cDraft.coacheeResponsibilities,
            coachingStyle: cDraft.coachingStyle,
            coachingModel: proj.coachingModel,
            confidentialityAgreement: cDraft.confidentialityAgreement,
            mutualCommitment: cDraft.mutualCommitment,
            reschedulingNotice: DEFAULT_TKC2_PRINCIPLES.reschedulingNotice,
            coachSignatureName: `${proj.coachName} (SIMULASI)`,
            coachSignatureDate: firstDate,
            coacheeSignatureName: `${proj.coacheeName} (SIMULASI)`,
            coacheeSignatureDate: firstDate,
            approvalStatus: 'Disemak',
          },
          true
        );
      }

      // 2. Sequentially generate remaining sessions enforcing exact TKC 4 continuity
      let currentSessions = await listSessions(proj.id);
      for (let num = currentSessions.length + 1; num <= proj.agreedSessionCount; num++) {
        appendLog(`Menjana Sesi ${num}/${proj.agreedSessionCount} (GROW, Dialog, TKC 3–5)...`);
        const res = await apiGenerateSimulatedSession({
          mode: 'SIMULASI',
          projectTitle: proj.title,
          coachName: proj.coachName,
          coacheeName: proj.coacheeName,
          coacheePosition: proj.coacheePosition,
          organization: proj.organization,
          coachingIssue: proj.coachingIssue,
          desiredOutcome: proj.desiredOutcome,
          coachingModel: proj.coachingModel,
          sessionNumber: num,
          agreedSessionCount: proj.agreedSessionCount,
          existingSessions: currentSessions.map((s) => ({
            sessionNumber: s.sessionNumber,
            tkc4: s.tkc4,
            nextSessionFocus: s.nextSessionFocus,
          })),
          model: profile?.preferredModel,
        });

        const d = res.data;
        const sessDate = proj.plannedDates[num - 1] || new Date().toISOString().slice(0, 10);
        const isFinal = num >= proj.agreedSessionCount;

        await saveSession(
          proj.id,
          {
            mode: 'SIMULASI',
            sessionNumber: num,
            date: sessDate,
            startTime: '8.00mlm',
            endTime: '9.15mlm',
            location: 'GM',
            deliveryMethod: proj.deliveryMethod,
            coacheeSignatureStatus: 'SIMULASI',
            sessionFocusSource: res.sessionFocusSource,
            sessionPlan: {
              sessionTitle: d.sessionTitle,
              objectives: d.objectives,
              growQuestions: d.growQuestions,
            },
            growAnalysis: d.grow,
            dialogue: d.dialogue,
            tkc3: {
              coacheeName: proj.coacheeName,
              date: sessDate,
              sessionNumber: num,
              fokusCoaching: d.tkc3.fokusCoaching,
              tujuanSesiCoaching: d.tkc3.tujuanSesiCoaching,
              hasilDaripadaSesiCoaching: d.tkc3.hasilDaripadaSesiCoaching,
              mentalSketchNotes: d.tkc3.mentalSketchNotes,
              coachSignature: `${proj.coachName} [SIMULASI]`,
            },
            tkc4: {
              coacheeName: proj.coacheeName,
              date: sessDate,
              goal: d.tkc4.goal,
              actions: d.tkc4.actions.map((a, idx) => ({
                actionId: `act-${num}-${idx + 1}`,
                actionText: a.actionText,
                evidenceText: a.evidenceText,
                status: a.status,
                followUpNote: a.followUpNote,
              })),
              fuftSummary: '',
            },
            tkc5: {
              date: sessDate,
              sessionNumber: num,
              pengendalianSesiCoaching: d.tkc5.pengendalianSesiCoaching,
              keberhasilanCoaching: d.tkc5.keberhasilanCoaching,
              catatanRefleksi: d.tkc5.catatanRefleksi,
              perlukanPenambahbaikan: d.tkc5.perlukanPenambahbaikan,
            },
            nextSessionFocus: d.nextSessionFocus,
            recordStatus: 'Disemak',
          },
          undefined,
          isFinal ? d.nextSessionFocus : undefined
        );

        appendLog(
          `Sesi ${num} disimpan. Tindakan belum selesai: "${d.nextSessionFocus}" → ${
            isFinal ? 'Susulan Pasca-Kitaran' : `Fokus Sesi ${num + 1}`
          }`
        );
        currentSessions = await listSessions(proj.id);
        setSessions(currentSessions);
      }

      // 3. Generate TKC 6 Simulation Feedback if missing
      const existingTkc6 = await getTKC6(proj.id);
      if (!existingTkc6 && currentSessions.length >= proj.agreedSessionCount) {
        appendLog('Menjana Maklum Balas Coachee TKC 6 (Simulasi)...');
        const fDraft = await apiGenerateSimulatedTKC6({
          mode: 'SIMULASI',
          coacheeName: proj.coacheeName,
          coacheePosition: proj.coacheePosition,
          coachingIssue: proj.coachingIssue,
          agreedSessionCount: proj.agreedSessionCount,
          model: profile?.preferredModel,
        });
        await saveTKC6(
          proj.id,
          {
            mode: 'SIMULASI',
            coacheeName: proj.coacheeName,
            completedCycleConfirmed: true,
            ...fDraft,
            submittedBy: `${proj.coacheeName} (SIMULASI)`,
            recordStatus: 'Disemak',
          },
          true
        );
      }

      // 4. Generate Final Executive Summary
      appendLog('Menjana Ringkasan Eksekutif Laporan Akhir...');
      const lastSession = currentSessions[currentSessions.length - 1];
      const report = await apiGenerateFinalReport({
        mode: 'SIMULASI',
        projectTitle: proj.title,
        coachName: proj.coachName,
        coacheeName: proj.coacheeName,
        coacheePosition: proj.coacheePosition,
        organization: proj.organization,
        coachingIssue: proj.coachingIssue,
        postCycleFollowUp: lastSession?.nextSessionFocus || '',
        sessionsSummary: currentSessions.map((s) => ({
          sessionNumber: s.sessionNumber,
          date: s.date,
          tkc3: s.tkc3,
          tkc4: s.tkc4,
          tkc5: s.tkc5,
        })),
        model: profile?.preferredModel,
      });

      await updateProjectFields(
        proj.id,
        { executiveSummary: report.executiveSummary },
        'Simulasi kitaran penuh AI diselesaikan.'
      );
      appendLog('Simulasi kitaran penuh selesai! Sedia untuk semakan & eksport Word/PDF.');
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Simulasi AI terhenti kerana ralat.']);
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppLayout
      breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Simulasi AI' }]}
      primaryAction={{ label: 'Projek Simulasi Baharu', to: '/projects/new' }}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Enjin Simulasi Coaching AI (Mod Simulasi)</h1>
        <p className="text-sm text-slate-600">
          Jalankan simulasi kitaran penuh berturutan menggunakan Model GROW dan penguatkuasaan keselanjaran tepat TKC 4.
        </p>
      </div>

      {loading ? (
        <div className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : simProjects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">
            Tiada projek berstatus MOD SIMULASI ditemui.
          </p>
          <p className="text-xs text-slate-500">
            Projek Mod Rekod Sebenar diasingkan daripada enjin simulasi automatik. Sila cipta projek Mod Simulasi.
          </p>
          <Link
            to="/projects/new"
            className="inline-flex items-center px-4 py-2 bg-[#0F2744] text-white text-xs font-medium rounded-md"
          >
            Cipta Projek Simulasi
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Pilih Projek Mod Simulasi
              </label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {simProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.agreedSessionCount} sesi)
                  </option>
                ))}
              </select>
            </div>

            {selectedProject && (
              <div className="text-xs text-slate-600 space-y-2 border-t border-slate-100 pt-4">
                <p><strong>Coach:</strong> {selectedProject.coachName}</p>
                <p><strong>Coachee:</strong> {selectedProject.coacheeName}</p>
                <p><strong>Isu:</strong> {selectedProject.coachingIssue}</p>
                <p className="font-mono">
                  <strong>Kemajuan:</strong> {sessions.length}/{selectedProject.agreedSessionCount} sesi
                </p>

                <div className="pt-3 flex flex-col gap-2">
                  <AIActionButton
                    label={
                      sessions.length >= selectedProject.agreedSessionCount
                        ? 'Kitaran Simulasi Lengkap'
                        : 'Jalankan Simulasi Kitaran Penuh (AI)'
                    }
                    loading={running}
                    disabled={
                      selectedProject.status === 'Selesai' ||
                      sessions.length >= selectedProject.agreedSessionCount
                    }
                    onClick={() => void runFullCycleSimulation()}
                  />
                  {sessions.length < selectedProject.agreedSessionCount &&
                    selectedProject.status !== 'Selesai' && (
                      <AIActionButton
                        label={`Jana Sesi Seterusnya Sahaja (Sesi ${sessions.length + 1})`}
                        loading={running}
                        onClick={() => void runNextSingleSession()}
                        variant="secondary"
                      />
                    )}
                  <Link
                    to={`/projects/${selectedProject.id}`}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Buka Ruang Kerja Projek</span>
                  </Link>
                </div>
              </div>
            )}

            <ValidationSummary errors={errors} />

            {logSteps.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-slate-800">Kemajuan Pelaksanaan:</p>
                {logSteps.map((step, i) => (
                  <p key={i} className="text-slate-600 flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              Rantaian Keselanjaran TKC 4 Merentas Sesi
            </h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-slate-500">
                Klik "Jalankan Simulasi Kitaran Penuh (AI)" untuk menjana kesemua sesi mengikut kontrak secara automatik.
              </p>
            ) : (
              <div className="space-y-4">
                {sessions.map((s) => (
                  <div key={s.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0F2744] font-mono">
                        Sesi {s.sessionNumber} ({s.date})
                      </span>
                      <Link
                        to={`/projects/${selectedProject?.id}/sessions/${s.id}`}
                        className="text-xs font-semibold text-teal-700 hover:underline"
                      >
                        Sunting Sesi
                      </Link>
                    </div>
                    <p className="text-xs text-slate-700">
                      <strong>Fokus TKC 3:</strong> {s.tkc3.fokusCoaching}
                    </p>
                    <div className="space-y-1">
                      {s.tkc4.actions.map((a, idx) => (
                        <p key={idx} className="text-xs text-slate-600">
                          <span
                            className={`font-semibold ${
                              a.status === 'Belum Selesai' ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            [{a.status}]
                          </span>{' '}
                          {a.actionText}
                        </p>
                      ))}
                    </div>
                    {s.nextSessionFocus && (
                      <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-xs text-teal-800 font-medium">
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {selectedProject && s.sessionNumber >= selectedProject.agreedSessionCount
                            ? 'Susulan Pasca-Kitaran: '
                            : `Fokus Sesi ${s.sessionNumber + 1}: `}
                          {s.nextSessionFocus}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
