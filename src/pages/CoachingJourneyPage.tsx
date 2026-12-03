import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { SessionTimeline } from '../components/SessionTimeline';
import { ValidationSummary } from '../components/ValidationSummary';
import { getTKC2, getTKC6, listProjects, listSessions } from '../lib/firestoreService';
import type {
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC6Feedback,
} from '../shared/tkcSchema';

export function CoachingJourneyPage() {
  const [searchParams] = useSearchParams();
  const queryProjectId = searchParams.get('projectId') || '';

  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tkc2, setTkc2] = useState<TKC2Contract | null>(null);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [tkc6, setTkc6] = useState<TKC6Feedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  const loadData = async (pid: string) => {
    setLoading(true);
    setErrors([]);
    try {
      const [c, s, f] = await Promise.all([getTKC2(pid), listSessions(pid), getTKC6(pid)]);
      setTkc2(c);
      setSessions(s);
      setTkc6(f);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal memuatkan data perjalanan coaching.']);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setErrors([]);
      try {
        const list = await listProjects();
        setProjects(list);
        if (list.length) {
          const matched = queryProjectId && list.some((p) => p.id === queryProjectId);
          const initialId = matched ? queryProjectId : list[0].id;
          setSelectedId(initialId);
          await loadData(initialId);
        } else {
          setLoading(false);
        }
      } catch (err) {
        setErrors([err instanceof Error ? err.message : 'Gagal memuatkan senarai projek coaching.']);
        setLoading(false);
      }
    };
    void init();
  }, [queryProjectId]);

  const project = projects.find((p) => p.id === selectedId) || null;

  return (
    <AppLayout breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Coaching Journey' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Coaching Journey & Keselanjaran Sesi</h1>
          <p className="text-sm text-slate-600">
            Pantau aliran langkah demi langkah daripada penyediaan profil hingga laporan akhir serta pautan TKC 4 merentas sesi.
          </p>
        </div>
        {projects.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              void loadData(e.target.value);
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

      {loading ? (
        <div className="h-48 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : !project ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
          Tiada projek coaching untuk dipaparkan.{' '}
          <Link to="/projects/new" className="text-teal-700 font-semibold underline">
            Cipta Projek
          </Link>
        </div>
      ) : (
        <SessionTimeline project={project} tkc2={tkc2} sessions={sessions} tkc6={tkc6} />
      )}
    </AppLayout>
  );
}
