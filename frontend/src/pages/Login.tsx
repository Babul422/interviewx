import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { PATHS } from '../routes/paths';
import { GoogleButton } from '../components/auth/GoogleButton';
import { Auth0Button } from '../components/auth/Auth0Button';
import { Sparkles, CheckCircle2, AlertCircle, ArrowRight, UserCheck, Shield, ChevronLeft } from 'lucide-react';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, devLogin } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [isDevLoggingIn, setIsDevLoggingIn] = useState(false);

  const from = (location.state as any)?.from?.pathname || PATHS.DASHBOARD;

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const errorParam = params.get('error');
    if (errorParam) {
      setError(decodeURIComponent(errorParam));
    }
  }, [location.search]);

  const handleDevLogin = async () => {
    try {
      setIsDevLoggingIn(true);
      setError(null);
      await devLogin();
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to initialize development session.');
    } finally {
      setIsDevLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center py-16 px-4 bg-[#10090A] text-[#F7F0E9] relative overflow-hidden select-none">
      {/* Background radial glow & grid */}
      <div className="absolute inset-0 bg-grid-pattern opacity-60 pointer-events-none" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-gradient-radial from-crimson/15 via-rose-950/15 to-transparent blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-gold/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Back Link */}
        <div className="flex items-center justify-between">
          <Link
            to={PATHS.HOME}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-muted hover:text-ivory transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back to Homepage</span>
          </Link>
          <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Studio Online
          </span>
        </div>

        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center">
            <Link to={PATHS.HOME} className="inline-flex items-center gap-3 group">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F5DDA5] via-[#E9C77C] to-[#C99E42] flex items-center justify-center shadow-xl shadow-gold/25 border border-gold/50 group-hover:scale-105 transition-transform">
                <span className="text-[#1A0A0C] font-serif font-black text-2xl leading-none">सा</span>
              </div>
              <span className="text-3xl sm:text-4xl font-serif font-bold text-ivory tracking-tight">
                Interview<span className="font-serif italic text-gold-champagne font-normal">X</span>
              </span>
            </Link>
          </div>

          <p className="text-xs sm:text-sm text-muted-light max-w-sm mx-auto leading-relaxed font-sans">
            The ultra-realistic AI voice interview studio for high-calibre technical assessments.
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-[#16090B] border border-surface-borderLight rounded-3xl p-8 sm:p-10 shadow-2xl shadow-crimson/10 relative overflow-hidden">
          {error && (
            <div className="mb-6 p-4 rounded-2xl bg-crimson/15 border border-crimson/40 text-crimson-light text-xs flex items-center gap-2.5 shadow-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-6">
            <div className="text-center pb-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-elevated border border-surface-borderLight text-gold-champagne text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-gold" />
                Engineering Access Portal
              </div>
              <h2 className="text-xl font-serif font-bold text-ivory mt-3">
                Sign In to Studio
              </h2>
              <p className="text-xs text-muted mt-1 font-sans">
                Enter with development credentials to access candidate telemetry and live rooms.
              </p>
            </div>

            {/* Authentication Provider Options */}
            <div className="space-y-3">
              <GoogleButton onError={(msg) => setError(msg)} />
              <Auth0Button onError={(msg) => setError(msg)} />

              <div className="relative py-2 flex items-center justify-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-surface-border" />
                </div>
                <span className="relative px-3 bg-[#16090B] text-[11px] font-mono text-muted uppercase tracking-wider">
                  Or offline developer mode
                </span>
              </div>

              {/* Dev Login Action Button */}
              <button
                onClick={handleDevLogin}
                disabled={isDevLoggingIn}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2.5 shadow-glow-crimson transition-all transform hover:-translate-y-0.5 active:translate-y-0"
              >
                {isDevLoggingIn ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Authorizing Session...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Dev Login (Alex Developer)</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </button>
            </div>

            {/* Information badges */}
            <div className="pt-4 border-t border-surface-border space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-muted-light font-sans">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                <span>Instant session rotation with CSRF replay protection</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-light font-sans">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                <span>Full WebRTC voice pipeline enabled (Samarth Rao persona)</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-light font-sans">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                <span>Leaderboard rank tracking and credit reservation</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-xs text-muted flex items-center justify-center gap-2 font-mono">
          <Shield className="w-3.5 h-3.5 text-gold/70" />
          <span>InterviewX Studio Edition • Clean-Room Architecture</span>
        </div>
      </div>
    </div>
  );
};
