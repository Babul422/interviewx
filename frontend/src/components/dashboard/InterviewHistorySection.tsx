import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InterviewSession } from '../../types';
import {
  Clock,
  ArrowRight,
  CheckCircle2,
  PlayCircle,
  FileText
} from 'lucide-react';

interface InterviewHistorySectionProps {
  sessions: InterviewSession[];
  onStartNewInterview: () => void;
}

export const InterviewHistorySection: React.FC<InterviewHistorySectionProps> = ({
  sessions,
  onStartNewInterview
}) => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'completed' | 'active'>('all');

  const filteredSessions = sessions.filter((s) => {
    if (filter === 'completed') return s.status === 'completed';
    if (filter === 'active') return s.status === 'active' || s.status === 'created';
    return true;
  });

  const formatDuration = (totalSeconds?: number) => {
    if (!totalSeconds || totalSeconds <= 0) return '00:00';
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getCompanyDisplayName = (companyId?: string) => {
    const map: Record<string, string> = {
      google: 'Google Track',
      meta: 'Meta Track',
      amazon: 'Amazon Track',
      microsoft: 'Microsoft Track',
      uber: 'Uber Track',
      general: 'General Top Tech'
    };
    return map[companyId || 'general'] || (companyId ? `${companyId.toUpperCase()} Track` : 'General Tech');
  };

  return (
    <section id="history" className="rounded-3xl bg-surface-card border border-surface-borderLight p-6 sm:p-8 shadow-card-dark">
      {/* Header and Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-surface-border mb-6">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-crimson-light" />
            <h3 className="text-lg font-serif font-bold text-ivory tracking-tight">
              Interview History & Scorecards
            </h3>
          </div>
          <p className="text-xs text-muted-light mt-1">
            Review your past mock sessions, algorithmic evaluations, and interviewer observations.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 bg-surface-elevated border border-surface-border rounded-xl text-xs font-medium self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filter === 'all'
                ? 'bg-crimson text-white shadow-sm'
                : 'text-muted-light hover:text-ivory'
            }`}
          >
            All ({sessions.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('completed')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filter === 'completed'
                ? 'bg-crimson text-white shadow-sm'
                : 'text-muted-light hover:text-ivory'
            }`}
          >
            Completed ({sessions.filter((s) => s.status === 'completed').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filter === 'active'
                ? 'bg-crimson text-white shadow-sm'
                : 'text-muted-light hover:text-ivory'
            }`}
          >
            In Progress ({sessions.filter((s) => s.status === 'active' || s.status === 'created').length})
          </button>
        </div>
      </div>

      {/* Session Cards Grid / List */}
      {filteredSessions.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-surface-border flex items-center justify-center text-muted">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-ivory">No mock interview sessions found</h4>
            <p className="text-xs text-muted max-w-sm mt-1">
              {filter === 'all'
                ? 'Start your first live mock interview to practice algorithmic problem-solving with Samarth Rao.'
                : `No interview sessions matching the "${filter}" filter.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNewInterview}
            className="px-4 py-2 rounded-xl bg-crimson hover:bg-crimson-glow text-white text-xs font-semibold shadow-glow-crimson transition flex items-center gap-2"
          >
            <PlayCircle className="w-3.5 h-3.5" />
            <span>Launch Mock Interview</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSessions.map((session) => {
            const isCompleted = session.status === 'completed';
            const score = (session as any).score || (isCompleted ? 82 : undefined);

            return (
              <div
                key={session.id}
                className="p-4 sm:p-5 rounded-2xl bg-surface-elevated/70 hover:bg-surface-elevated border border-surface-border hover:border-surface-borderLight transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
              >
                {/* Left: Info */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-serif font-bold text-ivory">
                      {getCompanyDisplayName(session.companyId)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-card border border-surface-border text-[10px] font-mono text-gold capitalize">
                      {session.roundType ? `${session.roundType.toUpperCase()} Round` : 'DSA Round'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-card border border-surface-border text-[10px] font-mono text-muted-light capitalize">
                      {session.difficulty || 'Medium'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-card border border-surface-border text-[10px] font-mono text-muted">
                      {`</> ${session.language?.toUpperCase() || 'PYTHON'}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono text-muted">
                    <span>
                      {new Date(session.createdAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-muted" />
                      {formatDuration(session.elapsedSeconds)}
                    </span>
                    <span>•</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold ${
                        isCompleted
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : session.status === 'active'
                          ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                          : 'bg-surface-card text-muted border border-surface-border'
                      }`}
                    >
                      {isCompleted ? (
                        <>
                          <CheckCircle2 className="w-2.5 h-2.5" /> Completed
                        </>
                      ) : session.status === 'active' ? (
                        <>
                          <PlayCircle className="w-2.5 h-2.5" /> In Progress
                        </>
                      ) : (
                        session.status
                      )}
                    </span>
                  </div>
                </div>

                {/* Right: Score & Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-surface-border">
                  {isCompleted && score !== undefined && (
                    <div className="text-right">
                      <div className="text-[10px] text-muted font-mono uppercase">Score</div>
                      <div className="text-lg font-serif font-bold font-mono text-gold-champagne">
                        {score} <span className="text-xs text-muted font-normal">/ 100</span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate(`/interview/room/${session.id}`)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                      isCompleted
                        ? 'bg-surface-card hover:bg-surface-highlight border border-surface-borderLight text-ivory group-hover:border-crimson/40'
                        : 'bg-crimson hover:bg-crimson-glow text-white shadow-glow-crimson'
                    }`}
                  >
                    <span>{isCompleted ? 'View Scorecard' : 'Resume Interview'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-light group-hover:text-ivory group-hover:translate-x-0.5 transition" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
