import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PATHS } from '../../routes/paths';
import {
  Home,
  PlayCircle,
  Clock,
  BarChart3,
  Trophy,
  Layers,
  User,
  Settings,
  HelpCircle,
  Gem,
  ArrowRight,
  X
} from 'lucide-react';

interface SidebarProps {
  onOpenSetup?: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  onOpenPlans?: () => void;
  onOpenHelp?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onOpenSetup,
  isOpenMobile = false,
  onCloseMobile,
  onOpenPlans,
  onOpenHelp
}) => {
  const location = useLocation();

  const navItems = [
    { label: 'Home', icon: Home, path: PATHS.DASHBOARD },
    { label: 'Interview', icon: PlayCircle, onClick: onOpenSetup },
    { label: 'History', icon: Clock, path: `${PATHS.DASHBOARD}#history` },
    { label: 'Reports', icon: BarChart3, path: `${PATHS.DASHBOARD}#reports` },
    { label: 'Leaderboard', icon: Trophy, path: `${PATHS.DASHBOARD}#leaderboard` },
    { label: 'Plans', icon: Layers, onClick: onOpenPlans, path: PATHS.PRICING }
  ];

  const workspaceItems = [
    { label: 'Profile', icon: User, path: PATHS.PROFILE },
    { label: 'Settings', icon: Settings, path: PATHS.PROFILE },
    { label: 'Help & Support', icon: HelpCircle, onClick: onOpenHelp }
  ];

  const isCurrent = (path?: string) => {
    if (!path) return false;
    if (path.includes('#')) {
      return location.pathname + location.hash === path;
    }
    return location.pathname === path && !location.hash;
  };

  const content = (
    <div className="flex flex-col h-full justify-between p-4 bg-background-wine/90 border-r border-surface-border backdrop-blur-xl w-64 select-none">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 pt-2 pb-1">
          <Link to={PATHS.DASHBOARD} className="flex items-center gap-2.5 group">
            {/* Consistent Golden "सा" Emblem Logo */}
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F5DDA5] via-[#E9C77C] to-[#C99E42] flex items-center justify-center shadow-lg shadow-gold/20 border border-gold/50 group-hover:scale-105 transition-transform">
              <span className="text-[#1A0A0C] font-serif font-black text-lg leading-none">सा</span>
            </div>
            <div className="flex items-baseline">
              <span className="text-lg font-serif font-bold text-ivory tracking-tight">Interview</span>
              <span className="text-lg font-serif italic text-gold-champagne font-normal tracking-tight">X</span>
            </div>
          </Link>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg text-muted hover:text-ivory bg-surface-elevated"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Main Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isCurrent(item.path);

            if (item.onClick) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    item.onClick?.();
                    onCloseMobile?.();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold tracking-wide transition-all ${
                    active
                      ? 'bg-crimson/20 border border-crimson/50 text-white shadow-lg shadow-crimson/15'
                      : 'text-muted-light hover:text-ivory hover:bg-surface-elevated/70'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-crimson-light' : 'text-muted'}`} />
                  <span>{item.label}</span>
                </button>
              );
            }

            return (
              <Link
                key={item.label}
                to={item.path || PATHS.DASHBOARD}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold tracking-wide transition-all ${
                  active
                    ? 'bg-crimson/20 border border-crimson/50 text-white shadow-lg shadow-crimson/15'
                    : 'text-muted-light hover:text-ivory hover:bg-surface-elevated/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-crimson-light' : 'text-muted'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Workspace Navigation */}
        <div className="pt-2">
          <div className="px-3.5 pb-2 text-[10px] font-bold text-muted uppercase tracking-wider">
            Workspace
          </div>
          <nav className="space-y-1">
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              const active = isCurrent(item.path);

              if (item.onClick) {
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      item.onClick?.();
                      onCloseMobile?.();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-muted-light hover:text-ivory hover:bg-surface-elevated/70 transition-all"
                  >
                    <Icon className="w-4 h-4 text-muted" />
                    <span>{item.label}</span>
                  </button>
                );
              }

              return (
                <Link
                  key={item.label}
                  to={item.path || PATHS.PROFILE}
                  onClick={onCloseMobile}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold tracking-wide transition-all ${
                    active
                      ? 'bg-surface-elevated border border-surface-borderLight text-white'
                      : 'text-muted-light hover:text-ivory hover:bg-surface-elevated/70'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-gold' : 'text-muted'}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Go Premium Card */}
      <div className="relative">
        <div className="p-4 rounded-3xl bg-gradient-to-b from-surface-elevated to-surface-card border border-surface-borderLight shadow-xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-crimson/15 rounded-full blur-2xl pointer-events-none group-hover:bg-crimson/25 transition-colors" />
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-6 h-6 rounded-lg bg-gold/20 border border-gold/40 flex items-center justify-center text-gold">
              <Gem className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-ivory">Go Premium</span>
          </div>
          <p className="text-[11px] text-muted-light leading-relaxed mb-3">
            Unlock unlimited interviews, detailed feedback, and more.
          </p>
          <button
            type="button"
            onClick={() => {
              onOpenPlans?.();
              onCloseMobile?.();
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-crimson hover:bg-crimson-glow text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-glow-crimson"
          >
            <span>Upgrade Now</span>
            <ArrowRight className="w-3 h-3 text-white" />
          </button>
        </div>

        {/* Decorative subtle wireframe mesh at sidebar bottom */}
        <div className="h-8 overflow-hidden opacity-30 mt-1 pointer-events-none">
          <svg className="w-full h-12 text-crimson" viewBox="0 0 200 40" fill="none">
            <path d="M0 35 C 50 10, 100 40, 150 15 C 180 0, 200 20, 220 10" stroke="currentColor" strokeWidth="1" />
            <path d="M0 25 C 40 5, 90 35, 140 10 C 170 -5, 190 15, 210 5" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 3" />
          </svg>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:flex flex-shrink-0 h-screen sticky top-0 z-30">
        {content}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
