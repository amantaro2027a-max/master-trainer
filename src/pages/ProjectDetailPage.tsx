import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Edit3,
  FilePlus2,
  Trash2,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { DocumentPreview } from '../components/DocumentPreview';
import { ExportDialog } from '../components/ExportDialog';
import { SessionTimeline } from '../components/SessionTimeline';
import { StatusBadge } from '../components/StatusBadge';
import { TKC1Table } from '../components/TKC1Table';
import { TKC2ContractForm } from '../components/TKC2ContractForm';
import { TKC6FeedbackForm } from '../components/TKC6FeedbackForm';
import { ValidationSummary } from '../components/ValidationSummary';
import { useAuth } from '../context/AuthContext';
import {
  deleteProject,
  deleteSession,
  getProject,
  getTKC2,
  getTKC6,
  listAuditLogs,
  listSessions,
  saveTKC2,
  saveTKC6,
  updateProjectFields,
} from '../lib/firestoreService';
import {
  COACHING_ISSUE_CATEGORIES,
  COACHING_MODELS,
  type AuditLogEntry,
  type CoachingProject,
  type CoachingSession,
  type DeliveryMethod,
  type TKC2Contract,
  type TKC6Feedback,
} from '../shared/tkcSchema';

type TabId = 'ringkasan' | 'tkc1' | 'tkc2' | 'sesi' | 'tkc6' | 'audit' | 'pratonton';

