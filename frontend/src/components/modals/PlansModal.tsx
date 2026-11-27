import React from 'react';
import { X, Check, Gem, ArrowRight } from 'lucide-react';

interface PlansModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCredits: number;
}

export const PlansModal: React.FC<PlansModalProps> = ({
  isOpen,
  onClose,
  currentCredits
}) => {
  if (!isOpen) return null;

  const tiers = [
    {
      name: 'Starter Trial',
      tagline: 'Ideal for trying real AI mock interviews',
      credits: '1 Free Interview',
      price: '$0',
      period: 'lifetime free trial',
      features: [
        '1 Full 25-minute DSA or System Design interview',
        'Real-time voice with Samarth Rao',
        'Basic performance breakdown',
        'Verified skill badge'
      ],
      isPopular: false,
      cta: 'Current Plan'
    },
    {
      name: 'Pro Candidate',
      tagline: 'Comprehensive mastery for upcoming company rounds',
      credits: '10 Interview Credits',
      price: '$29',
      period: 'one-time recharge',
      features: [
        '10 Full mock interviews across all tracks',
        'All 4 AI Personas (DSA, Resume, Bar-Raiser)',
        'Detailed line-by-line code diagnosis',
        'Leaderboard rank acceleration',
        'Targeted resume project cross-examination'
      ],
      isPopular: true,
      cta: 'Upgrade to Pro'
    },
    {
      name: 'Unlimited Season Pass',
      tagline: 'For intensive recruiting seasons and FAANG prep',
      credits: 'Unlimited Practice',
      price: '$69',
      period: 'per month',
      features: [
        'Unlimited real-time AI voice interview sessions',
        'Priority low-latency SFU servers',
        'Custom company tracks & system design drills',
        'Dedicated mock debrief summaries',
        'Leaderboard Grandmaster eligibility'
      ],
      isPopular: false,
      cta: 'Unlock Unlimited Pass'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-surface-card border border-surface-borderLight rounded-3xl shadow-2xl p-6 sm:p-10 overflow-hidden text-ivory my-8">
        {/* Glow ambient background */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-crimson/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-gold/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-start justify-between relative z-10 pb-6 border-b border-surface-border">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 border border-gold/30 text-gold-champagne text-xs font-semibold mb-2">
              <Gem className="w-3.5 h-3.5 text-gold" />
              Membership & Interview Credits
            </div>
            <h2 className="text-3xl font-serif font-bold text-ivory tracking-tight">
              Flexible Plans for Top Engineers
            </h2>
            <p className="text-sm text-muted-light mt-1">
              Select the plan that matches your job hunt timeline. You currently have{' '}
              <span className="text-gold font-bold">{currentCredits} credits</span> available.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-muted hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 relative z-10">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-3xl p-6 flex flex-col justify-between border transition relative ${
                tier.isPopular
                  ? 'bg-gradient-to-b from-crimson/20 via-surface-elevated to-surface-card border-crimson/60 shadow-xl shadow-crimson/15'
                  : 'bg-surface-elevated/70 border-surface-border hover:border-surface-borderLight'
              }`}
            >
              {tier.isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-crimson text-white text-[10px] font-bold tracking-wider uppercase shadow-md">
                  Most Popular
                </div>
              )}

              <div>
                <h3 className="text-lg font-serif font-bold text-ivory mb-1">{tier.name}</h3>
                <p className="text-xs text-muted leading-relaxed mb-4">{tier.tagline}</p>
                <div className="flex items-baseline gap-1 mb-1">
                  <span className="text-3xl font-bold font-mono text-ivory">{tier.price}</span>
                  <span className="text-xs text-muted">/ {tier.period}</span>
                </div>
                <div className="inline-block px-2.5 py-1 rounded-lg bg-surface-card border border-surface-borderLight text-xs font-semibold text-gold-champagne mb-6">
                  {tier.credits}
                </div>

                <ul className="space-y-2.5 text-xs text-muted-light mb-8">
                  {tier.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-crimson-light flex-shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onClose}
                className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  tier.isPopular
                    ? 'bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 text-white shadow-lg shadow-crimson/30'
                    : 'bg-surface-card hover:bg-surface-highlight border border-surface-borderLight text-ivory'
                }`}
              >
                <span>{tier.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
