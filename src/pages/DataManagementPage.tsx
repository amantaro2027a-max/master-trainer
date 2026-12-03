import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ValidationSummary } from '../components/ValidationSummary';
import {
  getTKC2,
  getTKC6,
  listAuditLogs,
  listCoachees,
  listCoaches,
  listProjects,
  listSessions,
} from '../lib/firestoreService';
import { validateTKC4AndDeriveContinuity } from '../shared/continuityEngine';
import type {
  AuditLogEntry,
  CoacheeProfile,
  CoachingProject,
  CoachingSession,
  CoachProfile,
  TKC2Contract,
  TKC6Feedback,
} from '../shared/tkcSchema';

interface ProjectIntegrityCheck {
  projectId: string;
  title: string;
  mode: 'SIMULASI' | 'REKOD_SEBENAR';
  sessionCount: number;
  agreedSessionCount: number;
  modeAligned: boolean;
  continuityOk: boolean;
  issues: string[];
}

export function DataManagementPage() {
  const [coaches, setCoaches] = useState<CoachProfile[]>([]);
  const [coachees, setCoachees] = useState<CoacheeProfile[]>([]);
  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [integrityRows, setIntegrityRows] = useState<ProjectIntegrityCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [c, ce, p] = await Promise.all([listCoaches(), listCoachees(), listProjects()]);
        setCoaches(c);
        setCoachees(ce);
        setProjects(p);

        const checks = await Promise.all(
          p.map(async (proj): Promise<ProjectIntegrityCheck> => {
            const [tkc2, sessions, tkc6] = await Promise.all([
              getTKC2(proj.id),
              listSessions(proj.id),
              getTKC6(proj.id),
            ]);

            const issues: string[] = [];
            const modeAligned =
              (!tkc2 || tkc2.mode === proj.mode) &&
              (!tkc6 || tkc6.mode === proj.mode) &&
              sessions.every((s) => s.mode === proj.mode);

            if (!modeAligned) {
              issues.push('Mod sub-rekod tidak sepadan dengan mod projek.');
            }

            let continuityOk = true;
            const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
            for (let i = 0; i < sorted.length; i++) {
              const s = sorted[i];
              if (s.sessionNumber !== i + 1) {
                continuityOk = false;
                issues.push(`Turutan sesi tidak berturutan pada Sesi ${s.sessionNumber}.`);
              }
              const res = validateTKC4AndDeriveContinuity({
                mode: proj.mode,
                sessionNumber: s.sessionNumber,
                agreedSessionCount: proj.agreedSessionCount,
                tkc4: s.tkc4,
                declaredNextSessionFocus: s.nextSessionFocus,
              });
              if (!res.valid) {
                continuityOk = false;
                issues.push(`Sesi ${s.sessionNumber}: ${res.errors[0]}`);
              }
              if (i < sorted.length - 1) {
                const nextS = sorted[i + 1];
                if (s.nextSessionFocus && nextS.sessionFocusSource !== s.nextSessionFocus) {
                  continuityOk = false;
                  issues.push(
                    `Fokus Sesi ${nextS.sessionNumber} tidak sepadan dengan tindakan belum selesai Sesi ${s.sessionNumber}.`
                  );
                }
              }
            }

            return {
              projectId: proj.id,
              title: proj.title,
              mode: proj.mode,
              sessionCount: sorted.length,
              agreedSessionCount: proj.agreedSessionCount,
              modeAligned,
              continuityOk,
              issues,
            };
          })
        );
        setIntegrityRows(checks);
      } catch (err) {
        setErrors([err instanceof Error ? err.message : 'Gagal memuatkan analisis data.']);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const handleBackupJson = async () => {
    setExporting(true);
    setErrors([]);
    try {
      const projectDetails: Array<{
        projectId: string;
        mode: CoachingProject['mode'];
        tkc2: TKC2Contract | null;
        sessions: CoachingSession[];
        tkc6: TKC6Feedback | null;
        auditLogs: AuditLogEntry[];
      }> = await Promise.all(
        projects.map(async (p) => {
          const [tkc2, sessions, tkc6, auditLogs] = await Promise.all([
            getTKC2(p.id),
            listSessions(p.id),
            getTKC6(p.id),
            listAuditLogs(p.id),
          ]);
          return {
            projectId: p.id,
            mode: p.mode,
            tkc2,
            sessions,
            tkc6,
            auditLogs,
          };
        })
      );
      const bundle = {
        exportedAt: new Date().toISOString(),
        coaches,
        coachees,
        simulationProjects: projects.filter((p) => p.mode === 'SIMULASI'),
        actualProjects: projects.filter((p) => p.mode === 'REKOD_SEBENAR'),
        projectDetails,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TKC_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana sandaran JSON.']);
    } finally {
      setExporting(false);
    }
  };

  const simCount = projects.filter((p) => p.mode === 'SIMULASI').length;
  const realCount = projects.filter((p) => p.mode === 'REKOD_SEBENAR').length;

  return (
    <AppLayout breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Pengurusan Data' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pengurusan Data & Pengasingan Mod</h1>
          <p className="text-sm text-slate-600">
            Semak integriti pengasingan data antara Mod Simulasi dan Rekod Sebenar serta muat turun sandaran JSON lengkap.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || exporting}
          onClick={() => void handleBackupJson()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? 'Menyediakan Sandaran...' : 'Muat Turun Sandaran JSON'}</span>
        </button>
      </div>

      <ValidationSummary errors={errors} />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Profil Coach</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">{coaches.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Profil Coachee</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">{coachees.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Projek Rekod Sebenar</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">{realCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Projek Mod Simulasi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{simCount}</p>
        </div>
      </div>

      {/* Live Data Integrity Audit */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Semakan Integriti Mod & Keselanjaran Projek
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Menjalankan pengauditan rekod...</p>
        ) : integrityRows.length === 0 ? (
          <p className="text-xs text-slate-500">Tiada projek untuk diaudit.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3">Projek</th>
                  <th className="py-2.5 px-3">Mod</th>
                  <th className="py-2.5 px-3">Sesi</th>
                  <th className="py-2.5 px-3">Pengasingan Mod</th>
                  <th className="py-2.5 px-3">Keselanjaran TKC 4</th>
                  <th className="py-2.5 px-3">Catatan Semakan</th>
                </tr>
              </thead>
              <tbody>
                {integrityRows.map((row) => (
                  <tr key={row.projectId} className="border-b border-slate-100 last:border-b-0">
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      <Link to={`/projects/${row.projectId}`} className="hover:text-teal-700 underline">
                        {row.title}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-mono">{row.mode}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {row.sessionCount}/{row.agreedSessionCount}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.modeAligned ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sah
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <ShieldAlert className="w-3.5 h-3.5" /> Ralat
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.continuityOk ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sah
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <ShieldAlert className="w-3.5 h-3.5" /> Perlu Semakan
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {row.issues.length ? row.issues.join(' ') : 'Semua rekod TKC sepadan dan teratur.'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Polisi Pengasingan & Keselamatan Data</h2>
        <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1.5">
          <li>
            Setiap rekod projek, kontrak TKC 2, sesi TKC 1/3/4/5, dan maklum balas TKC 6 menyimpan medan wajib <code className="font-mono text-xs">mode</code> yang dikuatkuasakan oleh peraturan Firestore.
          </li>
          <li>
            Mod Simulasi tidak boleh ditukar kepada Mod Rekod Sebenar selepas projek dicipta dan setiap dokumen eksport memaparkan label pengesahan simulasi.
          </li>
          <li>
            Setiap pengguna hanya boleh membaca dan mengubah rekod milik UID akaun masing-masing.
          </li>
        </ul>
      </div>
    </AppLayout>
  );
}
