import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { CurrentQuestion, RunCodeResponse, SubmitCodeResponse } from '../../types';
import { TestRunnerConsole } from './TestRunnerConsole';
import { SubmissionConfirmModal } from './SubmissionConfirmModal';
import { sessionService } from '../../services/session.service';
import {
  RotateCcw,
  ChevronDown,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye
} from 'lucide-react';

interface MonacoCodingWorkspaceProps {
  sessionId: string;
  question: CurrentQuestion | null;
  initialLanguage?: string;
  interviewerName?: string;
  onCodeChange?: (code: string, language: string) => void;
  onCodeRun?: (runResult: RunCodeResponse) => void;
  onSubmitSuccess?: (submitResult: SubmitCodeResponse) => void;
}

const SUPPORTED_LANGUAGES = [
  { id: 'python', label: 'Python 3', monacoLang: 'python' },
  { id: 'javascript', label: 'JavaScript (Node.js)', monacoLang: 'javascript' },
  { id: 'typescript', label: 'TypeScript', monacoLang: 'typescript' },
  { id: 'cpp', label: 'C++ (GCC 13)', monacoLang: 'cpp' },
  { id: 'java', label: 'Java 17', monacoLang: 'java' }
];

export const getStarterCodeForLanguage = (lang: string, q: CurrentQuestion | null): string => {
  if (!q) return '';

  if (q.starterCodeByLanguage && q.starterCodeByLanguage[lang]) {
    return q.starterCodeByLanguage[lang];
  }

  if (lang === 'python' && q.starterCode) {
    return q.starterCode;
  }

  const method = q.methodName || q.entryPoint || 'solve';

  switch (lang) {
    case 'python':
      return `class Solution:\n    def ${method}(self, s: str) -> int:\n        pass\n`;
    case 'cpp':
      return `#include <iostream>\n#include <string>\n#include <vector>\n#include <unordered_map>\n\nusing namespace std;\n\nclass Solution {\npublic:\n    int ${method}(string s) {\n        \n    }\n};\n`;
    case 'java':
      return `import java.util.*;\n\nclass Solution {\n    public int ${method}(String s) {\n        return 0;\n    }\n}\n`;
    case 'javascript':
      return `/**\n * @param {string} s\n * @return {number}\n */\nvar ${method} = function(s) {\n    \n};\n`;
    case 'typescript':
      return `function ${method}(s: string): number {\n    \n};\n`;
    default:
      return q.starterCode || '';
  }
};

