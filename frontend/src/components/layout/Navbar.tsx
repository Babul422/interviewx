import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { PATHS } from '../../routes/paths';
import { LogOut, User as UserIcon } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuthStore();
  const navigate = useNavigate();
  const [activeTheme, setActiveTheme] = useState<'crimson' | 'ember' | 'violet' | 'charcoal'>('crimson');
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate(PATHS.HOME);
  };

  const themes = [
    { id: 'crimson', name: 'Crimson & Gold', bg: '#10090A', dot: '#CD2D37' },
    { id: 'ember', name: 'Ember Night', bg: '#0A0706', dot: '#D9653D' },
    { id: 'violet', name: 'Cosmic Violet', bg: '#15122A', dot: '#7A5AE6' },
    { id: 'charcoal', name: 'Charcoal & Gold', bg: '#111111', dot: '#D4AF5A' }
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-background/80 backdrop-blur-xl border-b border-surface-border/50 select-none">
      <div className="max-w-7xl mx-auto px-6 sm:px-10 h-20 flex items-center justify-between">
        {/* Left: Brand Logo */}
        <Link to={PATHS.HOME} className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F5DDA5] via-[#E9C77C] to-[#C99E42] flex items-center justify-center shadow-lg shadow-gold/20 border border-gold/50 group-hover:scale-105 transition-transform">
            <span className="text-[#1A0A0C] font-serif font-black text-xl leading-none">सा</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-serif font-bold text-ivory tracking-tight">
              Interview<span className="font-serif italic text-gold-champagne font-normal">X</span>
            </span>
          </div>
        </Link>

        {/* Center: Minimal Navigation */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-sans font-medium text-muted">
          <a
            href="#how-it-works"
            className="hover:text-ivory transition-colors"
          >
            How it works
          </a>
          <a
            href="#why-it-feels-real"
            className="hover:text-ivory transition-colors"
          >
            Why it feels real
          </a>
          <a
            href="#interviewers"
            className="hover:text-ivory transition-colors"
          >
            Interviewers
          </a>
          {isAuthenticated && (
            <Link
              to={PATHS.DASHBOARD}
              className="text-gold hover:text-gold-light font-semibold transition-colors"
            >
              Studio Dashboard
            </Link>
          )}
        </nav>

        {/* Right: Theme Control & Auth */}
        <div className="flex items-center gap-3">
          {/* Theme Palette Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
              className="w-9 h-9 rounded-full bg-surface-elevated hover:bg-surface-highlight border border-surface-border flex items-center justify-center text-muted-light hover:text-ivory transition"
              title="Theme Engine"
            >
              <div className="w-4 h-4 grid grid-cols-2 gap-0.5 transform rotate-45">
                <div className="rounded-tl-sm bg-[#CD2D37]" />
                <div className="rounded-tr-sm bg-[#E9C77C]" />
                <div className="rounded-bl-sm bg-[#7A5AE6]" />
                <div className="rounded-br-sm bg-[#D4AF5A]" />
              </div>
            </button>

            {isThemeMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-surface-card border border-surface-borderLight rounded-2xl p-2 shadow-2xl z-50 animate-in fade-in">
                <div className="text-[10px] font-mono text-muted uppercase tracking-wider px-2 py-1">
                  Select Theme
                </div>
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTheme(t.id as any);
                      setIsThemeMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-left transition ${
                      activeTheme === t.id
                        ? 'bg-crimson/20 text-ivory font-semibold'
                        : 'text-muted-light hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: t.dot }} />
                    <span>{t.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sign In / User Actions */}
          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              <Link
                to={PATHS.DASHBOARD}
                className="px-4 py-2 rounded-full bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-xs font-semibold text-ivory flex items-center gap-2 transition"
              >
                <UserIcon className="w-3.5 h-3.5 text-gold" />
                <span>Dashboard</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-full hover:bg-surface-elevated text-muted hover:text-crimson-light transition"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to={PATHS.LOGIN}
              className="px-5 py-2.5 rounded-full bg-surface-elevated hover:bg-surface-highlight border border-surface-borderLight text-xs font-semibold text-ivory tracking-wide transition shadow-sm hover:border-gold/40"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
