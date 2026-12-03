import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FolderKanban,
  Layers,
  Users,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { DashboardStatCard } from '../components/DashboardStatCard';
import { ProjectCard } from '../components/ProjectCard';
import { ValidationSummary } from '../components/ValidationSummary';
import { listCoachees, listProjects, listSessions } from '../lib/firestoreService';
import type { CoacheeProfile, CoachingProject, CoachingSession } from '../shared/tkcSchema';

export function DashboardPage() {
  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [coachees, setCoachees] = useState<CoacheeProfile[]>([]);
  const [sessionsByProject, setSessionsByProject] = useState<Record<string, CoachingSession[]>>({});
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | 'SIMULASI' | 'REKOD_SEBENAR'>('ALL');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [projList, coacheeList] = await Promise.all([listProjects(), listCoachees()]);
        if (!active) return;
        setProjects(projList);
        setCoachees(coacheeList);

        const entries = await Promise.all(
          projList.map(async (p) => [p.id, await listSessions(p.id)] as const)
        );
        if (!active) return;
        setSessionsByProject(Object.fromEntries(entries));
      } catch (err) {
        if (active) {
          setErrors([err instanceof Error ? err.message : 'Gagal memuatkan data dashboard.']);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filteredProjects =
    modeFilter === 'ALL' ? projects : projects.filter((p) => p.mode === modeFilter);

  const activeProjects = filteredProjects.filter((p) => p.status === 'Aktif' || p.status === 'Draf').length;
  const completedProjects = filteredProjects.filter((p) => p.status === 'Selesai').length;

  const allSessions = filteredProjects.flatMap((p) => sessionsByProject[p.id] || []);
  const allActions = allSessions.flatMap((s) => s.tkc4?.actions || []);
  const pendingActions = allActions.filter((a) => a.status === 'Belum Selesai').length;
  const completedActions = allActions.filter((a) => a.status === 'Selesai').length;

  const upcomingSessions = filteredProjects
    .filter((p) => p.status !== 'Selesai')
    .flatMap((p) => {
      const doneNums = new Set((sessionsByProject[p.id] || []).map((s) => s.sessionNumber));
      return p.plannedDates
        .map((dt, idx) => ({
          projectId: p.id,
          projectTitle: p.title,
          coacheeName: p.coacheeName,
          mode: p.mode,
          sessionNumber: idx + 1,
          date: dt,
        }))
        .filter((item) => !doneNums.has(item.sessionNumber) && Boolean(item.date));
    });

  return (
    <AppLayout
      breadcrumbs={[{ label: 'Dashboard' }]}
      primaryAction={{ label: 'Projek Baharu', to: '/projects/new' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Ringkasan Pengurusan Coaching TKC
          </h1>
          <p className="text-sm text-slate-600">
            Statistik langsung daripada pangkalan data projek, sesi dan pelan tindakan TKC 4.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'ALL', label: 'Semua Mod' },
              { id: 'REKOD_SEBENAR', label: 'Rekod Sebenar' },
              { id: 'SIMULASI', label: 'Mod Simulasi' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                modeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <ValidationSummary errors={errors} />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardStatCard
              label="Jumlah Projek Coaching"
              value={filteredProjects.length}
              subtitle="Rekod projek berdaftar"
              icon={FolderKanban}
              tone="navy"
            />
            <DashboardStatCard
              label="Projek Aktif & Draf"
              value={activeProjects}
              subtitle="Sedang berjalan"
              icon={Layers}
              tone="teal"
            />
            <DashboardStatCard
              label="Projek Selesai"
              value={completedProjects}
              subtitle="Kitaran lengkap TKC 6"
              icon={CheckCircle2}
              tone="teal"
            />
            <DashboardStatCard
              label="Jumlah Sesi Coaching"
              value={allSessions.length}
              subtitle="Direkod dalam TKC 1"
              icon={CalendarClock}
              tone="navy"
            />
            <DashboardStatCard
              label="Bilangan Coachee"
              value={coachees.length}
              subtitle="Profil Coachee berdaftar"
              icon={Users}
              tone="slate"
            />
            <DashboardStatCard
              label="Tindakan Belum Selesai"
              value={pendingActions}
              subtitle="Pelan TKC 4 aktif"
              icon={Clock}
              tone="amber"
            />
            <DashboardStatCard
              label="Tindakan Selesai"
              value={completedActions}
              subtitle="Eviden TKC 4 disahkan"
              icon={ClipboardCheck}
              tone="teal"
            />
            <DashboardStatCard
              label="Sesi Akan Datang"
              value={upcomingSessions.length}
              subtitle="Mengikut tarikh dirancang"
              icon={CalendarClock}
              tone="slate"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Projek Dikemas Kini Terkini
                </h2>
                <Link to="/projects" className="text-xs font-semibold text-teal-700 hover:underline">
                  Lihat Semua Projek
                </Link>
              </div>
              {filteredProjects.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
                  <p className="text-sm font-medium text-slate-800">
                    Tiada projek coaching lagi dalam kategori ini.
                  </p>
                  <p className="text-xs text-slate-500">
                    Mulakan dengan mencipta profil Coach & Coachee, kemudian bina projek coaching pertama anda.
                  </p>
                  <Link
                    to="/projects/new"
                    className="inline-flex items-center px-4 py-2 bg-[#0F2744] text-white text-xs font-medium rounded-md hover:bg-[#1a3a63]"
                  >
                    Cipta Projek Coaching
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredProjects.slice(0, 6).map((p) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      completedSessions={(sessionsByProject[p.id] || []).length}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 h-fit">
              <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
                Jadual Sesi Akan Datang
              </h2>
              {upcomingSessions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Tiada sesi berjadual tertunggak buat masa ini.
                </p>
              ) : (
                <ul className="space-y-3">
                  {upcomingSessions.slice(0, 6).map((u, i) => (
                    <li
                      key={`${u.projectId}-${u.sessionNumber}-${i}`}
                      className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                    >
                      <Link to={`/projects/${u.projectId}`} className="block hover:text-teal-700">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          Sesi {u.sessionNumber} · {u.projectTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {u.date} · {u.coacheeName} · {u.mode}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </AppLayout>
  );
}
