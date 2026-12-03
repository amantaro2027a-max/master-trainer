import { useState } from 'react';
import { AppSidebar } from './AppSidebar';
import { TopNavigation } from './TopNavigation';

interface AppLayoutProps {
  breadcrumbs: Array<{ label: string; to?: string }>;
  primaryAction?: {
    label: string;
    to?: string;
    onClick?: () => void;
  };
  children: React.ReactNode;
}

export function AppLayout({ breadcrumbs, primaryAction, children }: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <AppSidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopNavigation
          breadcrumbs={breadcrumbs}
          onOpenMobileMenu={() => setMobileOpen(true)}
          primaryAction={primaryAction}
        />
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
