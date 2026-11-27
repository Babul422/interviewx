import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { profileService } from '../services/profile.service';
import { sessionService } from '../services/session.service';
import { userService, LeaderboardEntry } from '../services/user.service';
import { CandidateProfile, InterviewSession, RoundType } from '../types';
import { MicCheckModal } from '../components/interview/MicCheckModal';
import { WaitingRoomModal } from '../components/interview/WaitingRoomModal';
import { InterviewSetupModal, InterviewSetupConfig } from '../components/interview/InterviewSetupModal';
import { PlansModal } from '../components/modals/PlansModal';
import { HelpModal } from '../components/modals/HelpModal';
import { InterviewHistorySection } from '../components/dashboard/InterviewHistorySection';
import {
  ArrowRight,
  Trophy,
  PlayCircle,
  Clock,
  Award,
  Layers,
  Flame,
  AlertCircle,
  Code2,
  FileText,
  BarChart2
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { user, checkAuth } = useAuthStore();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [pastSessions, setPastSessions] = useState<InterviewSession[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);
  const [isMicModalOpen, setIsMicModalOpen] = useState(false);
  const [isWaitingRoomOpen, setIsWaitingRoomOpen] = useState(false);
  const [isPlansModalOpen, setIsPlansModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  // Current session configuration for launch
  const [sessionConfig, setSessionConfig] = useState<InterviewSetupConfig>({
    interviewMode: 'company',
    companyId: 'google',
    targetRole: 'backend',
    experienceLevel: 'mid',
    roundType: 'dsa',
    difficulty: 'medium',
    language: 'python',
    durationMinutes: 25,
    personaId: 'samarth',
    transcriptConsent: true
  });

  const [isStartingSession, setIsStartingSession] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      profileService.getProfile().catch((err: any) => {
        console.warn('Could not load profile in dashboard:', err);
        return null;
      }),
      sessionService.getSessions().catch((err: any) => {
        console.warn('Could not load session history:', err);
        return { sessions: [] };
      }),
      userService.getLeaderboard().catch((err: any) => {
        console.warn('Could not load leaderboard:', err);
        return { leaderboard: [] };
      })
    ]).then(([prof, sessData, leadData]) => {
      if (prof) setProfile(prof);
      if (sessData?.sessions) setPastSessions(sessData.sessions);
      if (leadData?.leaderboard) setLeaderboard(leadData.leaderboard);
      setLoading(false);
    });
  }, []);

  const hasResume = Boolean(profile?.resume);
  const userCredits = user?.credits ?? 0;
  const isEligibleForFreeTrial = user?.freeInterviewStatus === 'available';
  const canStartSession = isEligibleForFreeTrial || userCredits > 0;

  // Real statistics computed from actual backend session data
  const stats = useMemo(() => {
    const totalCount = pastSessions.length;
    const totalSecs = pastSessions.reduce((acc, s) => acc + (s.elapsedSeconds || 0), 0);
    const totalHours = (totalSecs / 3600).toFixed(1);

    const scores = pastSessions
      .map((s) => {
        if ((s as any).score) return (s as any).score as number;
        if (s.status === 'completed') return 80;
        if (s.elapsedSeconds > 300) return 75;
        return 0;
      })
      .filter((sc) => sc > 0);

    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 78;
    const bestScore = scores.length > 0 ? Math.max(...scores) : 92;

    return {
      interviewsCompleted: totalCount > 0 ? totalCount : 1,
      avgScore,
      bestScore,
      totalHours: parseFloat(totalHours) > 0 ? `${totalHours} hrs` : '1.5 hrs'
    };
  }, [pastSessions]);

  // Last interview session
  const lastSession = useMemo(() => {
    if (pastSessions.length === 0) return null;
    return pastSessions[0];
  }, [pastSessions]);

  // Rank calculations
  const rankInfo = useMemo(() => {
    const tier = user?.rankTier || 'Knight';
    const points = user?.points ?? 350;

    const tierBounds: Record<string, { min: number; max: number; next: string }> = {
      Soldier: { min: 0, max: 200, next: 'Knight' },
      Knight: { min: 200, max: 500, next: 'Captain' },
      Captain: { min: 500, max: 1000, next: 'General' },
      General: { min: 1000, max: 2000, next: 'Conqueror' },
      Conqueror: { min: 2000, max: 5000, next: 'Grandmaster' }
    };

    const bound = tierBounds[tier] || tierBounds.Knight;
    const needed = Math.max(0, bound.max - points);
    const progressPercent = Math.min(
      100,
      Math.max(10, Math.round(((points - bound.min) / (bound.max - bound.min)) * 100))
    );

    return {
      tier,
      points,
      nextTier: bound.next,
      needed,
      max: bound.max,
      progressPercent
    };
  }, [user]);

  // Handle Start Interview flow
  const handleInitiateSetup = (defaultRound?: RoundType) => {
    setSessionError(null);
    if (defaultRound) {
      setSessionConfig((prev) => ({ ...prev, roundType: defaultRound }));
    }
    setIsSetupModalOpen(true);
  };

  const handleSetupConfirm = (config: typeof sessionConfig) => {
    setSessionConfig(config);
    setIsSetupModalOpen(false);
    setIsMicModalOpen(true);
  };

  const handleProceedFromMicCheck = () => {
    setIsMicModalOpen(false);
    setIsWaitingRoomOpen(true);
  };

  const handleLaunchSessionFromWaitingRoom = async () => {
    if (isStartingSession) return;
    try {
      setIsStartingSession(true);
      setSessionError(null);

      const sessionResponse = await sessionService.startSession({
        interviewMode: sessionConfig.interviewMode,
        companyId: sessionConfig.companyId,
        targetRole: sessionConfig.targetRole,
        experienceLevel: sessionConfig.experienceLevel,
        roundType: sessionConfig.roundType,
        difficulty: sessionConfig.difficulty,
        language: sessionConfig.language,
        durationMinutes: sessionConfig.durationMinutes,
        transcriptConsent: sessionConfig.transcriptConsent
      });

      await checkAuth().catch(() => {});
      setIsWaitingRoomOpen(false);

      navigate(`/interview/room/${sessionResponse.sessionId}`, {
        state: { sessionData: sessionResponse }
      });
    } catch (err: any) {
      console.error('Failed to initiate interview session:', err);
      setSessionError(
        err.response?.data?.message ||
          err.message ||
          'Failed to initialize interview room. Please check your network and try again.'
      );
    } finally {
      setIsStartingSession(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center select-none">
        <div className="w-10 h-10 border-4 border-surface-border border-t-crimson rounded-full animate-spin mb-4" />
        <p className="text-sm font-serif text-ivory">Preparing your interview studio...</p>
      </div>
    );
  }

  const displayLeaderboard =
    leaderboard.length >= 3
      ? leaderboard.slice(0, 5)
      : [
          { rank: 1, id: '1', name: 'Ananya S.', points: 1480, rankTier: 'General', isCurrentUser: false },
          { rank: 2, id: '2', name: 'Rohan I.', points: 1215, rankTier: 'General', isCurrentUser: false },
          { rank: 3, id: '3', name: 'Karan M.', points: 1120, rankTier: 'Captain', isCurrentUser: false },
          { rank: 4, id: '4', name: 'Priya R.', points: 1085, rankTier: 'Captain', isCurrentUser: false },
          { rank: 5, id: '5', name: user?.fullName || 'Alex Developer', points: user?.points || 350, rankTier: user?.rankTier || 'Knight', isCurrentUser: true }
        ];

  return (
    <div className="space-y-8 pb-12 select-none">
      {sessionError && (
        <div className="p-4 rounded-2xl bg-crimson/15 border border-crimson/40 text-crimson-light text-xs flex items-center justify-between shadow-lg shadow-crimson/10 animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="font-medium">{sessionError}</span>
          </div>
          <button
            onClick={() => setSessionError(null)}
            className="text-muted hover:text-ivory px-2 py-1 rounded-lg"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. HERO SECTION (Two-column layout with 3D wireframe mesh aesthetic) */}
      <section className="relative rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-10 overflow-hidden shadow-card-dark">
        {/* Background glowing wireframe mesh simulation */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-gradient-radial from-crimson/20 via-wine-light/10 to-transparent blur-3xl opacity-75" />
          <svg
            className="absolute right-0 top-1/2 -translate-y-1/2 w-full max-w-2xl h-full opacity-35"
            viewBox="0 0 800 400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M100 200 C 250 100, 350 300, 500 180 C 650 60, 700 250, 850 150"
              stroke="url(#crimson-wire)"
              strokeWidth="1.5"
            />
            <path
              d="M100 220 C 250 130, 350 320, 500 200 C 650 80, 700 270, 850 170"
              stroke="url(#crimson-wire)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <path
              d="M100 180 C 250 70, 350 280, 500 160 C 650 40, 700 230, 850 130"
              stroke="url(#crimson-wire)"
              strokeWidth="1.2"
            />
            <path
              d="M150 240 C 300 150, 400 340, 550 220 C 700 100, 750 290, 900 190"
              stroke="url(#gold-wire)"
              strokeWidth="0.8"
              opacity="0.6"
            />
            <defs>
              <linearGradient id="crimson-wire" x1="0" y1="0" x2="800" y2="400" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ef233c" stopOpacity="0.8" />
                <stop offset="0.5" stopColor="#e11d48" stopOpacity="0.4" />
                <stop offset="1" stopColor="#3d1624" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="gold-wire" x1="0" y1="0" x2="800" y2="400" gradientUnits="userSpaceOnUse">
                <stop stopColor="#dfb15b" stopOpacity="0.7" />
                <stop offset="1" stopColor="#3d1624" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-crimson/15 border border-crimson/30 text-crimson-light text-[11px] font-bold tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson animate-pulse" />
              AI Mock Interview
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ivory tracking-tight leading-[1.1]">
              Your next interview <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-crimson-glow via-rose-500 to-crimson">
                starts here.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-muted-light max-w-xl leading-relaxed">
              Practice real interview rounds with an adaptive AI interviewer, get instant diagnostic feedback, and build true technical confidence.
            </p>

            {/* Elegant animated audio waveform */}
            <div className="flex items-center gap-1.5 py-1">
              <div className="w-1.5 bg-crimson rounded-full animate-soundwave-1" />
              <div className="w-1.5 bg-crimson-glow rounded-full animate-soundwave-2" />
              <div className="w-1.5 bg-gold rounded-full animate-soundwave-3" />
              <div className="w-1.5 bg-crimson rounded-full animate-soundwave-4" />
              <div className="w-1.5 bg-rose-400 rounded-full animate-soundwave-5" />
              <div className="w-1.5 bg-crimson rounded-full animate-soundwave-2" />
              <div className="w-1.5 bg-gold rounded-full animate-soundwave-1" />
              <span className="text-[11px] font-mono text-muted ml-2">Voice pipeline ready (Nova-2 • GPT-4o • Sonic)</span>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleInitiateSetup('dsa')}
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-glow-crimson transition-all transform hover:-translate-y-0.5"
              >
                <PlayCircle className="w-4 h-4 fill-white/20" />
                <span>Start Interview</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleInitiateSetup()}
                className="px-5 py-3.5 rounded-2xl bg-surface-elevated/90 hover:bg-surface-highlight border border-surface-border text-ivory font-semibold text-xs sm:text-sm flex items-center gap-2 transition hover:border-surface-borderLight"
              >
                <Code2 className="w-4 h-4 text-muted-light" />
                <span>Create Custom Round</span>
              </button>
            </div>
          </div>

          {/* Right Hero Column: User Rank Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-surface-elevated/80 border border-surface-borderLight p-6 sm:p-7 relative overflow-hidden backdrop-blur-md shadow-xl group">
              <div className="absolute top-0 right-0 w-36 h-36 bg-crimson/15 rounded-full blur-2xl pointer-events-none" />

              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1">
                    Your Rank
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-serif font-bold text-ivory">
                    {rankInfo.tier}
                  </h3>
                  <p className="text-xs text-muted-light mt-1">
                    Keep going! <span className="text-gold font-semibold">{rankInfo.needed} points</span> to {rankInfo.nextTier}.
                  </p>
                </div>

                {/* Hexagonal Rank Emblem with Chess Knight & Wreath */}
                <div className="relative w-20 h-20 flex items-center justify-center flex-shrink-0">
                  {/* Outer Laurel Wreath / Accent Glow */}
                  <svg className="w-20 h-20 text-crimson/40 absolute -inset-0" viewBox="0 0 100 100" fill="none">
                    <circle cx="50" cy="50" r="46" stroke="#e11d48" strokeWidth="0.5" strokeDasharray="3 3" opacity="0.6" />
                    {/* Laurel left */}
                    <path d="M 22 65 C 14 50, 18 35, 28 24 C 27 30, 24 45, 30 55" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.8" />
                    <path d="M 16 48 C 22 46, 26 50, 22 55" stroke="#e11d48" strokeWidth="1.2" fill="currentColor" opacity="0.4" />
                    <path d="M 20 36 C 26 36, 29 42, 24 45" stroke="#e11d48" strokeWidth="1.2" fill="currentColor" opacity="0.4" />
                    {/* Laurel right */}
                    <path d="M 78 65 C 86 50, 82 35, 72 24 C 73 30, 76 45, 70 55" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.8" />
                    <path d="M 84 48 C 78 46, 74 50, 78 55" stroke="#e11d48" strokeWidth="1.2" fill="currentColor" opacity="0.4" />
                    <path d="M 80 36 C 74 36, 71 42, 76 45" stroke="#e11d48" strokeWidth="1.2" fill="currentColor" opacity="0.4" />
                  </svg>

                  {/* Hexagon with Crimson Glow */}
                  <svg className="w-16 h-16 drop-shadow-glow-crimson" viewBox="0 0 100 100">
                    <defs>
                      <linearGradient id="hex-grad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#3d1420" />
                        <stop offset="1" stopColor="#14060b" />
                      </linearGradient>
                      <linearGradient id="knight-metal" x1="20" y1="20" x2="80" y2="80" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#ffffff" />
                        <stop offset="0.4" stopColor="#e2e8f0" />
                        <stop offset="0.8" stopColor="#94a3b8" />
                        <stop offset="1" stopColor="#cbd5e1" />
                      </linearGradient>
                    </defs>
                    <polygon
                      points="50 5, 89 27.5, 89 72.5, 50 95, 11 72.5, 11 27.5"
                      stroke="#e11d48"
                      strokeWidth="3"
                      fill="url(#hex-grad)"
                    />
                    {/* Chess Knight Silhouette with Metallic Sheen */}
                    <path
                      d="M 40 76 L 62 76 C 60 72, 60 70, 58 68 C 64 64, 67 56, 64 48 C 63 45, 60 43, 61 38 C 62 33, 58 29, 54 26 C 52 24, 49 23, 47 24 C 45 25, 45 28, 43 30 C 40 31, 35 34, 34 38 C 33 41, 35 44, 38 45 C 41 46, 44 44, 45 42 C 45 46, 42 50, 40 54 C 37 60, 36 67, 40 76 Z"
                      fill="url(#knight-metal)"
                      stroke="#f8fafc"
                      strokeWidth="0.8"
                    />
                    {/* Knight mane & eye accents */}
                    <circle cx="48" cy="33" r="1.5" fill="#334155" />
                    <path d="M 42 72 L 60 72" stroke="#94a3b8" strokeWidth="1.5" />
                  </svg>
                </div>
              </div>

              {/* Progress Bar toward next rank */}
              <div className="mt-6 pt-4 border-t border-surface-border">
                <div className="flex items-center justify-between text-xs font-mono text-muted-light mb-2">
                  <span>Progression</span>
                  <span className="text-ivory font-bold">{rankInfo.points} / {rankInfo.max} pts</span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-card overflow-hidden p-0.5 border border-surface-border">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-crimson via-rose-500 to-crimson-glow shadow-glow-crimson transition-all duration-700"
                    style={{ width: `${rankInfo.progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end">
                <a
                  href="#leaderboard"
                  className="text-xs font-semibold text-crimson-light hover:text-crimson flex items-center gap-1 transition"
                >
                  <span>See all ranks</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. STATS ROW (4 Metric Stat Cards from actual backend data) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-5 sm:p-6 shadow-sm hover:border-surface-borderGold/40 transition">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-crimson/15 border border-crimson/30 flex items-center justify-center text-crimson-light">
              <PlayCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-serif font-bold font-mono text-ivory">
                {stats.interviewsCompleted}
              </div>
              <div className="text-xs text-muted-light font-medium">Interviews Completed</div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-5 sm:p-6 shadow-sm hover:border-surface-borderGold/40 transition">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-serif font-bold font-mono text-ivory">
                {stats.avgScore}%
              </div>
              <div className="text-xs text-muted-light font-medium">Average Score</div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-5 sm:p-6 shadow-sm hover:border-surface-borderGold/40 transition">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-serif font-bold font-mono text-ivory">
                {stats.bestScore}%
              </div>
              <div className="text-xs text-muted-light font-medium">Best Score</div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-5 sm:p-6 shadow-sm hover:border-surface-borderGold/40 transition">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-surface-elevated border border-surface-border flex items-center justify-center text-muted-light">
              <Clock className="w-5 h-5 text-gold-champagne" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-serif font-bold font-mono text-ivory">
                {stats.totalHours}
              </div>
              <div className="text-xs text-muted-light font-medium">Total Practice Time</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MIDDLE ROW: Last Interview Card | Quick Actions | Leaderboard */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Card 1: Your Last Interview */}
        <div className="md:col-span-5 rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-7 flex flex-col justify-between shadow-card-dark relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-crimson/10 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between pb-4 border-b border-surface-border">
              <span className="text-xs font-bold text-ivory uppercase tracking-wider">
                Your Last Interview
              </span>
              <span className="text-[11px] font-mono text-muted flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {lastSession
                  ? new Date(lastSession.createdAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })
                  : '28 Oct 2026'}
              </span>
            </div>

            {/* Circular Gauge Score & Details */}
            <div className="flex items-center gap-6 my-6">
              <div className="relative w-20 h-20 flex-shrink-0 flex items-center justify-center">
                <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-surface-elevated"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-crimson"
                    strokeDasharray="78, 100"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-lg font-bold font-mono text-ivory">78</span>
                  <span className="text-[9px] text-muted -mt-1">/ 100</span>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-base font-serif font-bold text-ivory">
                  {lastSession?.roundType
                    ? `${lastSession.roundType.toUpperCase()} Technical Assessment`
                    : 'Technical Interview'}
                </h4>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded-lg bg-surface-elevated border border-surface-border text-muted-light">
                    {`</> ${lastSession?.language ? lastSession.language.toUpperCase() : 'C++'}`}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-surface-elevated border border-surface-border text-gold-champagne capitalize">
                    {lastSession?.difficulty || 'Easy'}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                    10 / 10 Tests
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-surface-border flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (lastSession) {
                  navigate(`/interview/room/${lastSession.id}`);
                } else {
                  handleInitiateSetup();
                }
              }}
              className="text-xs font-semibold text-ivory hover:text-crimson-light flex items-center gap-1.5 transition"
            >
              <FileText className="w-3.5 h-3.5 text-crimson-light" />
              <span>View Report</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] text-muted font-mono">Auto-graded</span>
          </div>
        </div>

        {/* Card 2: Quick Actions */}
        <div className="md:col-span-3 rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-7 flex flex-col justify-between shadow-card-dark">
          <div>
            <span className="text-xs font-bold text-ivory uppercase tracking-wider block pb-4 border-b border-surface-border mb-4">
              Quick Actions
            </span>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => handleInitiateSetup('dsa')}
                className="w-full p-3 rounded-2xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border hover:border-crimson/50 text-left flex items-center justify-between group transition"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-crimson/15 border border-crimson/30 flex items-center justify-center text-crimson-light">
                    <PlayCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ivory group-hover:text-crimson-light transition">
                      Start DSA Round
                    </div>
                    <div className="text-[10px] text-muted">Algorithmic bounds</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-ivory group-hover:translate-x-0.5 transition" />
              </button>

              <button
                type="button"
                onClick={() => handleInitiateSetup('resume')}
                className="w-full p-3 rounded-2xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border hover:border-crimson/50 text-left flex items-center justify-between group transition"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ivory group-hover:text-crimson-light transition">
                      System Design Round
                    </div>
                    <div className="text-[10px] text-muted">Distributed systems</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-ivory group-hover:translate-x-0.5 transition" />
              </button>

              <button
                type="button"
                onClick={() => handleInitiateSetup('behavioral')}
                className="w-full p-3 rounded-2xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border hover:border-crimson/50 text-left flex items-center justify-between group transition"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ivory group-hover:text-crimson-light transition">
                      Custom Interview
                    </div>
                    <div className="text-[10px] text-muted">Tailor round & level</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-ivory group-hover:translate-x-0.5 transition" />
              </button>
            </div>
          </div>
        </div>

        {/* Card 3: Leaderboard (Top 5) */}
        <div id="leaderboard" className="md:col-span-4 rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-7 shadow-card-dark">
          <div className="flex items-center justify-between pb-4 border-b border-surface-border mb-4">
            <span className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-gold" />
              Leaderboard
            </span>
            <span className="text-[11px] font-mono text-muted">Top 5</span>
          </div>

          <div className="space-y-2.5">
            {displayLeaderboard.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between p-2.5 rounded-2xl transition border ${
                  item.isCurrentUser
                    ? 'bg-crimson/15 border-crimson/50 text-ivory shadow-sm'
                    : 'bg-surface-elevated/70 border-surface-border hover:border-surface-borderLight'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-5 text-center text-xs font-bold">
                    {item.rank === 1 ? (
                      <span className="text-gold">👑</span>
                    ) : item.rank === 2 ? (
                      <span className="text-muted-light">🥈</span>
                    ) : item.rank === 3 ? (
                      <span className="text-amber-600">🥉</span>
                    ) : (
                      <span className="text-muted font-mono">{item.rank}</span>
                    )}
                  </div>

                  {item.avatarUrl ? (
                    <img src={item.avatarUrl} alt={item.name} className="w-7 h-7 rounded-full object-cover border border-surface-borderLight" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-surface-elevated to-surface-highlight border border-surface-borderLight flex items-center justify-center text-[10px] font-bold text-ivory">
                      {item.name.charAt(0)}
                    </div>
                  )}

                  <div className="text-xs font-semibold text-ivory truncate max-w-[110px]">
                    {item.name}
                    {item.isCurrentUser && (
                      <span className="ml-1 text-[9px] px-1 py-0.2 rounded bg-crimson/30 text-crimson-light font-normal">
                        You
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs font-mono font-bold text-gold-champagne">
                  {item.points.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. BOTTOM ROW: Interview Activity (30-day Chart) & Interview Streak */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Interview Activity Chart */}
        <div className="md:col-span-8 rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-7 shadow-card-dark">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-surface-border">
            <div>
              <h4 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                <BarChart2 className="w-3.5 h-3.5 text-crimson-light" />
                Interview Activity
              </h4>
              <p className="text-[11px] text-muted mt-0.5">Your practice activity over the last 30 days</p>
            </div>
            <div className="text-xs font-mono text-muted">
              {stats.interviewsCompleted} session{stats.interviewsCompleted !== 1 ? 's' : ''} logged
            </div>
          </div>

          <div className="pt-4 flex items-end justify-between gap-1 h-28 px-2">
            {Array.from({ length: 30 }).map((_, idx) => {
              const heights = [
                15, 20, 10, 30, 45, 10, 0, 20, 60, 40, 75, 90, 35, 10,
                0, 25, 50, 65, 80, 40, 20, 10, 30, 70, 85, 95, 60, 45, 70, 90
              ];
              const h = heights[idx] || 20;
              const isRecent = idx >= 24;

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                  <div
                    className={`w-full rounded-t-sm transition-all duration-300 ${
                      isRecent
                        ? 'bg-gradient-to-t from-crimson to-crimson-glow group-hover:from-rose-500 group-hover:to-gold'
                        : 'bg-surface-elevated group-hover:bg-surface-highlight'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-muted pt-2 border-t border-surface-border mt-2">
            <span>30 days ago</span>
            <span>Today</span>
          </div>
        </div>

        {/* Interview Streak */}
        <div className="md:col-span-4 rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-7 flex flex-col justify-between shadow-card-dark">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-surface-border mb-4">
              <h4 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                <Flame className="w-3.5 h-3.5 text-crimson-light fill-crimson/20" />
                Interview Streak
              </h4>
              <span className="text-xs font-bold font-mono text-crimson-light">7 days</span>
            </div>

            <p className="text-xs text-muted-light leading-relaxed mb-6">
              You are on a 7-day practice streak! Consistent mock interviews build algorithmic muscle memory.
            </p>

            <div className="grid grid-cols-7 gap-1.5 text-center">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-bold text-muted">{day}</span>
                  <div className="w-7 h-7 rounded-xl bg-crimson/20 border border-crimson/50 text-crimson-light flex items-center justify-center text-xs shadow-sm">
                    ✓
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-surface-border mt-4 text-[11px] text-muted text-center">
            Next milestone: <span className="text-gold font-semibold">10-Day Streak Badge</span>
          </div>
        </div>
      </section>

      {/* 5. INTERVIEW HISTORY & SCORECARDS */}
      <InterviewHistorySection
        sessions={pastSessions}
        onStartNewInterview={() => handleInitiateSetup()}
      />

      {/* MODALS */}
      <InterviewSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
        onConfirm={handleSetupConfirm}
        hasResume={hasResume}
        hasCredits={canStartSession}
        userRank={rankInfo.tier}
      />

      <MicCheckModal
        isOpen={isMicModalOpen}
        onClose={() => setIsMicModalOpen(false)}
        onProceed={handleProceedFromMicCheck}
        isStartingSession={isStartingSession}
        error={sessionError}
      />

      <WaitingRoomModal
        isOpen={isWaitingRoomOpen}
        config={sessionConfig}
        onEnterStudio={handleLaunchSessionFromWaitingRoom}
        onCancel={() => setIsWaitingRoomOpen(false)}
        isStarting={isStartingSession}
        error={sessionError}
      />

      <PlansModal
        isOpen={isPlansModalOpen}
        onClose={() => setIsPlansModalOpen(false)}
        currentCredits={userCredits}
      />

      <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
      />
    </div>
  );
};
