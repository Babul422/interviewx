import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { profileService } from '../services/profile.service';
import { CandidateProfile, ResumeMetadata } from '../types';
import { ResumeUploader } from '../components/profile/ResumeUploader';
import { AccountSettings } from '../components/profile/AccountSettings';
import { PhoneModal } from '../components/auth/PhoneModal';
import {
  User,
  Phone,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Save,
  FileCheck,
  Sparkles,
  Settings
} from 'lucide-react';

export const Profile: React.FC = () => {
  const { user, setUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'profile' | 'account'>('profile');
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [college, setCollege] = useState('');
  const [graduationYear, setGraduationYear] = useState<number | ''>('');
  const [experienceYears, setExperienceYears] = useState<number>(0);
  const [targetRoles, setTargetRoles] = useState<string>('');
  const [showOnLeaderboard, setShowOnLeaderboard] = useState<boolean>(user?.showOnLeaderboard ?? true);

  // Phone modal
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await profileService.getProfile();
      setProfile(data);
      setCollege(data.college || '');
      setGraduationYear(data.graduationYear || '');
      setExperienceYears(data.experienceYears || 0);
      setTargetRoles(data.targetRoles ? data.targetRoles.join(', ') : '');
    } catch (err: any) {
      console.warn('Could not load profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      if (fullName !== user?.fullName || showOnLeaderboard !== user?.showOnLeaderboard) {
        const userRes = await profileService.updateUser({
          fullName,
          showOnLeaderboard
        });
        if (userRes.user) {
          setUser(userRes.user);
        }
      }

      const rolesArray = targetRoles
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      const updatedProfile = await profileService.updateProfile({
        college: college.trim() || undefined,
        graduationYear: graduationYear ? Number(graduationYear) : undefined,
        experienceYears: Number(experienceYears) || 0,
        targetRoles: rolesArray
      });

      setProfile(updatedProfile);
      setSuccess('Candidate profile details saved successfully.');
      setTimeout(() => setSuccess(null), 3500);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.title || 'Failed to save profile changes.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpdated = (newResume?: ResumeMetadata) => {
    if (profile) {
      setProfile({
        ...profile,
        resume: newResume
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center select-none">
        <div className="w-8 h-8 border-4 border-surface-border border-t-crimson rounded-full animate-spin mb-3" />
        <p className="text-sm font-serif text-ivory">Loading candidate profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-2 select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-crimson/15 border border-crimson/30 text-crimson-light text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Candidate Credentials
          </div>
          <h1 className="text-3xl font-serif font-bold text-ivory tracking-tight">Candidate Profile</h1>
          <p className="text-xs sm:text-sm text-muted-light mt-1">
            Configure target company tracks, phone identity, and resume calibration.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[11px] font-mono text-muted">Tier Status:</span>
            <div className="text-sm font-bold text-gold font-mono">{user?.rankTier || 'Knight'}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-crimson to-purple-800 border border-gold/40 flex items-center justify-center text-white font-bold text-sm shadow-md">
            {user?.pictureUrl ? (
              <img src={user.pictureUrl} alt={user.fullName} className="w-full h-full object-cover rounded-2xl" />
            ) : (
              (user?.fullName || 'U').charAt(0)
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 p-4 bg-crimson/15 border border-crimson/30 rounded-2xl text-crimson-light text-xs shadow-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-3 p-4 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs shadow-sm">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-surface-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'profile'
              ? 'bg-crimson text-white shadow-sm'
              : 'text-muted-light hover:text-ivory bg-surface-elevated/70'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Profile Details</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('account')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'account'
              ? 'bg-crimson text-white shadow-sm'
              : 'text-muted-light hover:text-ivory bg-surface-elevated/70'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Account & Security</span>
        </button>
      </div>

      {activeTab === 'account' ? (
        <AccountSettings user={user} />
      ) : (
        /* Main Grid: Form + Status */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form Details */}
        <div className="lg:col-span-8 space-y-8">
          <form onSubmit={handleSaveProfile} className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-8 space-y-6 shadow-card-dark">
            <h3 className="text-lg font-serif font-bold text-ivory flex items-center gap-2">
              <User className="w-4 h-4 text-gold" />
              General Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-surface-elevated border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-ivory placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full bg-surface-elevated/50 border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-muted cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-1.5">
                  College / University
                </label>
                <div className="relative">
                  <GraduationCap className="w-4 h-4 text-muted absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="e.g. Stanford University, IIT Delhi"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full bg-surface-elevated border border-surface-border rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-ivory placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-1.5">
                  Graduation Year
                </label>
                <input
                  type="number"
                  min="1980"
                  max="2035"
                  placeholder="2025"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value ? Number(e.target.value) : '')}
                  className="w-full bg-surface-elevated border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-ivory placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-1.5">
                  Years of Experience
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-muted absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="number"
                    min="0"
                    max="40"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(Math.max(0, Number(e.target.value)))}
                    className="w-full bg-surface-elevated border border-surface-border rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-ivory placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-1.5">
                  Target Roles
                </label>
                <input
                  type="text"
                  placeholder="e.g. Frontend Engineer, SDE II"
                  value={targetRoles}
                  onChange={(e) => setTargetRoles(e.target.value)}
                  className="w-full bg-surface-elevated border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-ivory placeholder-muted focus:outline-none focus:border-crimson transition shadow-inner"
                />
                <p className="text-[10px] text-muted mt-1">Comma-separated</p>
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOnLeaderboard}
                  onChange={(e) => setShowOnLeaderboard(e.target.checked)}
                  className="w-4 h-4 rounded bg-surface-elevated border-surface-border text-crimson focus:ring-crimson"
                />
                <span className="text-xs text-muted-light">
                  Display my candidate rank and points on the public leaderboard
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-4 border-t border-surface-border">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 text-white font-semibold text-xs flex items-center gap-2 shadow-glow-crimson transition disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving Changes...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>

          {/* Technical Resume Section */}
          <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-8 space-y-4 shadow-card-dark">
            <div>
              <h3 className="text-lg font-serif font-bold text-ivory flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-gold" />
                Technical Resume (PDF)
              </h3>
              <p className="text-xs text-muted-light mt-1">
                Tanya Sen and our AI interviewers cross-examine your past projects and calibrated skills.
              </p>
            </div>

            <ResumeUploader resume={profile?.resume} onUpdate={handleResumeUpdated} />
          </div>
        </div>

        {/* Right Column: Identity Verification & Balance */}
        <div className="lg:col-span-4 space-y-6">
          {/* Phone Verification */}
          <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 space-y-4 shadow-card-dark">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-gold" /> Phone Authentication
            </h4>

            {user?.phoneVerified ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 p-3.5 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-semibold text-ivory">Phone Verified</span>
                    <p className="text-[11px] text-emerald-400 font-mono mt-0.5">{user.phone}</p>
                  </div>
                </div>
                <p className="text-xs text-muted-light leading-relaxed">
                  Your phone is linked to your account for optional SMS notifications and recovery.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3.5 bg-surface-elevated/70 border border-surface-border rounded-2xl text-muted-light text-xs leading-relaxed">
                  <p className="font-semibold text-ivory mb-1">Optional Phone Verification</p>
                  Link your mobile number for SMS notifications and multi-factor account recovery.
                </div>

                <button
                  type="button"
                  onClick={() => setIsPhoneModalOpen(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-ivory text-xs font-semibold transition"
                >
                  Link Mobile Number (Optional)
                </button>
              </div>
            )}
          </div>

          {/* Credits & Tier Balance */}
          <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 space-y-4 shadow-card-dark">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-gold" /> Interview Balance
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-elevated border border-surface-border rounded-2xl p-4 text-center">
                <span className="text-[11px] text-muted">Credits</span>
                <div className="text-2xl font-serif font-bold font-mono text-ivory mt-1">
                  {user?.credits ?? 0}
                </div>
              </div>

              <div className="bg-surface-elevated border border-surface-border rounded-2xl p-4 text-center">
                <span className="text-[11px] text-muted">Points</span>
                <div className="text-2xl font-serif font-bold font-mono text-gold mt-1">
                  {user?.points ?? 0}
                </div>
              </div>
            </div>

            <div className="pt-2 text-xs text-muted-light border-t border-surface-border space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span>Free Trial:</span>
                <span className="font-semibold text-ivory capitalize">{user?.freeInterviewStatus || 'Available'}</span>
              </div>
              <div className="flex justify-between">
                <span>Rank Tier:</span>
                <span className="font-semibold text-gold">{user?.rankTier || 'Knight'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Phone OTP Modal */}
      <PhoneModal
        isOpen={isPhoneModalOpen}
        onClose={() => setIsPhoneModalOpen(false)}
        initialPhone={user?.phone}
        onSuccess={() => {
          setIsPhoneModalOpen(false);
          setSuccess('Phone verified successfully!');
        }}
      />
    </div>
  );
};
