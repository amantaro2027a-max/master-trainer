import { CheckCircle2, Clock, FileEdit, ShieldAlert } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.trim();

  if (normalized === 'SIMULASI') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap shrink-0">
        <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
        Mod Simulasi
      </span>
    );
  }

  if (normalized === 'REKOD_SEBENAR' || normalized === 'Rekod Sebenar') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2744] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
        Rekod Sebenar
      </span>
    );
  }

  if (normalized === 'Selesai' || normalized === 'Dimuktamadkan' || normalized === 'Aktif') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {normalized}
      </span>
    );
  }

  if (normalized === 'Belum Selesai' || normalized === 'Disemak') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap shrink-0">
        <Clock className="w-3.5 h-3.5" />
        {normalized}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
      <FileEdit className="w-3.5 h-3.5" />
      {normalized}
    </span>
  );
}
