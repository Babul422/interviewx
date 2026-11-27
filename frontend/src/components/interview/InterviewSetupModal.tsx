import React, { useState } from 'react';
import {
  RoundType,
  DifficultyLevel,
  ProgrammingLanguage,
  InterviewMode,
  ExperienceLevel
} from '../../types';
import {
  X,
  Sparkles,
  Building2,
  Code2,
  Layers,
  Gauge,
  UserCheck,
  FileText,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Briefcase,
  GraduationCap,
  Clock,
  Shuffle
} from 'lucide-react';

export interface InterviewSetupConfig {
  interviewMode: InterviewMode;
  companyId: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  roundType: RoundType;
  difficulty: DifficultyLevel;
  language: ProgrammingLanguage;
  durationMinutes: number;
  personaId: string;
  transcriptConsent: boolean;
}

interface InterviewSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (config: InterviewSetupConfig) => void;
  hasResume: boolean;
  hasCredits: boolean;
  userRank: string;
}

export const InterviewSetupModal: React.FC<InterviewSetupModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  hasResume,
  hasCredits,
  userRank
}) => {
  const [interviewMode, setInterviewMode] = useState<InterviewMode>('company');
  const [companyId, setCompanyId] = useState('google');
  const [targetRole, setTargetRole] = useState('backend');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('mid');
  const [roundType, setRoundType] = useState<RoundType>('dsa');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [language, setLanguage] = useState<ProgrammingLanguage>('python');
  const [durationMinutes, setDurationMinutes] = useState<number>(25);
  const [transcriptConsent, setTranscriptConsent] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const companies = [
    { id: 'google', name: 'Google', track: 'Core Systems & Algorithms' },
    { id: 'meta', name: 'Meta', track: 'Scale, Product & High Concurrency' },
    { id: 'amazon', name: 'Amazon', track: 'Leadership Principles & Low-Level Design' },
    { id: 'microsoft', name: 'Microsoft', track: 'Cloud Enterprise & Engineering Excellence' },
    { id: 'uber', name: 'Uber', track: 'Realtime Distributed Dispatch' }
  ];

  const roles = [
    { id: 'backend', label: 'Backend SWE' },
    { id: 'frontend', label: 'Frontend SWE' },
    { id: 'fullstack', label: 'Full Stack SWE' },
    { id: 'sre', label: 'SRE & Systems' },
    { id: 'general', label: 'General SWE' }
  ];

  const experienceLevels: Array<{ id: ExperienceLevel; label: string; desc: string }> = [
    { id: 'entry', label: 'Entry Level', desc: '0-2 yrs' },
    { id: 'mid', label: 'Mid Level', desc: '3-5 yrs' },
    { id: 'senior', label: 'Senior', desc: '5-8 yrs' },
    { id: 'staff', label: 'Staff / Lead', desc: '8+ yrs' }
  ];

  const rounds: Array<{ id: RoundType; name: string; desc: string; requiresResume?: boolean }> = [
    { id: 'dsa', name: 'DSA & Algorithms', desc: 'Realtime problem solving, algorithmic complexity, optimal code.' },
    { id: 'system_design', name: 'System Design', desc: 'Distributed architecture, scalability, trade-offs, and microservices.' },
    { id: 'resume', name: 'Resume Deep-Dive', desc: 'Architectural drilldown into your past projects and verified skills.', requiresResume: true },
    { id: 'behavioral', name: 'Behavioral & Leadership', desc: 'STAR methodology, high-stakes conflicts, and ownership.' }
  ];

  const difficulties: Array<{ id: DifficultyLevel; name: string; tag: string }> = [
    { id: 'easy', name: 'Standard', tag: 'Core foundation, fundamental structures' },
    { id: 'medium', name: 'Senior Staff', tag: 'Balanced optimization, trade-offs' },
    { id: 'hard', name: 'Bar-Raiser', tag: 'Strict algorithmic bounds, edge cases' }
  ];

  const languages: Array<{ id: ProgrammingLanguage; label: string }> = [
    { id: 'python', label: 'Python 3' },
    { id: 'typescript', label: 'TypeScript' },
    { id: 'javascript', label: 'JavaScript' },
    { id: 'cpp', label: 'C++ 20' },
    { id: 'java', label: 'Java 17' }
  ];

  const durationOptions = [
    { minutes: 20, label: '20 mins', tag: 'Express' },
    { minutes: 25, label: '25 mins', tag: 'Standard' },
    { minutes: 45, label: '45 mins', tag: 'Deep Dive' },
    { minutes: 60, label: '60 mins', tag: 'Comprehensive' }
  ];

  const getPersonaForConfig = () => {
    if (difficulty === 'hard') {
      return { id: 'vivan', name: 'Vivan Singhania', role: 'Bar-Raiser & Concurrency Lead' };
    }
    if (roundType === 'resume' || roundType === 'system_design') {
      return { id: 'tanya', name: 'Tanya Sen', role: 'Distributed Systems Architect' };
    }
    if (roundType === 'behavioral') {
      return { id: 'samarth', name: 'Samarth Rao', role: 'Engineering Director & Leadership' };
    }
    return { id: 'samarth', name: 'Samarth Rao', role: 'Engineering Director & Systems' };
  };

  const persona = getPersonaForConfig();

  const handleProceed = () => {
    setError(null);
    if (roundType === 'resume' && !hasResume) {
      setError('A parsed resume is required for the Resume Deep-Dive round. Please upload your resume in Profile first.');
      return;
    }
    if (!hasCredits) {
      setError('You have 0 interview credits remaining. Please recharge your credits.');
      return;
    }

    onConfirm({
      interviewMode,
      companyId: interviewMode === 'company' ? companyId : 'general',
      targetRole,
      experienceLevel,
      roundType,
      difficulty,
      language,
      durationMinutes,
      personaId: persona.id,
      transcriptConsent
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-surface-card border border-surface-borderLight rounded-3xl shadow-2xl p-6 sm:p-8 overflow-hidden text-ivory my-8 max-h-[90vh] overflow-y-auto">
        {/* Glow ambient background */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-crimson/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-gold/5 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        {/* Modal Header */}
        <div className="flex items-start justify-between relative z-10 pb-5 border-b border-surface-border">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-crimson/15 border border-crimson/30 text-crimson-light text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              AI Interviewer Assessment Studio
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ivory tracking-tight">
              Interview Setup
            </h2>
            <p className="text-xs sm:text-sm text-muted-light mt-1">
              Configure track parameters. Questions are selected server-side by InterviewX for an authentic interviewer-led experience.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-muted hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3.5 rounded-2xl bg-crimson/15 border border-crimson/40 text-crimson-light text-xs flex items-center gap-2 relative z-10">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="space-y-6 mt-6 relative z-10">
          {/* Mode Selector: Company vs Mixed */}
          <div>
            <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Shuffle className="w-3.5 h-3.5 text-gold" />
              Interview Mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setInterviewMode('company')}
                className={`p-3.5 rounded-2xl text-left border transition relative ${
                  interviewMode === 'company'
                    ? 'bg-crimson/15 border-crimson/60 shadow-lg shadow-crimson/10 text-ivory'
                    : 'bg-surface-elevated/80 border-surface-border text-muted-light hover:border-surface-borderLight'
                }`}
              >
                <div className="text-sm font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-gold" />
                    Company-Wise Track
                  </span>
                  {interviewMode === 'company' && <CheckCircle2 className="w-4 h-4 text-crimson-light" />}
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Targeted question bank tailored to specific company hiring bars and core tracks.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setInterviewMode('mixed')}
                className={`p-3.5 rounded-2xl text-left border transition relative ${
                  interviewMode === 'mixed'
                    ? 'bg-crimson/15 border-crimson/60 shadow-lg shadow-crimson/10 text-ivory'
                    : 'bg-surface-elevated/80 border-surface-border text-muted-light hover:border-surface-borderLight'
                }`}
              >
                <div className="text-sm font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Shuffle className="w-4 h-4 text-emerald-400" />
                    Mixed Industry Practice
                  </span>
                  {interviewMode === 'mixed' && <CheckCircle2 className="w-4 h-4 text-crimson-light" />}
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Constrained random selection across top technology companies and algorithmic archetypes.
                </p>
              </button>
            </div>
          </div>

          {/* Target Company Track (if mode === 'company') */}
          {interviewMode === 'company' && (
            <div>
              <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-gold" />
                Target Company
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {companies.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCompanyId(c.id)}
                    className={`p-3 rounded-2xl text-left border transition relative ${
                      companyId === c.id
                        ? 'bg-crimson/15 border-crimson/60 shadow-lg shadow-crimson/10 text-ivory'
                        : 'bg-surface-elevated/80 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    <div className="text-sm font-bold flex items-center justify-between">
                      <span>{c.name}</span>
                      {companyId === c.id && <CheckCircle2 className="w-3.5 h-3.5 text-crimson-light" />}
                    </div>
                    <span className="text-[10px] text-muted block truncate mt-0.5">{c.track}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Target Role & Experience Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Target Role */}
            <div>
              <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-gold" />
                Target Role
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {roles.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setTargetRole(r.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border text-center transition ${
                      targetRole === r.id
                        ? 'bg-crimson/20 border-crimson/60 text-ivory font-bold'
                        : 'bg-surface-elevated/70 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Experience Level */}
            <div>
              <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-gold" />
                Experience Level
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {experienceLevels.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => setExperienceLevel(exp.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition flex items-center justify-between ${
                      experienceLevel === exp.id
                        ? 'bg-gold/15 border-gold/50 text-gold-champagne'
                        : 'bg-surface-elevated/70 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    <div>
                      <span>{exp.label}</span>
                      <span className="text-[10px] text-muted block font-normal">{exp.desc}</span>
                    </div>
                    {experienceLevel === exp.id && <CheckCircle2 className="w-3.5 h-3.5 text-gold" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interview Round Type */}
          <div>
            <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-gold" />
              Interview Round
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {rounds.map((r) => {
                const disabled = r.requiresResume && !hasResume;
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setRoundType(r.id)}
                    className={`p-3.5 rounded-2xl text-left border transition relative ${
                      disabled
                        ? 'opacity-50 cursor-not-allowed bg-surface-elevated/40 border-surface-border'
                        : roundType === r.id
                        ? 'bg-crimson/15 border-crimson/60 text-ivory shadow-lg shadow-crimson/10'
                        : 'bg-surface-elevated/80 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{r.name}</span>
                      {roundType === r.id && <CheckCircle2 className="w-3.5 h-3.5 text-crimson-light" />}
                    </div>
                    <p className="text-[11px] text-muted mt-1 leading-snug">{r.desc}</p>
                    {r.requiresResume && (
                      <span className={`text-[10px] inline-flex items-center gap-1 mt-2 font-mono ${
                        hasResume ? 'text-emerald-400' : 'text-amber-400'
                      }`}>
                        <FileText className="w-3 h-3" />
                        {hasResume ? 'Resume Linked' : 'Resume Required'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty, Language & Duration Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Difficulty */}
            <div>
              <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-gold" />
                Assessment Level
              </label>
              <div className="flex flex-col gap-1.5">
                {difficulties.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={`px-3 py-2 rounded-xl text-left text-xs font-semibold border flex items-center justify-between transition ${
                      difficulty === d.id
                        ? 'bg-gold/15 border-gold/50 text-gold-champagne'
                        : 'bg-surface-elevated/70 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    <div>
                      <span>{d.name}</span>
                      <span className="text-[10px] text-muted block font-normal">{d.tag}</span>
                    </div>
                    {difficulty === d.id && <CheckCircle2 className="w-3.5 h-3.5 text-gold" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Programming Language */}
            <div>
              <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-gold" />
                Primary Code Language
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {languages.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLanguage(l.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition flex items-center justify-between ${
                      language === l.id
                        ? 'bg-crimson/20 border-crimson/60 text-ivory font-bold'
                        : 'bg-surface-elevated/70 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    <span>{l.label}</span>
                    {language === l.id && <CheckCircle2 className="w-3 h-3 text-crimson-light" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Interview Duration */}
            <div>
              <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gold" />
                Target Duration
              </label>
              <div className="flex flex-col gap-1.5">
                {durationOptions.map((dur) => (
                  <button
                    key={dur.minutes}
                    type="button"
                    onClick={() => setDurationMinutes(dur.minutes)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center justify-between transition ${
                      durationMinutes === dur.minutes
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-surface-elevated/70 border-surface-border text-muted-light hover:border-surface-borderLight'
                    }`}
                  >
                    <div>
                      <span>{dur.label}</span>
                      <span className="text-[10px] text-muted block font-normal">{dur.tag}</span>
                    </div>
                    {durationMinutes === dur.minutes && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Assigned AI Interviewer Preview */}
          <div className="p-3.5 rounded-2xl bg-surface-elevated/90 border border-surface-borderLight flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-crimson to-purple-800 flex items-center justify-center flex-shrink-0 text-white font-bold text-sm shadow-md">
              {persona.name.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-ivory flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-gold" />
                {persona.name}
              </div>
              <div className="text-[11px] text-muted truncate">{persona.role} • AI Lead Interviewer</div>
            </div>
            <div className="text-[11px] text-gold-champagne font-mono bg-gold/10 px-2.5 py-1 rounded-lg border border-gold/20">
              Interviewer-Led
            </div>
          </div>

          {/* Transcript Consent */}
          <div className="p-3.5 rounded-2xl bg-surface-elevated/40 border border-surface-border flex items-start gap-3">
            <input
              type="checkbox"
              id="transcriptConsent"
              checked={transcriptConsent}
              onChange={(e) => setTranscriptConsent(e.target.checked)}
              className="mt-0.5 rounded border-surface-borderLight text-crimson focus:ring-crimson"
            />
            <label htmlFor="transcriptConsent" className="text-xs text-muted-light leading-relaxed cursor-pointer select-none">
              <span className="font-semibold text-ivory">Transcript & Diagnostic Feedback Consent:</span>{' '}
              I authorize recording the conversation turns to generate algorithmic diagnostic reports and scoring.
            </label>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="mt-8 pt-5 border-t border-surface-border flex items-center justify-between relative z-10">
          <div className="text-xs text-muted">
            Candidate Tier: <span className="text-gold font-semibold">{userRank}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-muted-light hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleProceed}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 shadow-lg shadow-crimson/25 flex items-center gap-2 transition"
            >
              <span>Continue to Mic Check</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
