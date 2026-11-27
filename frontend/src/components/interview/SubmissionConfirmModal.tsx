import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Send,
  ArrowLeft,
  ShieldCheck
} from 'lucide-react';
import { RunCodeResponse } from '../../types';

interface SubmissionConfirmModalProps {
  isOpen: boolean;
  problemTitle: string;
  language: string;
  runResults: RunCodeResponse | null;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const SubmissionConfirmModal: React.FC<SubmissionConfirmModalProps> = ({
  isOpen,
  problemTitle,
  language,
  runResults,
  isSubmitting,
  onCancel,
  onConfirm
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div className="w-full max-w-md p-6 sm:p-7 rounded-3xl bg-[#170F0B] border border-[#2E1E14] shadow-2xl space-y-5 text-ivory relative overflow-hidden">
        {/* Subtle Ambient Gold Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1.5 bg-gradient-to-r from-transparent via-[#ECC972] to-transparent rounded-full blur-sm" />

        {/* Modal Header */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-[#241710] border border-[#3E281C] flex items-center justify-center text-[#ECC972]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-serif font-bold text-ivory">Confirm Final Solution</h3>
            <p className="text-[11px] text-[#BDAFA7]">Pre-submission assessment review</p>
          </div>
        </div>

        {/* Question & Run Summary Card */}
        <div className="p-4 rounded-2xl bg-[#110B08] border border-[#261810] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#BDAFA7]">Target Problem:</span>
            <span className="font-semibold text-ivory truncate max-w-[200px]">{problemTitle}</span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#BDAFA7]">Language:</span>
            <span className="font-mono text-gold-champagne capitalize">{language}</span>
          </div>

          <div className="pt-2 border-t border-[#261810] flex items-center justify-between text-xs">
            <span className="text-[#BDAFA7]">Sample Tests Passed:</span>
            {runResults ? (
              <span
                className={`font-semibold inline-flex items-center gap-1 ${
                  runResults.allPassed ? 'text-emerald-400' : 'text-[#ECC972]'
                }`}
              >
                {runResults.allPassed ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                <span>
                  {runResults.passedCount} of {runResults.totalCount} passed
                </span>
              </span>
            ) : (
              <span className="text-[#8F827B] italic">No tests run yet</span>
            )}
          </div>
        </div>

        {/* Warning / Confirmation Notice */}
        <div className="p-3 rounded-xl bg-[#241710] border border-[#3E281C] text-xs text-[#FAF3EF] leading-relaxed flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#ECC972] flex-shrink-0 mt-0.5" />
          <span>
            Submitting will evaluate your solution against private evaluation test cases, notify your AI interviewer, and record this attempt on your permanent scorecard.
          </span>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end space-y-0 space-x-3 pt-3 border-t border-[#261810]">
          <button
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-[#BDAFA7] hover:text-ivory rounded-full bg-[#1A110D] hover:bg-[#241710] border border-[#2E1E14] transition disabled:opacity-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Editor</span>
          </button>

          <button
            onClick={onConfirm}
            disabled={isSubmitting}
            className="flex items-center space-x-2 px-5 py-2 text-xs font-bold text-[#1A1008] rounded-full bg-gradient-to-r from-[#F5D88E] via-[#ECC972] to-[#DEB855] hover:brightness-105 active:scale-95 transition shadow-[0_4px_20px_rgba(236,201,114,0.35)] disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-[#1A1008]/30 border-t-[#1A1008] rounded-full animate-spin" />
                <span>Evaluating...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Lock & Submit</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
