import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Code2,
  Bot,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { InterviewSetupConfig } from './InterviewSetupModal';

interface WaitingRoomModalProps {
  isOpen: boolean;
  config: InterviewSetupConfig;
  onEnterStudio: () => void;
  onCancel: () => void;
  isStarting: boolean;
  error?: string | null;
}

export const WaitingRoomModal: React.FC<WaitingRoomModalProps> = ({
  isOpen,
  config,
  onEnterStudio,
  onCancel,
  isStarting,
  error
}) => {
  const [allocationStep, setAllocationStep] = useState<number>(1);
  const [prepProgress, setPrepProgress] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) {
      setAllocationStep(1);
      setPrepProgress(0);
      return;
    }

    const timer = setInterval(() => {
      setPrepProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          return 100;
        }
        return prev + 25;
      });
    }, 400);

    const stepTimer1 = setTimeout(() => setAllocationStep(2), 600);
    const stepTimer2 = setTimeout(() => setAllocationStep(3), 1200);

    return () => {
      clearInterval(timer);
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isReady = prepProgress >= 100 && allocationStep >= 3 && !isStarting && !error;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in select-none">
      <div className="relative w-full max-w-xl bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-ivory">
        {/* Glow ambient background */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-crimson/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-gold/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        {/* Header */}
        <div className="text-center space-y-2 relative z-10 pb-4 border-b border-surface-border">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-crimson/15 border border-crimson/30 text-crimson-light text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            InterviewX Virtual Stage
          </div>
          <h2 className="text-2xl font-serif font-bold text-ivory tracking-tight">
            Allocating Your Virtual Studio
          </h2>
          <p className="text-xs text-muted-light max-w-md mx-auto">
            Preparing private WebRTC audio channels, Monaco sandbox harness, and interviewer context.
          </p>
        </div>

        {error && (
          <div className="mt-4 p-3.5 rounded-2xl bg-crimson/15 border border-crimson/40 text-crimson-light text-xs flex items-center gap-2.5 relative z-10">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Progress Bar */}
        <div className="my-6 relative z-10">
          <div className="h-1.5 w-full bg-surface-elevated rounded-full overflow-hidden border border-surface-border">
            <div
              className="h-full bg-gradient-to-r from-crimson via-rose-500 to-gold rounded-full transition-all duration-300"
              style={{ width: `${prepProgress}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[10px] font-mono text-muted mt-2">
            <span>Room Allocation</span>
            <span>{prepProgress}% Synchronized</span>
          </div>
        </div>

        {/* Studio Setup Steps */}
        <div className="space-y-3 relative z-10 mb-6">
          <div className="p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-crimson/15 border border-crimson/30 flex items-center justify-center text-crimson-light">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Interviewer Persona Assigned</div>
                <div className="text-[10px] text-muted font-mono">
                  Samarth Rao • Systems Architect & Director
                </div>
              </div>
            </div>
            {allocationStep >= 1 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Loader2 className="w-4 h-4 text-muted animate-spin" />
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gold/15 border border-gold/30 flex items-center justify-center text-gold">
                <Code2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Sandboxed Test Suite Ready</div>
                <div className="text-[10px] text-muted font-mono">
                  {config.language.toUpperCase()} • {config.difficulty.toUpperCase()} • Hidden Judge Loaded
                </div>
              </div>
            </div>
            {allocationStep >= 2 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Loader2 className="w-4 h-4 text-muted animate-spin" />
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Volume2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Full-Duplex Audio & Interruption</div>
                <div className="text-[10px] text-muted font-mono">
                  WebRTC Media Track Ready • Speak Naturally
                </div>
              </div>
            </div>
            {allocationStep >= 3 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Loader2 className="w-4 h-4 text-muted animate-spin" />
            )}
          </div>
        </div>

        {/* Preparation Guidelines */}
        <div className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/20 text-amber-200 text-xs space-y-1 relative z-10 mb-6">
          <div className="font-semibold flex items-center gap-1.5 text-amber-300">
            <Clock className="w-3.5 h-3.5" />
            <span>Candidate Protocol</span>
          </div>
          <p className="text-[11px] text-amber-200/80 leading-relaxed">
            Think aloud as you brainstorm algorithmic approaches. Samarth Rao will follow your logic and discuss trade-offs in real time. You can interrupt the interviewer at any time.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-surface-border relative z-10">
          <button
            type="button"
            onClick={onCancel}
            disabled={isStarting}
            className="px-4 py-2.5 rounded-xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-muted-light hover:text-ivory text-xs font-semibold transition"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onEnterStudio}
            disabled={isStarting || !isReady}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 shadow-glow-crimson transition"
          >
            {isStarting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Entering Studio...</span>
              </>
            ) : (
              <>
                <span>Enter Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
