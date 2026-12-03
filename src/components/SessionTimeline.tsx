import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, ArrowRight, ExternalLink } from 'lucide-react';
import type { CoachingProject, CoachingSession, TKC2Contract, TKC6Feedback } from '../shared/tkcSchema';

interface SessionTimelineProps {
  project: CoachingProject;
  tkc2: TKC2Contract | null;
  sessions: CoachingSession[];
  tkc6: TKC6Feedback | null;
}

export function SessionTimeline({ project, tkc2, sessions, tkc6 }: SessionTimelineProps) {
  const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
  const nextEligibleNum = sorted.length + 1;

  const steps: Array<{
    title: string;
    done: boolean;
    detail: string;
    carriedFocus?: string;
    actionTo?: string;
    actionLabel?: string;
  }> = [
    {
      title: '1. Profil Coach & Coachee',
      done: Boolean(project.coachId && project.coacheeId),
      detail: `${project.coachName} · ${project.coacheeName}`,
      actionTo: `/projects/${project.id}?tab=gambaran`,
      actionLabel: 'Lihat Gambaran',
    },
    {
      title: '2. Projek & Isu Coaching',
      done: Boolean(project.coachingIssue),
      detail: project.coachingIssueCategory,
      actionTo: `/projects/${project.id}?tab=gambaran`,
      actionLabel: 'Butiran Isu',
    },
    {
      title: '3. Kontrak Coaching (TKC 2)',
      done: Boolean(tkc2),
      detail: tkc2 ? `Status: ${tkc2.approvalStatus}` : 'Belum dilengkapkan',
      actionTo: `/projects/${project.id}?tab=tkc2`,
      actionLabel: tkc2 ? 'Buka TKC 2' : 'Isi TKC 2',
    },
    ...Array.from({ length: project.agreedSessionCount }, (_, i) => {
      const num = i + 1;
      const found = sorted.find((s) => s.sessionNumber === num);
      const prev = num > 1 ? sorted.find((s) => s.sessionNumber === num - 1) : null;
      const canStart = !found && num === nextEligibleNum && project.status !== 'Selesai';
      return {
        title: `${3 + num}. Sesi Coaching ${num} (TKC 1, 3, 4, 5)`,
        done: Boolean(found),
        detail: found
          ? `${found.date} · Fokus: ${found.tkc3.fokusCoaching}`
          : prev?.nextSessionFocus
          ? `Fokus dibawa dari Sesi ${num - 1}: ${prev.nextSessionFocus}`
          : 'Menunggu pelaksanaan sesi',
        carriedFocus: found?.sessionFocusSource || prev?.nextSessionFocus || '',
        actionTo: found
          ? `/projects/${project.id}/sessions/${found.id}`
          : canStart
          ? `/projects/${project.id}/sessions/new?num=${num}`
          : undefined,
        actionLabel: found ? `Buka Sesi ${num}` : canStart ? `Mula Sesi ${num}` : undefined,
      };
    }),
    {
      title: `${4 + project.agreedSessionCount}. Maklum Balas Coachee (TKC 6)`,
      done: Boolean(tkc6),
      detail: tkc6
        ? `Tahap Penglibatan: ${tkc6.q3InvolvementLevel}`
        : sorted.length >= project.agreedSessionCount
        ? 'Sedia diisi oleh Coachee'
        : 'Tunggu kitaran sesi selesai',
      actionTo:
        sorted.length >= project.agreedSessionCount
          ? `/projects/${project.id}?tab=tkc6`
          : undefined,
      actionLabel: tkc6 ? 'Buka TKC 6' : 'Isi TKC 6',
    },
    {
      title: `${5 + project.agreedSessionCount}. Laporan Akhir & Eksport`,
      done: Boolean(project.executiveSummary || project.status === 'Selesai'),
      detail: project.postCycleFollowUp
        ? `Susulan Pasca-Kitaran: ${project.postCycleFollowUp}`
        : 'Ringkasan Eksekutif & Pakej TKC 1–6',
      actionTo: `/reports?projectId=${project.id}`,
      actionLabel: 'Laporan Akhir',
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
      <h3 className="text-base font-semibold text-slate-900">
        Garis Masa Perjalanan Coaching ({steps.length}-Langkah TKC)
      </h3>
      <ol className="space-y-4">
        {steps.map((step, idx) => (
          <li
            key={idx}
            className="flex items-start gap-3 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
          >
            {step.done ? (
              <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
            ) : (
              <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`text-sm font-semibold ${step.done ? 'text-slate-900' : 'text-slate-600'}`}>
                  {step.title}
                </p>
                {step.actionTo && step.actionLabel && (
                  <Link
                    to={step.actionTo}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F2744] bg-slate-100 hover:bg-slate-200 rounded"
                  >
                    <span>{step.actionLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{step.detail}</p>
              {step.carriedFocus && (
                <p className="inline-flex items-center gap-1.5 text-xs text-teal-800 bg-teal-50 px-2.5 py-1 rounded">
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  <span>Keselanjaran TKC 4: {step.carriedFocus}</span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
