import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ProjectCard } from '../components/ProjectCard';
import { ValidationSummary } from '../components/ValidationSummary';
import { listProjects, listSessions } from '../lib/firestoreService';
import type { CoachingProject } from '../shared/tkcSchema';

export function ProjectListPage() {
  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [sessionCounts, setSessionCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | 'SIMULASI' | 'REKOD_SEBENAR'>('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setErrors([]);
      try {
        const list = await listProjects();
        if (!active) return;
        setProjects(list);
        const counts = await Promise.all(
          list.map(async (p) => [p.id, (await listSessions(p.id)).length] as const)
        );
        if (!active) return;
        setSessionCounts(Object.fromEntries(counts));
      } catch (err) {
        if (active) {
          setErrors([err instanceof Error ? err.message : 'Gagal memuatkan senarai projek coaching.']);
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

  const filtered = projects.filter((p) => {
    if (modeFilter !== 'ALL' && p.mode !== modeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.coacheeName.toLowerCase().includes(q) ||
        p.coachingIssue.toLowerCase().includes(q) ||
        p.organization.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AppLayout
      breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Projek Coaching' }]}
      primaryAction={{ label: 'Projek Baharu', to: '/projects/new' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Senarai Projek Coaching</h1>
          <p className="text-sm text-slate-600">
            Projek Simulasi dan Rekod Sebenar dipisahkan secara automatik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tajuk, coachee, sekolah..."
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600 w-64"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'REKOD_SEBENAR', label: 'Rekod Sebenar' },
                { id: 'SIMULASI', label: 'Simulasi' },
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
      </div>

      <ValidationSummary errors={errors} />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">Tiada projek sepadan ditemui.</p>
          <Link
            to="/projects/new"
            className="inline-flex items-center px-4 py-2 bg-[#0F2744] text-white text-xs font-medium rounded-md"
          >
            Bina Projek Coaching Baharu
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              completedSessions={sessionCounts[p.id] || 0}
            />
          ))}
        </div>
      )}
    </AppLayout>
  );
}
