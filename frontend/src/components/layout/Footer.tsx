import React from 'react';
import { Link } from 'react-router-dom';
import { PATHS } from '../../routes/paths';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-surface-border/60 bg-[#0C0607] py-14 select-none relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-px bg-gradient-to-r from-transparent via-crimson/40 to-transparent" />
      
      <div className="max-w-7xl mx-auto px-6 sm:px-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-surface-border/40">
          {/* Brand Info */}
          <div className="space-y-4 md:col-span-1">
            <Link to={PATHS.HOME} className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F5DDA5] via-[#E9C77C] to-[#C99E42] flex items-center justify-center shadow-md border border-gold/50">
                <span className="text-[#1A0A0C] font-serif font-black text-lg leading-none">सा</span>
              </div>
              <span className="text-xl font-serif font-bold text-ivory tracking-tight">
                Interview<span className="font-serif italic text-gold-champagne font-normal">X</span>
              </span>
            </Link>
            <p className="text-xs text-muted leading-relaxed font-sans">
              Ultra-realistic AI technical mock interview studio. Practice spoken DSA, distributed systems, and behavioral rounds before the real bar.
            </p>
            <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>All Evaluator Nodes Online</span>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-gold-champagne font-semibold">
              Platform
            </h4>
            <ul className="space-y-2 text-xs text-muted-light font-sans">
              <li>
                <a href="#how-it-works" className="hover:text-ivory transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#why-it-feels-real" className="hover:text-ivory transition-colors">
                  Why It Feels Real
                </a>
              </li>
              <li>
                <a href="#interviewers" className="hover:text-ivory transition-colors">
                  AI Interviewers
                </a>
              </li>
              <li>
                <a href="#coding-experience" className="hover:text-ivory transition-colors">
                  Live Coding Sandbox
                </a>
              </li>
            </ul>
          </div>

          {/* Evaluation Criteria */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-gold-champagne font-semibold">
              Evaluation
            </h4>
            <ul className="space-y-2 text-xs text-muted-light font-sans">
              <li>
                <a href="#feedback" className="hover:text-ivory transition-colors">
                  Rubric Scorecards
                </a>
              </li>
              <li>
                <span className="text-muted">DSA & Algorithmic Bounds</span>
              </li>
              <li>
                <span className="text-muted">Distributed Systems Scale</span>
              </li>
              <li>
                <span className="text-muted">STAR Behavioral Framework</span>
              </li>
            </ul>
          </div>

          {/* Security & Access */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-gold-champagne font-semibold">
              Access & Security
            </h4>
            <ul className="space-y-2 text-xs text-muted-light font-sans">
              <li>
                <Link to={PATHS.LOGIN} className="hover:text-ivory transition-colors">
                  Candidate Login
                </Link>
              </li>
              <li>
                <span className="text-muted">Encrypted WebRTC Audio</span>
              </li>
              <li>
                <span className="text-muted">Clean-Room Architecture</span>
              </li>
              <li>
                <span className="text-muted">Zero Telemetry Leakage</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright & disclaimer */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-muted">
          <p>© {new Date().getFullYear()} InterviewX Studio. Independent Clean-Room Implementation.</p>
          <p className="text-[11px] text-muted/80">
            Calibrated against publicly observable technical evaluation benchmarks.
          </p>
        </div>
      </div>
    </footer>
  );
};
