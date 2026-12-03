import { Link } from 'react-router-dom';
import { ChevronRight, Menu, Plus } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface TopNavigationProps {
  breadcrumbs: BreadcrumbItem[];
  onOpenMobileMenu: () => void;
  primaryAction?: {
    label: string;
    to?: string;
    onClick?: () => void;
  };
}

export function TopNavigation({
  breadcrumbs,
  onOpenMobileMenu,
  primaryAction,
}: TopNavigationProps) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
          {breadcrumbs.map((bc, idx) => (
            <div key={idx} className="flex items-center gap-1.5 min-w-0">
              {idx > 0 && <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
              {bc.to ? (
                <Link
                  to={bc.to}
                  className="text-slate-500 hover:text-slate-900 font-medium truncate"
                >
                  {bc.label}
                </Link>
              ) : (
                <span className="text-slate-900 font-semibold truncate">{bc.label}</span>
              )}
            </div>
          ))}
        </nav>
      </div>

      {primaryAction && (
        <div className="shrink-0">
          {primaryAction.to ? (
            <Link
              to={primaryAction.to}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{primaryAction.label}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2744] text-white text-sm font-medium rounded-md hover:bg-[#1a3a63] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{primaryAction.label}</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
