import React from 'react';
import { X, HelpCircle } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const faqs = [
    {
      q: 'How does real-time voice interview with Samarth Rao work?',
      a: 'We use ultra-low latency WebRTC via LiveKit SFU. When you speak, Silero VAD detects speech, Deepgram Nova-2 transcribes it, OpenAI GPT-4o reasons on the interview state, and Cartesia Sonic speaks responses naturally in real time.'
    },
    {
      q: 'Why does the interviewer pause or wait when I join?',
      a: 'The interviewer waits for your WebRTC connection and audio track to subscribe, ensuring you never miss the introductory greeting. If audio is muted by Chrome autoplay policy, an unmute button appears.'
    },
    {
      q: 'Can I interrupt the interviewer while they are talking?',
      a: 'Yes! Natural barge-in is fully enabled. Simply speak into your microphone and the AI interviewer will pause and attend to your answer immediately.'
    },
    {
      q: 'How are interview points and leaderboard rankings calculated?',
      a: 'Points are awarded based on algorithmic correctness, communication clarity, time complexity optimization, and difficulty level.'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-surface-card border border-surface-borderLight rounded-3xl shadow-2xl p-6 sm:p-8 overflow-hidden text-ivory my-8">
        <div className="flex items-start justify-between relative z-10 pb-5 border-b border-surface-border">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 border border-gold/30 text-gold-champagne text-xs font-semibold mb-2">
              <HelpCircle className="w-3.5 h-3.5 text-gold" />
              Candidate Assistance
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ivory tracking-tight">
              Help & System Diagnostics
            </h2>
            <p className="text-xs sm:text-sm text-muted-light mt-1">
              Guidelines for audio setup, interview rounds, and real-time interaction.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-muted hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 mt-6 relative z-10">
          {faqs.map((f, i) => (
            <div key={i} className="p-4 rounded-2xl bg-surface-elevated/80 border border-surface-border">
              <h4 className="text-sm font-semibold text-ivory mb-1">{f.q}</h4>
              <p className="text-xs text-muted-light leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-surface-border flex items-center justify-between relative z-10">
          <span className="text-xs text-muted">Platform version: 2.2-voice</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-crimson hover:bg-crimson-glow transition"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
