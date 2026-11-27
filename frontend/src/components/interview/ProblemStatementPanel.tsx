import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CurrentQuestion, QuestionProgress } from '../../types';
import {
  Tag,
  Copy,
  Check,
  FileQuestion
} from 'lucide-react';

interface ProblemStatementPanelProps {
  question: CurrentQuestion | null;
  progress?: QuestionProgress;
  companyId?: string;
  roundType?: string;
  currentLanguage?: string;
}

export const ProblemStatementPanel: React.FC<ProblemStatementPanelProps> = ({
  question,
  progress,
  companyId: _companyId = 'Google',
  roundType: _roundType = 'dsa',
  currentLanguage = 'python'
}) => {
  const [copiedExampleIndex, setCopiedExampleIndex] = useState<number | null>(null);

  const handleCopyInput = (input: string, index: number) => {
    navigator.clipboard.writeText(input);
    setCopiedExampleIndex(index);
    setTimeout(() => setCopiedExampleIndex(null), 2000);
  };

  const getDifficultyBadge = (difficulty: string) => {
    const diff = difficulty?.toLowerCase() || '';
    if (diff === 'easy' || diff === 'warm-up') {
      return {
        label: 'Warm-up (Easy)',
        className: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
      };
    }
    if (diff === 'hard' || diff === 'bar-raiser') {
      return {
        label: 'Bar-raiser (Hard)',
        className: 'bg-terracotta/15 text-terracotta border-terracotta/30'
      };
    }
    return {
      label: 'Real round (Medium)',
      className: 'bg-gold/10 text-gold-champagne border-gold/30'
    };
  };

  const getLanguageRuntimeNote = (lang: string) => {
    const l = lang.toLowerCase();
    if (l === 'java') {
      return 'Java 17. java.util.* is imported. Helper methods and classes can go inside Solution.';
    }
    if (l === 'cpp' || l === 'c++') {
      return 'C++ (GCC 13). <vector>, <string>, <unordered_map> and standard library imported.';
    }
    if (l === 'javascript' || l === 'typescript') {
      return 'Node.js LTS runtime. Common utility functions are available.';
    }
    return 'Python 3. Standard collections, math, and typing modules are imported.';
  };

  if (!question) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-[#170F0B] rounded-2xl border border-[#2E1E14] select-none">
        <div className="w-12 h-12 rounded-2xl bg-[#22160F] border border-[#3E291B] flex items-center justify-center text-muted mb-3 animate-pulse">
          <FileQuestion className="w-6 h-6 text-gold-champagne" />
        </div>
        <h3 className="text-base font-serif font-bold text-ivory">Awaiting Problem Assignment</h3>
        <p className="text-xs text-muted max-w-xs mt-1 leading-relaxed">
          Your AI interviewer is currently conducting the introduction. The live coding problem statement will appear here automatically.
        </p>
      </div>
    );
  }

  const diffBadge = getDifficultyBadge(question.difficulty);

  return (
    <div className="h-full flex flex-col bg-[#170F0B] rounded-2xl border border-[#2E1E14] overflow-hidden shadow-card-dark select-none">
      {/* Scrollable Problem Body */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-ivory text-xs sm:text-sm custom-scrollbar">
        {/* Top Header Row: Category Badge + Difficulty */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[#BDAFA7]">
              Problem
            </span>
            {progress && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#22160F] border border-[#3E291B] text-gold-champagne">
                {progress.current} of {progress.total}
              </span>
            )}
          </div>
          <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${diffBadge.className}`}>
            {diffBadge.label}
          </span>
        </div>

        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-serif font-bold text-ivory tracking-tight leading-snug">
          {question.title}
        </h2>

        {/* Topic Badges */}
        {question.topics && question.topics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 -mt-2">
            {question.topics.map((topic) => (
              <span
                key={topic}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#BDAFA7] px-2 py-0.5 rounded bg-[#22160F] border border-[#3E291B]"
              >
                <Tag className="w-2.5 h-2.5 text-gold/70" />
                <span>{topic}</span>
              </span>
            ))}
          </div>
        )}

        {/* Problem Description with Markdown */}
        <div className="text-sm leading-relaxed text-[#FAF3EF] space-y-3 pt-1">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ ...props }) => <p className="leading-relaxed text-[#EDE6DF] text-xs sm:text-sm" {...props} />,
              strong: ({ ...props }) => <strong className="font-semibold text-ivory" {...props} />,
              code: ({ className, children, ...props }) => {
                const isInline = !className?.includes('language-');
                return isInline ? (
                  <code className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-[#22160F] text-gold-champagne border border-[#3E291B]" {...props}>
                    {children}
                  </code>
                ) : (
                  <pre className="p-3 rounded-xl bg-[#110B08] border border-[#2E1E14] font-mono text-xs text-emerald-300 overflow-x-auto my-2">
                    <code className={className} {...props}>
                      {children}
                    </code>
                  </pre>
                );
              },
              ul: ({ ...props }) => <ul className="list-disc pl-5 space-y-1 text-[#D4C8C2] text-xs" {...props} />,
              ol: ({ ...props }) => <ol className="list-decimal pl-5 space-y-1 text-[#D4C8C2] text-xs" {...props} />,
              li: ({ ...props }) => <li className="leading-relaxed" {...props} />
            }}
          >
            {question.description}
          </ReactMarkdown>
        </div>

        {/* Examples Section */}
        {question.publicExamples && question.publicExamples.length > 0 && (
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-semibold text-ivory">Examples</h3>

            <div className="space-y-3">
              {question.publicExamples.map((ex, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#110B08] border border-[#2A1A11] p-3.5 space-y-1.5 text-xs font-mono text-[#FAF3EF] transition hover:border-[#3E291B]"
                >
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[11px] text-[#BDAFA7] font-sans font-medium">
                      Example {idx + 1}
                    </span>
                    <button
                      onClick={() => handleCopyInput(ex.input, idx)}
                      className="inline-flex items-center gap-1 text-[10px] text-[#BDAFA7] hover:text-ivory px-1.5 py-0.5 rounded bg-[#1C120C] border border-[#332014] transition"
                      title="Copy input"
                    >
                      {copiedExampleIndex === idx ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400 font-sans">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span className="font-sans">Copy Input</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <span className="text-[#BDAFA7]">Input: </span>
                    <span className="text-[#FAF3EF]">{ex.input}</span>
                  </div>

                  <div>
                    <span className="text-[#BDAFA7]">Output: </span>
                    <span className="text-emerald-300">{ex.output}</span>
                  </div>

                  {ex.explanation && (
                    <div className="text-[#BDAFA7] text-[11px] pt-1 leading-relaxed">
                      {ex.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Constraints Section */}
        {question.constraints && question.constraints.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold text-ivory">Constraints</h3>
            <ul className="space-y-1 pl-1">
              {question.constraints.map((c, idx) => (
                <li key={idx} className="text-xs font-mono text-[#EDE6DF] flex items-start gap-2">
                  <span className="text-gold">•</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Bottom Interviewer Guidance Note */}
        <div className="rounded-xl bg-[#110B08] border border-[#2A1A11] p-3.5 text-xs text-[#BDAFA7] leading-relaxed">
          2 sample tests are shown; 8 hidden tests also run. Talk through your approach with your interviewer before you code.
        </div>

        {/* Runtime Environment Note */}
        <div className="rounded-xl bg-[#110B08] border border-[#2A1A11] p-3.5 text-xs text-[#A8988F] leading-relaxed">
          {getLanguageRuntimeNote(currentLanguage)}
        </div>
      </div>
    </div>
  );
};
