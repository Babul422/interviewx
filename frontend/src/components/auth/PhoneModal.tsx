import React, { useState, useEffect } from 'react';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/authStore';
import { Phone, AlertCircle, CheckCircle2, X } from 'lucide-react';

interface PhoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialPhone?: string;
}

export const PhoneModal: React.FC<PhoneModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialPhone = ''
}) => {
  const { user, checkAuth } = useAuthStore();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState(initialPhone || user?.phone || '');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (initialPhone || user?.phone) {
      setPhone(initialPhone || user?.phone || '');
    }
  }, [initialPhone, user?.phone]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!phone || !phone.startsWith('+') || phone.length < 10) {
      setError('Please provide a valid E.164 phone number including country code (e.g. +14155552671).');
      return;
    }

    try {
      setLoading(true);
      const res = await authService.startPhoneVerification(phone);
      setSuccessMsg('Verification passcode dispatched.');
      setStep('otp');
      setCooldown(res.cooldownSeconds || 60);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to dispatch verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!code || code.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    try {
      setLoading(true);
      await authService.verifyPhoneOtp(phone, code);
      await checkAuth().catch(() => {});
      setSuccessMsg('Phone verified successfully!');
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 1000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-surface-card border border-surface-borderLight shadow-2xl text-ivory">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-surface-border bg-surface-card/90">
          <div className="flex items-center space-x-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-crimson/15 text-crimson-light border border-crimson/30 shadow-md">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ivory">Phone Verification</h3>
              <p className="text-xs text-muted-light">Unlock your complimentary mock interview session</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted hover:text-ivory transition-colors p-1.5 rounded-xl hover:bg-surface-elevated"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 bg-crimson/15 border border-crimson/30 rounded-2xl text-crimson-light text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2.5 p-3.5 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2">
                  Mobile Number (E.164 format)
                </label>
                <input
                  type="tel"
                  placeholder="+15551234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-surface-elevated border border-surface-border text-ivory placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner font-mono"
                  required
                />
                <p className="text-[10px] text-muted mt-1.5">
                  Development mode generates instant mock codes in sandbox.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-muted-light hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 disabled:opacity-50 shadow-glow-crimson transition"
                >
                  {loading ? 'Sending Code...' : 'Send Verification Code'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2">
                  Enter 6-Digit Passcode sent to {phone}
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-lg text-center tracking-widest font-mono rounded-xl bg-surface-elevated border border-surface-border text-gold placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner"
                  required
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between text-xs text-muted pt-1">
                <button
                  type="button"
                  onClick={() => setStep('phone')}
                  className="hover:text-ivory transition"
                >
                  Change Number
                </button>
                {cooldown > 0 ? (
                  <span className="font-mono text-muted">Resend in {cooldown}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="text-crimson-light hover:underline font-semibold"
                  >
                    Resend Code
                  </button>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-surface-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-muted-light hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 disabled:opacity-50 shadow-glow-crimson transition"
                >
                  {loading ? 'Verifying...' : 'Confirm & Authenticate'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
