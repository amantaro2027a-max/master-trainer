import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { AIActionButton } from '../components/AIActionButton';
import { ExportDialog } from '../components/ExportDialog';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import { apiGenerateFinalReport } from '../lib/apiClient';
import {
  getTKC2,
  getTKC6,
  listProjects,
  listSessions,
  updateProjectFields,
} from '../lib/firestoreService';
import type {
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC6Feedback,
} from '../shared/tkcSchema';

export function ReportsPage() {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<CoachingProject[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tkc2, setTkc2] = useState<TKC2Contract | null>(null);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [tkc6, setTkc6] = useState<TKC6Feedback | null>(null);

  const [summaryText, setSummaryText] = useState('');
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const loadData = async (pid: string, proj?: CoachingProject) => {
    setErrors([]);
    setSavedMsg(null);
    try {
      const [c, s, f] = await Promise.all([getTKC2(pid), listSessions(pid), getTKC6(pid)]);
      setTkc2(c);
      setSessions(s);
      setTkc6(f);
      setSummaryText(proj?.executiveSummary || '');
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal memuatkan data laporan projek.']);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const list = await listProjects();
        setProjects(list);
        if (list.length) {
          const requestedId = searchParams.get('projectId');
          const initialProj = list.find((p) => p.id === requestedId) || list[0];
          setSelectedId(initialProj.id);
          await loadData(initialProj.id, initialProj);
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

  const handleGenerateReport = async () => {
    if (!project) return;
    setErrors([]);
    setSavedMsg(null);
    setAiLoading(true);
    try {
      const report = await apiGenerateFinalReport({
        mode: project.mode,
        projectTitle: project.title,
        coachName: project.coachName,
        coacheeName: project.coacheeName,
        coacheePosition: project.coacheePosition,
        organization: project.organization,
        coachingIssue: project.coachingIssue,
        postCycleFollowUp: project.postCycleFollowUp || '',
        sessionsSummary: sessions.map((s) => ({
          sessionNumber: s.sessionNumber,
          date: s.date,
          tkc3: s.tkc3,
          tkc4: s.tkc4,
          tkc5: s.tkc5,
        })),
        model: profile?.preferredModel,
      });
      const combined = [
        report.executiveSummary.trim(),
        report.keyAchievements.length
          ? `\nPencapaian Utama:\n- ${report.keyAchievements.join('\n- ')}`
          : '',
        report.postCycleRecommendations.length
          ? `\nCadangan Pasca-Kitaran:\n- ${report.postCycleRecommendations.join('\n- ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
      setSummaryText(combined);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menjana laporan akhir.']);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveSummary = async () => {
    if (!project) return;
    const cleanSummary = summaryText.trim();
    if (!cleanSummary) {
      setErrors(['Sila jana atau masukkan teks ringkasan eksekutif sebelum menyimpan.']);
      return;
    }
    setSaving(true);
    setErrors([]);
    setSavedMsg(null);
    try {
      await updateProjectFields(
        project.id,
        { executiveSummary: cleanSummary },
        'Ringkasan Eksekutif Laporan Akhir disimpan.'
      );
      setSummaryText(cleanSummary);
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? { ...p, executiveSummary: cleanSummary } : p))
      );
      setSavedMsg('Ringkasan Eksekutif & Laporan Akhir berjaya disimpan.');
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal menyimpan laporan.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Laporan & Eksport' }]}
      primaryAction={
        project ? { label: 'Eksport Dokumen', onClick: () => setExportOpen(true) } : undefined
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Laporan Akhir & Ringkasan Eksekutif</h1>
          <p className="text-sm text-slate-600">
            Jana rumusan eksekutif berdasarkan rekod sesi tersimpan dan muat turun laporan DOCX atau PDF.
          </p>
        </div>

        {projects.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => {
              const p = projects.find((x) => x.id === e.target.value);
              setSelectedId(e.target.value);
              void loadData(e.target.value, p);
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

      {loading ? (
        <div className="h-40 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : !project ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
          <ValidationSummary errors={errors} />
          <p className="text-sm text-slate-600">Tiada projek coaching lagi.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F2744]">{project.title}</h2>
              <p className="text-xs text-slate-500">
                {sessions.length}/{project.agreedSessionCount} sesi direkodkan · TKC 6:{' '}
                {tkc6 ? 'Lengkap' : 'Belum Lengkap'}
              </p>
            </div>
            <AIActionButton
              label="Jana Ringkasan Eksekutif (AI)"
              loading={aiLoading}
              disabled={sessions.length === 0 || project.status === 'Selesai'}
              onClick={() => void handleGenerateReport()}
            />
          </div>

          <ValidationSummary errors={errors} />

          {savedMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-md px-4 py-2.5">
              {savedMsg}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Teks Ringkasan Eksekutif (Boleh disunting sebelum disimpan)
            </label>
            <textarea
              rows={10}
              disabled={project.status === 'Selesai'}
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md leading-relaxed"
            />
          </div>

          {project.status !== 'Selesai' && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveSummary()}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Ringkasan Eksekutif'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {project && (
        <ExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          project={project}
          tkc2={tkc2}
          sessions={sessions}
          tkc6={tkc6}
        />
      )}
    </AppLayout>
  );
}
