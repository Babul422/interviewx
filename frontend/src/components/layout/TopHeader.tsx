import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { PATHS } from '../../routes/paths';
import {
  Search,
  Zap,
  Bell,
  Menu,
  User,
  LogOut,
  Sparkles,
  ChevronDown,
  Shield,
  HelpCircle
} from 'lucide-react';

interface TopHeaderProps {
  onToggleSidebar?: () => void;
  onOpenPlans?: () => void;
  onOpenHelp?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onToggleSidebar,
  onOpenPlans,
  onOpenHelp
}) => {
  const { user, logout, devLogin } = useAuthStore();
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const candidateName = user?.givenName || user?.fullName?.split(' ')[0] || 'Candidate';

  const handleLogout = async () => {
    await logout();
    navigate(PATHS.LOGIN);
  };

  const handleQuickDevSwitch = async () => {
    try {
      await devLogin();
      setIsDropdownOpen(false);
      navigate(PATHS.DASHBOARD);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <header className="sticky top-0 z-20 w-full bg-background-wine/80 border-b border-surface-border backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
      {/* Left side: Mobile menu & Greeting */}
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-xl bg-surface-elevated text-muted-light hover:text-ivory border border-surface-border"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div className="hidden sm:block">
          <h2 className="text-sm sm:text-base font-semibold text-ivory flex items-center gap-1.5">
            <span>{getGreeting()}, {candidateName}</span>
            <span>👋</span>
          </h2>
        </div>
      </div>

      {/* Center: Search Bar */}
      <div className="flex-1 max-w-md mx-2">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search interviews, reports, skills..."
            className="w-full bg-surface-card/90 border border-surface-border focus:border-crimson/50 rounded-2xl pl-10 pr-4 py-2 text-xs text-ivory placeholder-muted focus:outline-none focus:ring-1 focus:ring-crimson/40 transition shadow-inner"
          />
        </div>
      </div>

      {/* Right: Credits, Notifications, User Profile */}
      <div className="flex items-center gap-3 relative" ref={dropdownRef}>
        {/* Credits Badge */}
        <button
          onClick={onOpenPlans}
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-surface-elevated/90 hover:bg-surface-highlight border border-surface-borderLight text-xs font-semibold text-ivory shadow-sm transition hover:border-gold/40"
        >
          <Zap className="w-3.5 h-3.5 text-crimson-light fill-crimson/20" />
          <span className="font-mono text-gold-champagne">{user?.credits ?? 0}</span>
          <span className="text-muted hidden lg:inline">Credits</span>
        </button>

        {/* Notifications Icon */}
        <div className="relative">
          <button
            onClick={() => setIsNotifOpen(!isNotifOpen)}
            type="button"
            className="p-2 rounded-2xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-muted-light hover:text-ivory transition relative"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-crimson" />
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-surface-card border border-surface-borderLight shadow-2xl p-4 text-xs z-50 animate-in fade-in duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-surface-border mb-2 font-bold text-ivory">
                <span>Notifications</span>
                <span className="text-[10px] text-muted">1 new</span>
              </div>
              <div className="p-2 rounded-xl bg-surface-elevated border border-surface-border">
                <p className="font-semibold text-ivory text-[11px]">System Ready</p>
                <p className="text-[10px] text-muted-light mt-0.5">
                  Your AI mock interview studio is ready for realtime practice.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* User Avatar & Menu */}
        <div className="relative">
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2 p-1 rounded-2xl hover:bg-surface-elevated border border-transparent hover:border-surface-border transition"
          >
            {user?.pictureUrl ? (
              <img
                src={user.pictureUrl}
                alt={user.fullName}
                className="w-8 h-8 rounded-full border border-gold/40 object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-crimson to-purple-800 flex items-center justify-center text-xs font-bold text-white shadow-md">
                {(user?.fullName || 'Alex').charAt(0).toUpperCase()}
              </div>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-muted hidden sm:block" />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-surface-card border border-surface-borderLight shadow-2xl py-2 text-xs z-50 animate-in fade-in duration-150">
              <div className="px-4 py-2.5 border-b border-surface-border">
                <p className="font-bold text-ivory truncate">{user?.fullName || 'Candidate'}</p>
                <p className="text-[10px] text-muted truncate">{user?.email || 'dev.candidate@ai-interview.local'}</p>
                <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold/10 border border-gold/30 text-[10px] text-gold font-semibold">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>{user?.rankTier || 'Knight'}</span>
                </div>
              </div>

              <div className="py-1">
                <Link
                  to={PATHS.PROFILE}
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-muted-light hover:text-ivory hover:bg-surface-elevated transition"
                >
                  <User className="w-3.5 h-3.5 text-muted" />
                  <span>Candidate Profile</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    onOpenHelp?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-muted-light hover:text-ivory hover:bg-surface-elevated transition"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-muted" />
                  <span>Help & Support</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickDevSwitch}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-muted-light hover:text-ivory hover:bg-surface-elevated transition"
                >
                  <Shield className="w-3.5 h-3.5 text-gold" />
                  <span>Dev Mock Account</span>
                </button>
              </div>

              <div className="pt-1 border-t border-surface-border">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