function parseTabParam(raw: string | null): TabId {
  if (raw === 'tkc1' || raw === 'tkc2' || raw === 'sesi' || raw === 'tkc6' || raw === 'audit' || raw === 'pratonton') {
    return raw;
  }
  return 'ringkasan';
}

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [project, setProject] = useState<CoachingProject | null>(null);
  const [tkc2, setTkc2] = useState<TKC2Contract | null>(null);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [tkc6, setTkc6] = useState<TKC6Feedback | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  const [activeTab, setActiveTab] = useState<TabId>(() => parseTabParam(searchParams.get('tab')));
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [finalizeConfirmOpen, setFinalizeConfirmOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<CoachingSession | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Edit project modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<string>(COACHING_ISSUE_CATEGORIES[0]);
  const [editCustomCategory, setEditCustomCategory] = useState('');
  const [editIssue, setEditIssue] = useState('');
  const [editBackground, setEditBackground] = useState('');
  const [editCurrentSituation, setEditCurrentSituation] = useState('');
  const [editDesiredOutcome, setEditDesiredOutcome] = useState('');
  const [editSessionCount, setEditSessionCount] = useState(3);
  const [editPlannedDates, setEditPlannedDates] = useState<string[]>([]);
  const [editDeliveryMethod, setEditDeliveryMethod] = useState<DeliveryMethod>('Bersemuka');
  const [editCoachingModel, setEditCoachingModel] = useState('GROW');
  const [editStatus, setEditStatus] = useState<'Draf' | 'Aktif'>('Aktif');
  const [editErrors, setEditErrors] = useState<string[]>([]);

  useEffect(() => {
    setActiveTab(parseTabParam(searchParams.get('tab')));
  }, [searchParams]);

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const refresh = async () => {
    if (!projectId) return;
    setLoading(true);
    setErrors([]);
    try {
      const [p, c, s, f, logs] = await Promise.all([
        getProject(projectId),
        getTKC2(projectId),
        listSessions(projectId),
        getTKC6(projectId),
        listAuditLogs(projectId),
      ]);
      setProject(p);
      setTkc2(c);
      setSessions(s);
      setTkc6(f);
      setAuditLogs(logs);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal memuatkan data projek.']);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [projectId]);

  const openEditModal = () => {
    if (!project || project.status === 'Selesai') return;
    const isStandardCategory = COACHING_ISSUE_CATEGORIES.includes(
      project.coachingIssueCategory as (typeof COACHING_ISSUE_CATEGORIES)[number]
    );
    setEditTitle(project.title);
    setEditCategory(isStandardCategory ? project.coachingIssueCategory : 'Isu Lain');
    setEditCustomCategory(isStandardCategory ? '' : project.coachingIssueCategory);
    setEditIssue(project.coachingIssue);
    setEditBackground(project.background);
    setEditCurrentSituation(project.currentSituation);
    setEditDesiredOutcome(project.desiredOutcome);
    setEditSessionCount(project.agreedSessionCount);
    setEditPlannedDates(
      Array.from({ length: project.agreedSessionCount }, (_, i) => project.plannedDates[i] || '')
    );
    setEditDeliveryMethod((project.deliveryMethod as DeliveryMethod) || 'Bersemuka');
    setEditCoachingModel(project.coachingModel || 'GROW');
    setEditStatus(project.status === 'Draf' ? 'Draf' : 'Aktif');
    setEditErrors([]);
    setEditOpen(true);
  };

  const handleEditCountChange = (val: number) => {
    if (!Number.isFinite(val)) return;
    const minAllowed = Math.max(1, sessions.length);
    const count = Math.max(minAllowed, Math.min(12, Math.floor(val)));
    setEditSessionCount(count);
    setEditPlannedDates((prev) =>
      Array.from({ length: count }, (_, i) => prev[i] || new Date().toISOString().slice(0, 10))
    );
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    const errs: string[] = [];
    if (editTitle.trim().length < 2) errs.push('Tajuk projek minimum 2 aksara.');
    if (!editIssue.trim()) errs.push('Pernyataan isu coaching wajib diisi.');
    if (editCategory === 'Isu Lain' && !editCustomCategory.trim()) {
      errs.push('Sila nyatakan kategori isu khusus.');
    }
    if (editSessionCount < sessions.length) {
      errs.push(`Bilangan sesi tidak boleh kurang daripada sesi sedia ada (${sessions.length}).`);
    }
    if (errs.length) {
      setEditErrors(errs);
      return;
    }

    setActionLoading(true);
    try {
      const resolvedCategory =
        editCategory === 'Isu Lain' ? editCustomCategory.trim() : editCategory;
      await updateProjectFields(
        project.id,
        {
          title: editTitle.trim(),
          coachingIssueCategory: resolvedCategory,
          coachingIssue: editIssue.trim(),
          background: editBackground.trim(),
          currentSituation: editCurrentSituation.trim(),
          desiredOutcome: editDesiredOutcome.trim(),
          agreedSessionCount: editSessionCount,
          plannedDates: editPlannedDates.slice(0, editSessionCount),
          deliveryMethod: editDeliveryMethod,
          coachingModel: editCoachingModel,
          status: editStatus,
        },
        `Butiran projek "${editTitle.trim()}" dikemas kini.`
      );
      setEditOpen(false);
      await refresh();
    } catch (err) {
      setEditErrors([err instanceof Error ? err.message : 'Gagal mengemas kini projek.']);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <AppLayout breadcrumbs={[{ label: 'Projek Coaching', to: '/projects' }, { label: 'Memuatkan...' }]}>
        <div className="h-48 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </AppLayout>
    );
  }

  if (!project) {
    return (
      <AppLayout breadcrumbs={[{ label: 'Projek Coaching', to: '/projects' }, { label: 'Tidak Ditemui' }]}>
        <ValidationSummary errors={errors} />
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">Projek tidak ditemui atau tiada akses.</p>
          <Link to="/projects" className="text-xs text-teal-700 font-semibold underline">
            Kembali ke Senarai Projek
          </Link>
        </div>
      </AppLayout>
    );
  }

  const nextSessionNum = sessions.length + 1;
  const canAddSession =
    nextSessionNum <= project.agreedSessionCount && project.status !== 'Selesai';
  const maxExistingSessionNum = sessions.reduce((acc, s) => Math.max(acc, s.sessionNumber), 0);

  const handleCompleteProject = async () => {
    setActionLoading(true);
    setErrors([]);
    try {
      await updateProjectFields(
        project.id,
        { status: 'Selesai' },
        'Projek coaching ditandakan Selesai selepas semakan kitaran lengkap.'
      );
      setFinalizeConfirmOpen(false);
      await refresh();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Gagal memuktamadkan projek.']);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteProject = async () => {
    setActionLoading(true);
    setErrors([]);
    try {
      await deleteProject(project.id);
      navigate('/projects');
    } catch (err) {
      setDeleteConfirmOpen(false);
      setErrors([err instanceof Error ? err.message : 'Gagal memadam projek coaching.']);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!sessionToDelete?.id) return;
    setActionLoading(true);
    setErrors([]);
    try {
      await deleteSession(project.id, sessionToDelete.id, {
        sessionNumber: sessionToDelete.sessionNumber,
        resetPostCycleFollowUp: sessionToDelete.sessionNumber >= project.agreedSessionCount,
      });
      setSessionToDelete(null);
      await refresh();
    } catch (err) {
      setSessionToDelete(null);
      setErrors([err instanceof Error ? err.message : 'Gagal memadam sesi coaching.']);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <AppLayout
      breadcrumbs={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Projek Coaching', to: '/projects' },
        { label: project.title },
      ]}
      primaryAction={
        canAddSession
          ? {
              label: `Sesi ${nextSessionNum}`,
              to: `/projects/${project.id}/sessions/new?num=${nextSessionNum}`,
            }
          : undefined
      }
    >
      <ValidationSummary errors={errors} />

      {/* Header Overview */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={project.mode} />
              <span className="text-slate-300">·</span>
              <StatusBadge status={project.status} />
              <span className="text-slate-300">·</span>
              <span className="text-slate-600 font-mono tabular-nums">
                {sessions.length}/{project.agreedSessionCount} Sesi
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600">{project.coachingModel}</span>
            </div>
            <h1 className="text-xl lg:text-2xl font-bold text-slate-900">{project.title}</h1>
            <p className="text-sm text-slate-600">{project.coachingIssue}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {project.status !== 'Selesai' && (
              <button
                type="button"
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Sunting Projek</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-700 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Eksport DOCX / PDF</span>
            </button>
            {project.status !== 'Selesai' && sessions.length >= project.agreedSessionCount && (
              <button
                type="button"
                onClick={() => setFinalizeConfirmOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Tamat & Kunci Projek</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(true)}
              aria-label="Padam projek"
              className="p-2 text-slate-500 hover:text-red-600 border border-slate-200 rounded-md"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <p className="text-slate-500">Coach</p>
            <p className="font-semibold text-slate-900">{project.coachName}</p>
          </div>
          <div>
            <p className="text-slate-500">Coachee</p>
            <p className="font-semibold text-slate-900">
              {project.coacheeName} ({project.coacheePosition})
            </p>
          </div>
          <div>
            <p className="text-slate-500">Sekolah / Organisasi</p>
            <p className="font-semibold text-slate-900">{project.organization}</p>
          </div>
          <div>
            <p className="text-slate-500">Kategori Isu</p>
            <p className="font-semibold text-slate-900">{project.coachingIssueCategory}</p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            { id: 'ringkasan', label: 'Ringkasan & Aliran' },
            { id: 'tkc2', label: 'TKC 2 Kontrak' },
            { id: 'sesi', label: `Sesi & TKC 3–5 (${sessions.length})` },
            { id: 'tkc1', label: 'TKC 1 Log' },
            { id: 'tkc6', label: 'TKC 6 Maklum Balas' },
            { id: 'pratonton', label: 'Pratonton Pakej' },
            { id: 'audit', label: 'Jejak Audit' },
          ] as Array<{ id: TabId; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSelectTab(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'ringkasan' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SessionTimeline
              project={project}
              tkc2={tkc2}
              sessions={sessions}
              tkc6={tkc6}
            />
          </div>
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Konteks Projek
              </h3>
              <div>
                <p className="font-semibold text-slate-700">Latar Belakang</p>
                <p className="text-slate-600 leading-relaxed mt-0.5">{project.background || '-'}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-700">Situasi Semasa</p>
                <p className="text-slate-600 leading-relaxed mt-0.5">{project.currentSituation || '-'}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-700">Situasi Diingini</p>
                <p className="text-slate-600 leading-relaxed mt-0.5">{project.desiredOutcome || '-'}</p>
              </div>
              {project.postCycleFollowUp && (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-md">
                  <p className="font-semibold text-teal-900">Tindakan Susulan Pasca-Kitaran:</p>
                  <p className="text-teal-800 mt-1">{project.postCycleFollowUp}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'tkc1' && (
        <TKC1Table
          project={project}
          sessions={sessions}
          onSelectSession={(num) => {
            const found = sessions.find((s) => s.sessionNumber === num);
            if (found?.id) navigate(`/projects/${project.id}/sessions/${found.id}`);
          }}
        />
      )}

      {activeTab === 'tkc2' && (
        <TKC2ContractForm
          project={project}
          contract={tkc2}
          preferredModel={profile?.preferredModel}
          readOnly={project.status === 'Selesai'}
          onSave={async (data, isNew) => {
            await saveTKC2(project.id, data, isNew);
            await refresh();
          }}
        />
      )}

      {activeTab === 'sesi' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              Senarai Sesi Coaching (Dipersetujui: {project.agreedSessionCount} Sesi)
            </h2>
            {canAddSession && (
              <Link
                to={`/projects/${project.id}/sessions/new?num=${nextSessionNum}`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2744] text-white text-xs font-medium rounded-md hover:bg-[#1a3a63]"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Jalankan / Jana Sesi {nextSessionNum}</span>
              </Link>
            )}
          </div>

          {sessions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">
                Belum ada sesi coaching direkodkan.
              </p>
              {project.status !== 'Selesai' && (
                <Link
                  to={`/projects/${project.id}/sessions/new?num=1`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white text-xs font-medium rounded-md hover:bg-teal-700"
                >
                  Mulakan Sesi 1
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((s) => {
                const canDeleteThisSession =
                  project.status !== 'Selesai' &&
                  s.recordStatus !== 'Dimuktamadkan' &&
                  s.sessionNumber === maxExistingSessionNum;
                return (
                  <div
                    key={s.id}
                    className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0F2744]">
                          Sesi {s.sessionNumber}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {s.date} ({s.startTime}–{s.endTime})
                        </span>
                        <span className="text-slate-300">·</span>
                        <StatusBadge status={s.recordStatus} />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        Fokus: {s.tkc3.fokusCoaching}
                      </p>
                      {s.nextSessionFocus && (
                        <p className="text-xs text-teal-800">
                          {s.sessionNumber >= project.agreedSessionCount
                            ? 'Susulan Pasca-Kitaran: '
                            : `Dibawa ke Sesi ${s.sessionNumber + 1}: `}
                          <strong>{s.nextSessionFocus}</strong>
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/projects/${project.id}/sessions/${s.id}`}
                        className="px-4 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-md whitespace-nowrap"
                      >
                        Buka & Sunting TKC 3–5
                      </Link>
                      {canDeleteThisSession && (
                        <button
                          type="button"
                          onClick={() => setSessionToDelete(s)}
                          aria-label={`Padam Sesi ${s.sessionNumber}`}
                          className="p-2 text-slate-400 hover:text-red-600 border border-slate-200 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'tkc6' && (
        <TKC6FeedbackForm
          project={project}
          completedSessionsCount={sessions.length}
          feedback={tkc6}
          preferredModel={profile?.preferredModel}
          readOnly={project.status === 'Selesai'}
          onSave={async (data, isNew) => {
            await saveTKC6(project.id, data, isNew);
            await refresh();
          }}
        />
      )}

      {activeTab === 'pratonton' && (
        <DocumentPreview
          project={project}
          tkc2={tkc2}
          sessions={sessions}
          tkc6={tkc6}
        />
      )}

      {activeTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Jejak Audit Rekod Projek</h3>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">Tiada log audit direkodkan lagi.</p>
          ) : (
            <ul className="space-y-3 text-xs">
              {auditLogs.map((log) => (
                <li key={log.id} className="pb-3 border-b border-slate-100 last:border-b-0">
                  <p className="font-semibold text-slate-900">
                    {log.action} · <span className="font-mono text-slate-500">{log.entityType}</span>
                  </p>
                  <p className="text-slate-600 mt-0.5">{log.changeSummary}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Edit Project Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F2744]">Sunting Butiran Projek Coaching</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Tutup modal sunting projek"
                className="p-1 text-slate-500 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ValidationSummary errors={editErrors} />

            <form onSubmit={(e) => void handleSaveProjectEdit(e)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Tajuk Projek</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Kategori Isu</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    {COACHING_ISSUE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Status Projek</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'Draf' | 'Aktif')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="Draf">Draf</option>
                    <option value="Aktif">Aktif</option>
                  </select>
                </div>
                {editCategory === 'Isu Lain' && (
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Nyatakan Kategori Isu Khusus
                    </label>
                    <input
                      type="text"
                      value={editCustomCategory}
                      onChange={(e) => setEditCustomCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                )}
                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Pernyataan Isu Coaching</label>
                  <textarea
                    rows={2}
                    value={editIssue}
                    onChange={(e) => setEditIssue(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Latar Belakang</label>
                  <textarea
                    rows={2}
                    value={editBackground}
                    onChange={(e) => setEditBackground(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Situasi Semasa</label>
                  <textarea
                    rows={2}
                    value={editCurrentSituation}
                    onChange={(e) => setEditCurrentSituation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Situasi Diingini</label>
                  <textarea
                    rows={2}
                    value={editDesiredOutcome}
                    onChange={(e) => setEditDesiredOutcome(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Bilangan Sesi (Min: {Math.max(1, sessions.length)})
                  </label>
                  <input
                    type="number"
                    min={Math.max(1, sessions.length)}
                    max={12}
                    value={editSessionCount}
                    onChange={(e) => handleEditCountChange(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Model & Kaedah</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={editCoachingModel}
                      onChange={(e) => setEditCoachingModel(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md"
                    >
                      {COACHING_MODELS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editDeliveryMethod}
                      onChange={(e) => setEditDeliveryMethod(e.target.value as DeliveryMethod)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md"
                    >
                      <option value="Bersemuka">Bersemuka</option>
                      <option value="Perbincangan">Perbincangan</option>
                      <option value="GM Online">GM Online</option>
                      <option value="eCoaching">eCoaching</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-medium bg-[#0F2744] text-white rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
                >
                  {actionLoading ? 'Menyimpan...' : 'Simpan Kemaskini Projek'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        tkc2={tkc2}
        sessions={sessions}
        tkc6={tkc6}
      />

      <ConfirmationDialog
        open={finalizeConfirmOpen}
        title="Tamatkan & Kunci Projek Coaching?"
        description="Setelah ditandakan Selesai, rekod projek tidak lagi boleh diubah oleh pengguna biasa bagi memelihara integriti dokumentasi."
        confirmLabel="Sahkan Selesai"
        loading={actionLoading}
        onConfirm={() => void handleCompleteProject()}
        onCancel={() => setFinalizeConfirmOpen(false)}
      />

      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Padam Projek Coaching?"
        description={`Tindakan ini akan memadam projek "${project.title}" secara kekal.`}
        confirmLabel="Padam Projek"
        destructive
        loading={actionLoading}
        onConfirm={() => void handleDeleteProject()}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      <ConfirmationDialog
        open={Boolean(sessionToDelete)}
        title={`Padam Sesi ${sessionToDelete?.sessionNumber}?`}
        description="Tindakan ini hanya dibenarkan untuk sesi terakhir yang belum dimuktamadkan agar urutan keselanjaran TKC 4 kekal teratur."
        confirmLabel="Padam Sesi"
        destructive
        loading={actionLoading}
        onConfirm={() => void handleDeleteSession()}
        onCancel={() => setSessionToDelete(null)}
      />
    </AppLayout>
  );
}
