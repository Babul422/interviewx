import React, { useState } from 'react';
import { CurrentQuestion, RunCodeResponse } from '../../types';
import {
  Play,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Loader2
} from 'lucide-react';

interface TestRunnerConsoleProps {
  question: CurrentQuestion | null;
  isRunning: boolean;
  isSubmitting: boolean;
  runResults: RunCodeResponse | null;
  customInput: string;
  onCustomInputChange: (val: string) => void;
  onRunCode: () => void;
  onSubmitSolution: () => void;
}

export const TestRunnerConsole: React.FC<TestRunnerConsoleProps> = ({
  question,
  isRunning,
  isSubmitting,
  runResults,
  customInput,
  onCustomInputChange,
  onRunCode,
  onSubmitSolution
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<number | 'custom'>(0);

  const publicExamples = question?.publicExamples || [];

  return (
    <div className="flex flex-col bg-[#170F0B] rounded-2xl border border-[#2E1E14] overflow-hidden shadow-card-dark select-none mt-3">
      {/* Action Buttons Bar: Run Test Cases & Submit Solution */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#1A110D] border-b border-[#2E1E14]">
        <div className="flex items-center gap-3">
          {/* Run Test Cases Button */}
          <button
            onClick={onRunCode}
            disabled={isRunning || isSubmitting}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-[#FAF3EF] bg-[#241710] hover:bg-[#301E15] border border-[#3E281C] transition disabled:opacity-50 shadow-sm"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gold" />
                <span>Running tests...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-[#ECC972] fill-[#ECC972]" />
                <span>Run test cases</span>
              </>
            )}
          </button>

          {/* Submit Solution Button (Champagne Gold) */}
          <button
            onClick={onSubmitSolution}
            disabled={isRunning || isSubmitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold text-[#1A1008] bg-gradient-to-r from-[#F5D88E] via-[#ECC972] to-[#DEB855] hover:brightness-105 active:scale-95 transition disabled:opacity-50 shadow-[0_4px_20px_rgba(236,201,114,0.35)]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1A1008]" />
                <span>Evaluating...</span>
              </>
            ) : (
              <span>Submit solution</span>
            )}
          </button>
        </div>

        {/* Toggle Minimize/Maximize */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="p-1 rounded-md text-[#BDAFA7] hover:text-ivory hover:bg-[#241710] transition"
          title={isExpanded ? 'Collapse Test cases' : 'Expand Test cases'}
        >
          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {/* Test Cases Panel Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#140C08] border-b border-[#261810]">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-[#FAF3EF]">Test cases</span>

          {/* Outcome Status Badge */}
          {runResults && (
            <div className="flex items-center gap-2">
              {runResults.compileError ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF8A80] px-2 py-0.5 rounded-full bg-[#FF8A80]/15 border border-[#FF8A80]/30">
                  <AlertCircle className="w-3 h-3" />
                  <span>Compilation Error</span>
                </span>
              ) : runResults.allPassed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>All {runResults.totalCount} Passed</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#ECC972] px-2 py-0.5 rounded-full bg-gold/15 border border-gold/30">
                  <XCircle className="w-3 h-3" />
                  <span>
                    {runResults.passedCount}/{runResults.totalCount} Passed
                  </span>
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#BDAFA7]">
                <Clock className="w-3 h-3" />
                <span>{runResults.executionTimeMs} ms</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Test Cases Body */}
      {isExpanded && (
        <div className="flex flex-col min-h-[110px] max-h-56 overflow-y-auto custom-scrollbar p-3">
          {!runResults ? (
            /* Idle Placeholder when no tests run yet */
            <div className="flex-1 flex items-center justify-center py-6 text-xs font-mono text-[#8B786D] gap-2">
              <Play className="w-3.5 h-3.5 text-[#8B786D]" />
              <span>Run the tests to see results here.</span>
            </div>
          ) : runResults.compileError ? (
            /* Compilation Error View */
            <div className="p-3 rounded-xl bg-[#2A0F0F] border border-[#FF8A80]/30 text-[#FF8A80] text-xs font-mono whitespace-pre-wrap leading-relaxed">
              <div className="font-bold flex items-center gap-1.5 pb-1">
                <AlertCircle className="w-4 h-4" />
                <span>Compilation / Execution Error</span>
              </div>
              <div>{runResults.compileError}</div>
            </div>
          ) : (
            /* Case Tabs and Results */
            <div className="flex flex-col space-y-3">
              {/* Tabs */}
              <div className="flex items-center gap-2 border-b border-[#261810] pb-2">
                {publicExamples.map((_, idx) => {
                  const caseResult = runResults.cases?.find((c) => c.id === idx + 1);
                  const isSelected = activeTab === idx;

                  return (
                    <button
                      key={idx}
                      onClick={() => setActiveTab(idx)}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono transition ${
                        isSelected
                          ? 'bg-[#241710] text-[#FAF3EF] font-semibold border border-[#3E281C]'
                          : 'text-[#BDAFA7] hover:text-[#FAF3EF] hover:bg-[#20120B]'
                      }`}
                    >
                      {caseResult && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                            caseResult.passed ? 'bg-emerald-400' : 'bg-terracotta'
                          }`}
                        />
                      )}
                      <span>Case {idx + 1}</span>
                    </button>
                  );
                })}

                <button
                  onClick={() => setActiveTab('custom')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono transition ${
                    activeTab === 'custom'
                      ? 'bg-[#241710] text-[#FAF3EF] font-semibold border border-[#3E281C]'
                      : 'text-[#BDAFA7] hover:text-[#FAF3EF] hover:bg-[#20120B]'
                  }`}
                >
                  <span>+ Custom Input</span>
                </button>
              </div>

              {/* Tab Content */}
              {activeTab === 'custom' ? (
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase text-[#BDAFA7]">
                    Custom Test Input (stdin):
                  </div>
                  <textarea
                    value={customInput}
                    onChange={(e) => onCustomInputChange(e.target.value)}
                    placeholder="Enter custom input..."
                    className="w-full h-20 p-2.5 rounded-xl bg-[#110B08] border border-[#2E1E14] text-xs font-mono text-[#FAF3EF] placeholder-[#7A6A61] focus:outline-none focus:border-gold/50"
                  />
                </div>
              ) : (
                (() => {
                  const currentIdx = typeof activeTab === 'number' ? activeTab : 0;
                  const example = publicExamples[currentIdx];
                  const caseResult = runResults.cases?.find((c) => c.id === currentIdx + 1);

                  return (
                    <div className="space-y-2 text-xs font-mono">
                      <div>
                        <span className="text-[#BDAFA7]">Input: </span>
                        <span className="text-[#FAF3EF]">{example?.input || ''}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[#BDAFA7]">Expected: </span>
                          <span className="text-emerald-300">{example?.output || ''}</span>
                        </div>
                        {caseResult && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              caseResult.passed
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-terracotta/20 text-terracotta'
                            }`}
                          >
                            {caseResult.passed ? 'PASSED' : 'WRONG ANSWER'}
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-[#BDAFA7]">Actual: </span>
                        <span className={caseResult?.passed ? 'text-emerald-300' : 'text-[#FF8A80]'}>
                          {caseResult ? caseResult.actual : 'Run code to see output'}
                        </span>
                      </div>

                      {caseResult?.error && (
                        <div className="p-2 rounded-lg bg-[#2A0F0F] border border-[#FF8A80]/30 text-[#FF8A80] text-[11px] whitespace-pre-wrap">
                          {caseResult.error}
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
