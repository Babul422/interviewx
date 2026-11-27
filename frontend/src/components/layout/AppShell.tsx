import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { PlansModal } from '../modals/PlansModal';
import { HelpModal } from '../modals/HelpModal';
import { useAuthStore } from '../../store/authStore';
import { PATHS } from '../../routes/paths';

interface AppShellProps {
  children?: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { user, checkAuth } = useAuthStore();
  const location = useLocation();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isPlansOpen, setIsPlansOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Standalone full-screen pages (Interview Room, Login, Public Landing, or Onboarding)
  const isInterviewRoom = location.pathname.startsWith('/interview/room');
  const isLoginPage = location.pathname === PATHS.LOGIN;
  const isLandingPage = location.pathname === PATHS.HOME;
  const isOnboardingPage = location.pathname === PATHS.ONBOARDING;

  if (isInterviewRoom || isLoginPage || isLandingPage || isOnboardingPage) {
    return <>{children || <Outlet />}</>;
  }

  return (
    <div className="min-h-screen flex bg-background text-ivory">
      {/* Persistent Left Sidebar */}
      <Sidebar
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenPlans={() => setIsPlansOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <TopHeader
          onToggleSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenPlans={() => setIsPlansOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6">
          {children || <Outlet />}
        </main>
      </div>

      {/* Global Shared Modals */}
      <PlansModal
        isOpen={isPlansOpen}
        onClose={() => setIsPlansOpen(false)}
        currentCredits={user?.credits ?? 0}
      />
      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
};
