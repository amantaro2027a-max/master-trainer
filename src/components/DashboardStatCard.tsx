import type { LucideIcon } from 'lucide-react';

interface DashboardStatCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'teal' | 'amber' | 'slate';
}

export function DashboardStatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = 'navy',
}: DashboardStatCardProps) {
  const iconColors = {
    navy: 'text-[#0F2744] bg-slate-100',
    teal: 'text-teal-700 bg-teal-50',
    amber: 'text-amber-700 bg-amber-50',
    slate: 'text-slate-700 bg-slate-100',
  }[tone];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-4">
      <div className="space-y-1.5 min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
        <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
      <div className={`p-2.5 rounded-md shrink-0 ${iconColors}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}
