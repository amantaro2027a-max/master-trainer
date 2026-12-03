import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText, Loader2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { apiDownloadExport, type ExportType } from '../lib/apiClient';
import { getTKC2, getTKC6, listProjects, listSessions } from '../lib/firestoreService';
import type {
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC6Feedback,
} from '../shared/tkcSchema';

const EXPORT_ITEMS: Array<{ type: ExportType; title: string; desc: string; perSession?: boolean }> = [
  { type: 'full_package', title: 'Pakej Lengkap TKC 1 – TKC 6', desc: 'Semua borang rasmi daripada Borang Taksiran hingga TKC 6 dalam satu dokumen A4.' },
  { type: 'tkc1', title: 'TKC 1 – Log Coaching', desc: 'Jadual log sesi coaching lengkap dengan tarikh, masa, lokasi dan kaedah.' },
  { type: 'tkc2', title: 'TKC 2 – Kontrak Coaching', desc: 'Perjanjian peranan, gaya coaching, kerahsiaan dan notis 48 jam.' },
  { type: 'tkc3', title: 'TKC 3 – Borang Lakaran Minda Coach', desc: 'Fokus, Tujuan dan Hasil Sesi Coaching.', perSession: true },
  { type: 'tkc4', title: 'TKC 4 – Pelan Tindakan Coachee (Way Forward)', desc: 'Matlamat, Tindakan, Eviden dan catatan FUFT.', perSession: true },
  { type: 'tkc5', title: 'TKC 5 – Refleksi Coach', desc: 'Domain pengendalian, keberhasilan, catatan refleksi dan penambahbaikan.', perSession: true },
  { type: 'tkc6', title: 'TKC 6 – Borang Maklum Balas Coachee', desc: 'Penilaian pasca-kitaran oleh Coachee.' },
  { type: 'simulation_report', title: 'Laporan Simulasi Coaching', desc: 'Mengandungi analisis GROW dan transkrip dialog penuh bagi projek simulasi.' },
  { type: 'executive_summary', title: 'Ringkasan Eksekutif Projek Coaching', desc: 'Rumusan keseluruhan impak dan susulan pasca-kitaran.' },
];

export function ExportPage() {
  const [searchParams] = useSearchParams();
  const queryProjectId = searchParams.get('projectId') || '';

  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tkc2, setTkc2] = useState<TKC2Contract | null>(null);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [tkc6, setTkc6] = useState<TKC6Feedback | null>(null);
  const [sessionFilter, setSessionFilter] = useState('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (pid: string) => {
    setLoading(true);
    setError(null);
    try {
      const [c, s, f] = await Promise.all([getTKC2(pid), listSessions(pid), getTKC6(pid)]);
      setTkc2(c);
      setSessions(s);
      setTkc6(f);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuatkan data dokumen projek.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setError(null);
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
        setError(err instanceof Error ? err.message : 'Gagal memuatkan senarai projek untuk eksport.');
        setLoading(false);
      }
    };
    void init();
  }, [queryProjectId]);

  const project = projects.find((p) => p.id === selectedId) || null;

  const triggerDownload = async (type: ExportType, format: 'docx' | 'pdf', perSession?: boolean) => {
    if (!project) return;
    setError(null);
    const key = `${type}-${format}`;
    setBusyKey(key);
    try {
      await apiDownloadExport({
        format,
        exportType: type,
        sessionNumber: perSession && sessionFilter !== 'all' ? Number(sessionFilter) : undefined,
        project,
        tkc2,
        sessions,
        tkc6,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eksport gagal.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AppLayout breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Pusat Eksport' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pusat Eksport Dokumen Word & PDF</h1>
          <p className="text-sm text-slate-600">
            Muat turun fail .docx boleh sunting atau fail .pdf berformat A4 dengan data yang seragam.
          </p>
        </div>

        {projects.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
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

            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md font-mono"
            >
              <option value="all">Semua Sesi ({sessions.length})</option>
              {sessions.map((s) => (
                <option key={s.sessionNumber} value={String(s.sessionNumber)}>
                  Sesi {s.sessionNumber}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-md p-3">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : !project ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
          Tiada projek coaching untuk dieksport.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXPORT_ITEMS.map((item) => (
            <div
              key={item.type}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[#0F2744]">
                  <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                  <h3 className="text-sm font-bold">{item.title}</h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void triggerDownload(item.type, 'docx', item.perSession)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
                >
                  {busyKey === `${item.type}-docx` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Word (.docx)</span>
                </button>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void triggerDownload(item.type, 'pdf', item.perSession)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-700 disabled:opacity-60"
                >
                  {busyKey === `${item.type}-pdf` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>PDF (.pdf)</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