export const MonacoCodingWorkspace: React.FC<MonacoCodingWorkspaceProps> = ({
  sessionId,
  question,
  initialLanguage = 'python',
  interviewerName = 'Samarth',
  onCodeChange,
  onCodeRun,
  onSubmitSuccess
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>(initialLanguage);
  const [code, setCode] = useState<string>('');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [runResults, setRunResults] = useState<RunCodeResponse | null>(null);
  const [customInput, setCustomInput] = useState<string>('');
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [isResetConfirming, setIsResetConfirming] = useState<boolean>(false);

  const [submissionOutcomeByLang, setSubmissionOutcomeByLang] = useState<
    Record<string, SubmitCodeResponse>
  >({});
  const submissionOutcome = submissionOutcomeByLang[selectedLanguage] || null;

  const draftsMapRef = useRef<Record<string, string>>({});
  const debounceTimerRef = useRef<any>(null);
  const editorRef = useRef<any>(null);

  // Define custom dark espresso Monaco theme matching reference
  const handleEditorBeforeMount = (monaco: any) => {
    monaco.editor.defineTheme('interviewx-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', background: '0E0805', foreground: 'EDE6DF' },
        { token: 'keyword', foreground: 'ECC972', fontStyle: 'bold' },
        { token: 'type', foreground: 'FFD27A' },
        { token: 'string', foreground: '86D99A' },
        { token: 'number', foreground: 'F5D88E' },
        { token: 'comment', foreground: '8F827B', fontStyle: 'italic' },
        { token: 'delimiter', foreground: 'BDAFA7' },
        { token: 'identifier', foreground: 'EDE6DF' }
      ],
      colors: {
        'editor.background': '#0E0805',
        'editor.foreground': '#EDE6DF',
        'editorLineNumber.foreground': '#6B5446',
        'editorLineNumber.activeForeground': '#ECC972',
        'editor.lineHighlightBackground': '#170F0B',
        'editorGutter.background': '#0E0805',
        'editorCursor.foreground': '#ECC972',
        'editor.selectionBackground': '#3A2619',
        'editor.inactiveSelectionBackground': '#261810'
      }
    });
  };

  useEffect(() => {
    if (!question) return;

    let initialCode = draftsMapRef.current[selectedLanguage];
    if (initialCode === undefined || initialCode === null) {
      initialCode = getStarterCodeForLanguage(selectedLanguage, question);
      draftsMapRef.current[selectedLanguage] = initialCode;
    }

    setCode(initialCode);
    onCodeChange?.(initialCode, selectedLanguage);
  }, [question?.title]);

  const handleEditorChange = (val: string | undefined) => {
    if (val === undefined) return;
    setCode(val);
    draftsMapRef.current[selectedLanguage] = val;

    setSubmissionOutcomeByLang((prev) => {
      if (!prev[selectedLanguage]) return prev;
      const next = { ...prev };
      delete next[selectedLanguage];
      return next;
    });

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      onCodeChange?.(val, selectedLanguage);
      try {
        if (sessionId) {
          await sessionService.saveDraftCode(sessionId, val, selectedLanguage);
          setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } catch (err) {
        console.warn('Draft auto-save warning:', err);
      }
    }, 1200);
  };

  const handleLanguageChange = async (newLang: string) => {
    if (newLang === selectedLanguage) return;

    setRunResults(null);
    draftsMapRef.current[selectedLanguage] = code;

    let targetCode = draftsMapRef.current[newLang];
    if (targetCode === undefined || targetCode === null) {
      targetCode = getStarterCodeForLanguage(newLang, question);
      draftsMapRef.current[newLang] = targetCode;
    }

    setSelectedLanguage(newLang);
    setCode(targetCode);

    onCodeChange?.(targetCode, newLang);
    try {
      if (sessionId) {
        await sessionService.saveDraftCode(sessionId, targetCode, newLang);
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
    } catch (err) {
      console.warn('Language switch draft auto-save warning:', err);
    }
  };

  const handleResetCode = async () => {
    const starter = getStarterCodeForLanguage(selectedLanguage, question);
    setCode(starter);
    draftsMapRef.current[selectedLanguage] = starter;
    setIsResetConfirming(false);
    setRunResults(null);
    setSubmissionOutcomeByLang((prev) => {
      if (!prev[selectedLanguage]) return prev;
      const next = { ...prev };
      delete next[selectedLanguage];
      return next;
    });
    onCodeChange?.(starter, selectedLanguage);

    try {
      if (sessionId) {
        await sessionService.saveDraftCode(sessionId, starter, selectedLanguage);
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
    } catch (err) {
      console.warn('Reset code auto-save warning:', err);
    }
  };

  const handleRunCode = async () => {
    const activeCode = (editorRef.current?.getValue() ?? code).trim();
    if (!sessionId || !activeCode || isRunning) return;

    try {
      setIsRunning(true);
      const res = await sessionService.runCode(sessionId, activeCode, selectedLanguage, customInput);
      setRunResults(res);
      onCodeRun?.(res);
    } catch (err: any) {
      console.error('Code execution failed:', err);
      setRunResults({
        runId: 'err_' + Date.now(),
        passedCount: 0,
        totalCount: question?.publicExamples?.length || 1,
        allPassed: false,
        executionTimeMs: 0,
        compileError: err.response?.data?.message || err.message || 'Execution failed',
        cases: []
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleConfirmSubmit = async () => {
    const activeCode = (editorRef.current?.getValue() ?? code).trim();
    if (!sessionId || !activeCode || isSubmitting) return;

    try {
      setIsSubmitting(true);
      const res = await sessionService.submitCode(sessionId, activeCode, selectedLanguage);
      setSubmissionOutcomeByLang((prev) => ({
        ...prev,
        [selectedLanguage]: res
      }));
      setIsConfirmModalOpen(false);
      onSubmitSuccess?.(res);
    } catch (err: any) {
      console.error('Submission evaluation failed:', err);
      alert(err.response?.data?.message || 'Failed to evaluate submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeMonacoLang =
    SUPPORTED_LANGUAGES.find((l) => l.id === selectedLanguage)?.monacoLang || 'python';

  return (
    <div className="h-full flex flex-col justify-between overflow-hidden select-none relative">
      {/* Upper Editor Card */}
      <div className="flex-1 flex flex-col bg-[#170F0B] rounded-2xl border border-[#2E1E14] overflow-hidden shadow-card-dark relative">
        {/* Top Editor Toolbar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#140C08] border-b border-[#261810] flex-shrink-0">
          <div className="flex items-center space-x-3">
            {/* Active Tab: Solution */}
            <span className="text-xs font-semibold text-[#FAF3EF] px-3 py-1 rounded-lg bg-[#241710] border border-[#3E281C]">
              Solution
            </span>

            {/* Language Selector Dropdown */}
            <div className="relative">
              <select
                value={selectedLanguage}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="appearance-none bg-[#1C120C] hover:bg-[#281A12] border border-[#2E1E14] text-[#FAF3EF] text-xs font-mono font-medium rounded-lg px-2.5 py-1 pr-7 focus:outline-none focus:border-gold/50 cursor-pointer transition"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id} className="bg-[#170F0B] text-[#FAF3EF]">
                    {lang.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#BDAFA7] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
            </div>

            {/* Reset Code Action */}
            {isResetConfirming ? (
              <div className="flex items-center gap-1.5 animate-in fade-in">
                <span className="text-[11px] text-terracotta font-mono">Reset?</span>
                <button
                  onClick={handleResetCode}
                  className="px-2 py-0.5 text-[10px] font-bold text-white bg-terracotta rounded transition"
                >
                  Yes
                </button>
                <button
                  onClick={() => setIsResetConfirming(false)}
                  className="px-2 py-0.5 text-[10px] text-muted hover:text-ivory bg-[#241710] rounded transition"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsResetConfirming(true)}
                className="inline-flex items-center gap-1 text-xs text-[#BDAFA7] hover:text-ivory px-2 py-1 rounded-lg hover:bg-[#241710] transition"
                title="Reset code template"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Right Header Status: Samarth sees your code as you type */}
          <div className="flex items-center space-x-3 text-xs text-[#BDAFA7]">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs">
              <Eye className="w-3.5 h-3.5 text-[#ECC972]" />
              <span className="hidden sm:inline">{interviewerName} sees your code as you type</span>
            </div>
            <div className="flex items-center space-x-1.5 text-[10px] font-mono text-[#8F827B]">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="hidden md:inline">{lastSavedTime ? `Saved ${lastSavedTime}` : 'Draft saved'}</span>
            </div>
          </div>
        </div>

        {/* Submission Result Notification Banner */}
        {submissionOutcome && (
          <div
            className={`p-3 border-b text-xs flex items-center justify-between px-4 flex-shrink-0 animate-in fade-in ${
              submissionOutcome.status === 'ACCEPTED'
                ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
                : submissionOutcome.status === 'COMPILE_ERROR'
                ? 'bg-amber-950/80 border-amber-500/40 text-amber-300'
                : 'bg-rose-950/80 border-rose-500/40 text-rose-300'
            }`}
          >
            <div className="flex items-center space-x-2">
              {submissionOutcome.status === 'ACCEPTED' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : submissionOutcome.status === 'COMPILE_ERROR' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span className="font-semibold">
                {submissionOutcome.message ||
                  (submissionOutcome.status === 'ACCEPTED'
                    ? 'Solution Accepted! All evaluation test cases passed.'
                    : submissionOutcome.status === 'COMPILE_ERROR'
                    ? 'Compilation Error encountered.'
                    : `Wrong Answer: Passed ${submissionOutcome.passedCount} of ${submissionOutcome.totalCount} evaluation test cases.`)}
              </span>
              <span className="text-muted-light font-mono">• Score: {submissionOutcome.score}%</span>
            </div>

            <button
              onClick={() => {
                setSubmissionOutcomeByLang((prev) => {
                  const next = { ...prev };
                  delete next[selectedLanguage];
                  return next;
                });
              }}
              className="text-[10px] text-muted hover:text-ivory px-2 py-0.5 rounded bg-[#1C120C] border border-[#2E1E14] transition ml-3 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Monaco Code Editor Pane */}
        <div className="flex-1 relative overflow-hidden bg-[#0E0805]">
          <Editor
            height="100%"
            language={activeMonacoLang}
            value={code}
            theme="interviewx-dark"
            beforeMount={handleEditorBeforeMount}
            onMount={(editor) => {
              editorRef.current = editor;
            }}
            onChange={handleEditorChange}
            options={{
              fontSize: 13,
              lineNumbers: 'on',
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
              fontFamily: 'JetBrains Mono, Menlo, Monaco, Consolas, monospace',
              fontLigatures: true,
              tabSize: activeMonacoLang === 'javascript' || activeMonacoLang === 'typescript' ? 2 : 4,
              roundedSelection: true,
              padding: { top: 14, bottom: 14 },
              cursorBlinking: 'smooth',
              suggestOnTriggerCharacters: true
            }}
          />
        </div>
      </div>

      {/* Docked Bottom Test Cases Section */}
      <TestRunnerConsole
        question={question}
        isRunning={isRunning}
        isSubmitting={isSubmitting}
        runResults={runResults}
        customInput={customInput}
        onCustomInputChange={setCustomInput}
        onRunCode={handleRunCode}
        onSubmitSolution={() => setIsConfirmModalOpen(true)}
      />

      {/* Pre-Submission Modal */}
      <SubmissionConfirmModal
        isOpen={isConfirmModalOpen}
        problemTitle={question?.title || 'Current Problem'}
        language={selectedLanguage}
        runResults={runResults}
        isSubmitting={isSubmitting}
        onCancel={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmSubmit}
      />
    </div>
  );
};
