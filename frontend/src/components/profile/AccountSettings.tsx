import React, { useState } from 'react';
import { User } from '../../types';
import {
  Shield,
  Bell,
  Download,
  CheckCircle2,
  Lock,
  Smartphone,
  LogOut
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

interface AccountSettingsProps {
  user: User | null;
}

export const AccountSettings: React.FC<AccountSettingsProps> = ({ user }) => {
  const { logout } = useAuthStore();
  const [emailReports, setEmailReports] = useState(true);
  const [streakReminders, setStreakReminders] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleExportData = () => {
    setIsExporting(true);
    setExportNotice(null);
    setTimeout(() => {
      const data = {
        exportedAt: new Date().toISOString(),
        user: {
          fullName: user?.fullName,
          email: user?.email,
          rankTier: user?.rankTier,
          points: user?.points,
          credits: user?.credits
        }
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `interviewx_candidate_data_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
      setExportNotice('Candidate data bundle downloaded successfully.');
      setTimeout(() => setExportNotice(null), 4000);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {exportNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Security & Authentication Providers */}
      <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-8 space-y-5 shadow-card-dark">
        <div>
          <h3 className="text-lg font-serif font-bold text-ivory flex items-center gap-2">
            <Lock className="w-4 h-4 text-gold" />
            Security & Authentication
          </h3>
          <p className="text-xs text-muted-light mt-1">
            Manage your cryptographic session tokens, linked identities, and multi-factor phone validation.
          </p>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-crimson/15 border border-crimson/30 flex items-center justify-center text-crimson-light font-bold text-xs">
                G
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Google Identity Services</div>
                <div className="text-[10px] text-muted font-mono">{user?.email}</div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Connected
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Auth0 Universal Identity</div>
                <div className="text-[10px] text-muted font-mono">Dual-Provider Migration Architecture</div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-card border border-surface-border text-muted-light text-[10px] font-semibold">
              Ready to Link
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ivory">Phone Verification</div>
                <div className="text-[10px] text-muted font-mono">{user?.phone || 'Not verified'}</div>
              </div>
            </div>
            {user?.phoneVerified ? (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Verified
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-surface-elevated border border-surface-border text-muted text-[10px] font-semibold">
                Optional
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-8 space-y-5 shadow-card-dark">
        <div>
          <h3 className="text-lg font-serif font-bold text-ivory flex items-center gap-2">
            <Bell className="w-4 h-4 text-gold" />
            Notification Preferences
          </h3>
          <p className="text-xs text-muted-light mt-1">
            Choose what alerts and feedback scorecards you receive.
          </p>
        </div>

        <div className="space-y-4">
          <label className="flex items-center justify-between p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-ivory">Evaluation Scorecard Delivery</div>
              <div className="text-[10px] text-muted">Receive comprehensive PDF report card after session conclusion</div>
            </div>
            <input
              type="checkbox"
              checked={emailReports}
              onChange={(e) => setEmailReports(e.target.checked)}
              className="w-4 h-4 rounded bg-surface-elevated border-surface-border text-crimson focus:ring-crimson"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-2xl bg-surface-elevated/70 border border-surface-border cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-ivory">Streak & Practice Reminders</div>
              <div className="text-[10px] text-muted">Daily nudges to preserve your algorithmic practice streak</div>
            </div>
            <input
              type="checkbox"
              checked={streakReminders}
              onChange={(e) => setStreakReminders(e.target.checked)}
              className="w-4 h-4 rounded bg-surface-elevated border-surface-border text-crimson focus:ring-crimson"
            />
          </label>
        </div>
      </div>

      {/* Data Management & Account Actions */}
      <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-8 space-y-5 shadow-card-dark">
        <div>
          <h3 className="text-lg font-serif font-bold text-ivory flex items-center gap-2">
            <Download className="w-4 h-4 text-gold" />
            Data Management & Export
          </h3>
          <p className="text-xs text-muted-light mt-1">
            Download your session transcripts, code submissions, and performance telemetry.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportData}
            disabled={isExporting}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-surface-elevated hover:bg-surface-highlight border border-surface-borderLight text-xs font-semibold text-ivory flex items-center justify-center gap-2 transition"
          >
            <Download className="w-3.5 h-3.5 text-gold" />
            <span>{isExporting ? 'Preparing Archive...' : 'Export Candidate Data (JSON)'}</span>
          </button>

          <button
            type="button"
            onClick={() => logout()}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-crimson/15 hover:bg-crimson/25 border border-crimson/30 text-xs font-semibold text-crimson-light flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out from Device</span>
          </button>
        </div>
      </div>
    </div>
  );
};
