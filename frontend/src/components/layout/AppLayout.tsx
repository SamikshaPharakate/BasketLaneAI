import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { Toaster } from '@/components/common/Toaster';
import { useAppStore } from '@/context/AppStoreContext';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export const AppLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isLoadingData, simulatedError, clearSimulatedError, refreshData } = useAppStore();

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar onOpenSidebar={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            {isLoadingData ? (
              <LoadingState />
            ) : simulatedError ? (
              <ErrorState
                message={simulatedError}
                onRetry={() => {
                  clearSimulatedError();
                  refreshData(false);
                }}
              />
            ) : (
              <Outlet />
            )}
          </div>
        </main>
      </div>
      <Toaster />
    </div>
  );
};
