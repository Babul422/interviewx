import React from 'react';
import { IInterviewFeedback, RoundType } from '../../types';
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  Code2,
  MessageSquare,
  Cpu,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  BarChart3
} from 'lucide-react';

interface InterviewFeedbackReportProps {
  feedback: IInterviewFeedback;
  problemTitle?: string;
  companyId?: string;
  roundType?: RoundType | string;
  difficulty?: string;
  onReturnToDashboard: () => void;
}

export const InterviewFeedbackReport: React.FC<InterviewFeedbackReportProps> = ({
  feedback,
  problemTitle = 'Longest Substring Without Repeating Characters',
  companyId = 'google',
  roundType = 'dsa',
  difficulty = 'medium',
  onReturnToDashboard
}) => {
  const { recommendation, overallScore, summary, measuredMetrics, competencies, keyStrengths, areasForImprovement, actionableAdvice } = feedback;

  const getRecommendationBadge = (rec: string) => {
    switch (rec) {
      case 'Strong Hire':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm';
      case 'Hire':
        return 'bg-teal-500/15 text-teal-300 border-teal-500/40';
      case 'Lean Hire':
        return 'bg-gold/15 text-gold-champagne border-gold/40';
      case 'Lean No Hire':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
      default:
        return 'bg-terracotta/15 text-terracotta border-terracotta/40';
    }
  };

  const formatElapsed = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainingSecs = sec % 60;
    return `${mins}m ${remainingSecs}s`;
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#0D0805] text-[#FAF3EF] p-4 sm:p-6 lg:p-8 select-none">
      <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8 pb-12 animate-in fade-in">
        {/* Top Header Card: Outcome & Overall Score */}
        <div className="p-6 sm:p-8 rounded-3xl bg-[#170F0B] border border-[#2E1E14] shadow-card-dark relative overflow-hidden">
          {/* Ambient Top Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-1.5 bg-gradient-to-r from-transparent via-[#ECC972] to-transparent rounded-full blur-sm" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className={`px-3 py-1 rounded-full text-xs font-serif font-bold uppercase tracking-wider border ${getRecommendationBadge(recommendation)}`}>
                  {recommendation}
                </span>
                <span className="text-xs font-mono text-gold-champagne uppercase px-2.5 py-1 rounded-full bg-[#241710] border border-[#3E281C]">
                  {companyId} • {roundType.toUpperCase()} ({difficulty})
                </span>
                <span className="text-xs font-mono text-[#BDAFA7]">
                  {problemTitle}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ivory tracking-tight">
                Technical Assessment Scorecard
              </h1>

              <div className="flex items-center space-x-2 text-xs text-[#BDAFA7] font-mono">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Evaluator: Samarth Rao (AI Staff Engineer & Systems Lead)</span>
              </div>
            </div>

            {/* Overall Score Dial */}
            <div className="flex items-center space-x-4 bg-[#110B08] border border-[#2E1E14] p-4 rounded-2xl flex-shrink-0 self-start md:self-auto">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#241710] to-[#1C120C] border border-[#ECC972]/40 flex flex-col items-center justify-center">
                <span className="text-2xl font-serif font-bold text-[#ECC972] leading-none">
                  {overallScore}
                </span>
                <span className="text-[10px] font-mono text-[#BDAFA7] uppercase mt-0.5">/ 100</span>
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Overall Caliber</div>
                <div className="text-[11px] text-[#BDAFA7]">Weighted 4-factor FAANG index</div>
              </div>
            </div>
          </div>

          {/* Executive Summary Narrative */}
          <div className="mt-6 pt-6 border-t border-[#2E1E14]">
            <h4 className="text-xs font-mono uppercase tracking-wider text-gold-champagne mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#ECC972]" />
              <span>Interviewer Executive Brief</span>
            </h4>
            <p className="text-xs sm:text-sm text-[#D4C8C2] leading-relaxed">
              {summary}
            </p>
          </div>
        </div>

        {/* SECTION 1: MEASURED METRICS */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#BDAFA7]">
            <BarChart3 className="w-4 h-4 text-[#ECC972]" />
            <span>Empirical Sandbox Metrics (Deterministic)</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {/* Metric 1: Tests Passed */}
            <div className="p-4 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-1">
              <div className="text-[11px] font-mono text-[#BDAFA7]">Evaluation Tests</div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-ivory flex items-baseline gap-1">
                <span className="text-emerald-400">{measuredMetrics.passedTests}</span>
                <span className="text-xs text-[#BDAFA7] font-mono">/ {measuredMetrics.totalEvaluationTests}</span>
              </div>
              <div className="text-[10px] text-emerald-400 font-medium">Passed during live round</div>
            </div>

            {/* Metric 2: Best Score */}
            <div className="p-4 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-1">
              <div className="text-[11px] font-mono text-[#BDAFA7]">Best Score</div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-ivory flex items-baseline gap-1">
                <span className="text-gold-champagne">{measuredMetrics.bestScore}</span>
                <span className="text-xs text-[#BDAFA7] font-mono">%</span>
              </div>
              <div className="text-[10px] text-gold-champagne font-medium">{measuredMetrics.totalSubmissions} submissions</div>
            </div>

            {/* Metric 3: Programming Language */}
            <div className="p-4 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-1">
              <div className="text-[11px] font-mono text-[#BDAFA7]">Language</div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-ivory capitalize">
                {measuredMetrics.language || 'Python'}
              </div>
              <div className="text-[10px] text-emerald-400 font-medium">Production runtime</div>
            </div>

            {/* Metric 4: Stage Completion Duration */}
            <div className="p-4 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-1">
              <div className="text-[11px] font-mono text-[#BDAFA7]">Total Duration</div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-ivory">
                {formatElapsed(measuredMetrics.elapsedSeconds)}
              </div>
              <div className="text-[10px] text-[#BDAFA7] font-medium">
                {measuredMetrics.totalTurns} spoken exchanges
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: COMPETENCIES BREAKDOWN */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#BDAFA7]">
            <TrendingUp className="w-4 h-4 text-[#ECC972]" />
            <span>Evaluator Competency Rubric</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Competency 1: Problem Solving */}
            <div className="p-5 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-[#241710] border border-[#3E281C] flex items-center justify-center text-[#ECC972]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-serif font-bold text-ivory">Problem Solving & Algorithms</h4>
                </div>
                <span className="text-xs font-mono font-bold text-[#ECC972]">
                  {competencies.problemSolving.score}/100
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#110B08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#DEB855] to-[#F5D88E] rounded-full"
                  style={{ width: `${competencies.problemSolving.score}%` }}
                />
              </div>

              <p className="text-xs text-[#D4C8C2] leading-relaxed">
                {competencies.problemSolving.summary}
              </p>

              <div className="pt-2 border-t border-[#2E1E14] space-y-1">
                {competencies.problemSolving.strengths.slice(0, 2).map((s, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-400">
                    <CheckCircle2 className="w-3 h-3 flex-shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Competency 2: Code Quality */}
            <div className="p-5 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-[#241710] border border-[#3E281C] flex items-center justify-center text-emerald-400">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-serif font-bold text-ivory">Code Quality & Correctness</h4>
                </div>
                <span className="text-xs font-mono font-bold text-[#ECC972]">
                  {competencies.codeQuality.score}/100
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#110B08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-[#ECC972] rounded-full"
                  style={{ width: `${competencies.codeQuality.score}%` }}
                />
              </div>

              <p className="text-xs text-[#D4C8C2] leading-relaxed">
                {competencies.codeQuality.summary}
              </p>

              <div className="pt-2 border-t border-[#2E1E14] space-y-1">
                {competencies.codeQuality.strengths.slice(0, 2).map((s, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-400">
                    <CheckCircle2 className="w-3 h-3 flex-shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Competency 3: Technical Communication */}
            <div className="p-5 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-[#241710] border border-[#3E281C] flex items-center justify-center text-gold-champagne">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-serif font-bold text-ivory">Technical Communication</h4>
                </div>
                <span className="text-xs font-mono font-bold text-[#ECC972]">
                  {competencies.communication.score}/100
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#110B08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#C49B36] to-[#F5D88E] rounded-full"
                  style={{ width: `${competencies.communication.score}%` }}
                />
              </div>

              <p className="text-xs text-[#D4C8C2] leading-relaxed">
                {competencies.communication.summary}
              </p>

              <div className="pt-2 border-t border-[#2E1E14] space-y-1">
                {competencies.communication.strengths.slice(0, 2).map((s, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-400">
                    <CheckCircle2 className="w-3 h-3 flex-shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Competency 4: Asymptotic Complexity */}
            <div className="p-5 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-[#241710] border border-[#3E281C] flex items-center justify-center text-emerald-400">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-serif font-bold text-ivory">Asymptotic Complexity</h4>
                </div>
                <span className="text-xs font-mono font-bold text-[#ECC972]">
                  {competencies.complexityAnalysis.score}/100
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#110B08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-teal-400 to-emerald-400 rounded-full"
                  style={{ width: `${competencies.complexityAnalysis.score}%` }}
                />
              </div>

              <p className="text-xs text-[#D4C8C2] leading-relaxed">
                {competencies.complexityAnalysis.summary}
              </p>

              <div className="pt-2 border-t border-[#2E1E14] space-y-1">
                {competencies.complexityAnalysis.strengths.slice(0, 2).map((s, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-400">
                    <CheckCircle2 className="w-3 h-3 flex-shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: STRENGTHS & GROWTH AREAS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Key Strengths */}
          <div className="p-5 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Key Demonstrated Strengths</span>
            </h4>
            <ul className="space-y-2">
              {keyStrengths.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-[#D4C8C2] leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0 mt-1.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Areas for Improvement */}
          <div className="p-5 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-gold-champagne flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#ECC972]" />
              <span>Calibration & Growth Areas</span>
            </h4>
            <ul className="space-y-2">
              {areasForImprovement.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-[#D4C8C2] leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ECC972] flex-shrink-0 mt-1.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* SECTION 4: ACTIONABLE FAANG ENGINEERING ADVICE */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#170F0B] border border-[#2E1E14] space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-wider text-gold-champagne flex items-center gap-2">
            <Award className="w-4 h-4 text-[#ECC972]" />
            <span>Actionable Preparation Strategy</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {actionableAdvice.map((advice, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-[#110B08] border border-[#261810] text-xs text-[#D4C8C2] leading-relaxed space-y-1.5">
                <span className="text-[10px] font-mono font-bold text-[#ECC972]">Step {idx + 1}</span>
                <p>{advice}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-[#2E1E14]">
          <div className="text-xs text-[#BDAFA7] font-mono">
            InterviewX Assessment ID: <span className="text-ivory">rec_{feedback.overallScore}</span>
          </div>

          <button
            onClick={onReturnToDashboard}
            className="flex items-center space-x-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#F5D88E] via-[#ECC972] to-[#DEB855] text-[#1A1008] text-xs font-bold shadow-[0_4px_20px_rgba(236,201,114,0.35)] hover:brightness-105 active:scale-95 transition"
          >
            <span>Return to Studio Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
