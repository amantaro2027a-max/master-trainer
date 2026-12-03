import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { CoachingProject } from '../shared/tkcSchema';
import { StatusBadge } from './StatusBadge';

interface ProjectCardProps {
  project: CoachingProject;
  completedSessions?: number;
}

export function ProjectCard({ project, completedSessions = 0 }: ProjectCardProps) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="block bg-white border border-slate-200 rounded-lg p-5 hover:border-teal-600 transition-colors space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900 line-clamp-1">{project.title}</h3>
        <StatusBadge status={project.status} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <StatusBadge status={project.mode} />
        <span aria-hidden="true">·</span>
        <span>{project.coachingIssueCategory}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">
          Sesi {completedSessions}/{project.agreedSessionCount}
        </span>
      </div>

      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
        {project.coachingIssue}
      </p>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
        <span className="truncate">
          Coach: <strong className="text-slate-800">{project.coachName}</strong> · Coachee:{' '}
          <strong className="text-slate-800">{project.coacheeName}</strong>
        </span>
        <span className="inline-flex items-center gap-1 text-teal-700 font-semibold whitespace-nowrap shrink-0 ml-2">
          Buka <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}
