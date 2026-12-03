import { useState } from 'react';
import { Download, FileText, Loader2, X } from 'lucide-react';
import type {
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC6Feedback,
} from '../shared/tkcSchema';
import { apiDownloadExport, type ExportType } from '../lib/apiClient';

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  project: CoachingProject;
  tkc2: TKC2Contract | null;
  sessions: CoachingSession[];
  tkc6: TKC6Feedback | null;
}

const EXPORT_OPTIONS: Array<{ value: ExportType; label: string; needsSession?: boolean }> = [
  { value: 'full_package', label: 'Pakej Lengkap TKC 1 – TKC 6' },
  { value: 'tkc1', label: 'TKC 1 Sahaja – Log Coaching' },
  { value: 'tkc2', label: 'TKC 2 Sahaja – Kontrak Coaching' },
  { value: 'tkc3', label: 'TKC 3 – Borang Lakaran Minda Coach', needsSession: true },
  { value: 'tkc4', label: 'TKC 4 – Pelan Tindakan Coachee', needsSession: true },
  { value: 'tkc5', label: 'TKC 5 – Refleksi Coach', needsSession: true },
  { value: 'tkc6', label: 'TKC 6 Sahaja – Maklum Balas Coachee' },
  { value: 'simulation_report', label: 'Laporan Simulasi Coaching (GROW & Dialog)' },
  { value: 'executive_summary', label: 'Ringkasan Eksekutif Projek Coaching' },
];

export function ExportDialog({
  open,
  onClose,
  project,
  tkc2,
  sessions,
  tkc6,
}: ExportDialogProps) {
  const [exportType, setExportType] = useState<ExportType>('full_package');
  const [sessionFilter, setSessionFilter] = useState<string>('all');
  const [loadingFormat, setLoadingFormat] = useState<'docx' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const currentOpt = EXPORT_OPTIONS.find((o) => o.value === exportType);

  const handleDownload = async (format: 'docx' | 'pdf') => {
    setError(null);
    setLoadingFormat(format);
    try {
      await apiDownloadExport({
        format,
        exportType,
        sessionNumber:
          currentOpt?.needsSession && sessionFilter !== 'all'
            ? Number(sessionFilter)
            : undefined,
        project,
        tkc2,
        sessions,
        tkc6,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat turun dokumen.');
    } finally {
      setLoadingFormat(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#0F2744]" />
            <h3 className="text-base font-semibold text-slate-900">
              Eksport Dokumen Rasmi (Word & PDF)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog eksport"
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {project.mode === 'SIMULASI' && (
          <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-xs text-amber-900">
            Semua dokumen yang dieksport bagi projek ini akan memaparkan label{' '}
            <strong>DOKUMEN SIMULASI – BUKAN REKOD SEBENAR</strong>.
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Pilih Jenis Dokumen Eksport
            </label>
            <select
              value={exportType}
              onChange={(e) => setExportType(e.target.value as ExportType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {EXPORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {currentOpt?.needsSession && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Pilih Sesi
              </label>
              <select
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">Semua Sesi ({sessions.length})</option>
                {sessions.map((s) => (
                  <option key={s.sessionNumber} value={String(s.sessionNumber)}>
                    Sesi {s.sessionNumber} ({s.date})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={loadingFormat !== null}
            onClick={() => void handleDownload('docx')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] disabled:opacity-60"
          >
            {loadingFormat === 'docx' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Muat Turun Word (.docx)</span>
          </button>
          <button
            type="button"
            disabled={loadingFormat !== null}
            onClick={() => void handleDownload('pdf')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 text-white text-sm font-medium rounded-md hover:bg-teal-700 disabled:opacity-60"
          >
            {loadingFormat === 'pdf' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Muat Turun PDF (.pdf)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
