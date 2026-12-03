import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  ClipboardList,
  Database,
  FileText,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AppSidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projek Coaching', icon: FolderKanban },
  { to: '/coaches', label: 'Profil Coach', icon: UserCheck },
  { to: '/coachees', label: 'Profil Coachee', icon: Users },
  { to: '/simulation', label: 'Simulasi AI', icon: Bot },
  { to: '/tkc-forms', label: 'Borang TKC', icon: ClipboardList },
  { to: '/journey', label: 'Coaching Journey', icon: GitBranch },
  { to: '/reports', label: 'Laporan & Eksport', icon: BarChart3 },
  { to: '/export', label: 'Pusat Eksport', icon: FileText },
  { to: '/data', label: 'Pengurusan Data', icon: Database },
  { to: '/settings', label: 'Tetapan', icon: Settings },
];

export function AppSidebar({ mobileOpen, onClose }: AppSidebarProps) {
  const { user, profile, logout } = useAuth();

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0F2744] text-slate-100 flex flex-col border-r border-slate-800 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white truncate">
              TKC Coaching
            </p>
            <p className="text-[11px] text-teal-300 truncate">
              Pengurusan & Simulasi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="lg:hidden p-1.5 rounded-md text-slate-300 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Menu Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {profile?.displayName || user?.displayName || 'Pengguna'}
            </p>
            <p className="text-[11px] text-slate-300 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-md transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Keluar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
