import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { PATHS } from '../routes/paths';
import { profileService } from '../services/profile.service';
import {
  ResumeMetadata,
  CandidateProfile,
  WorkExperience,
  Project,
  Certification,
  ConfirmOnboardingRequest
} from '../types';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Trash2,
  Plus,
  X,
  ShieldCheck,
  Building2,
  GraduationCap,
  Briefcase,
  Code2,
  Lock,
  LogOut,
  RefreshCw
} from 'lucide-react';

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

const AVAILABLE_ROLES = [
  'Full Stack Engineer',
  'Backend Engineer',
  'Frontend Engineer',
  'Systems / Infrastructure Engineer',
  'DevOps / SRE Engineer',
  'Data / ML Engineer',
  'Software Engineer (Generalist)'
];

export const Onboarding: React.FC = () => {
  const { user, logout, checkAuth } = useAuthStore();
  const navigate = useNavigate();

  const [step, setStep] = useState<'upload' | 'review'>('upload');
  const [, setProfile] = useState<CandidateProfile | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);

  // Upload state
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Review & Confirmation Form state
  const [fullName, setFullName] = useState<string>('');
  const [college, setCollege] = useState<string>('');
  const [degree, setDegree] = useState<string>('');
  const [graduationYear, setGraduationYear] = useState<string>('');
  const [experienceYears, setExperienceYears] = useState<number>(0);
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkillInput, setNewSkillInput] = useState<string>('');
  const [targetRoles, setTargetRoles] = useState<string[]>([]);
  const [workExperience, setWorkExperience] = useState<WorkExperience[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);

  // Confirmation state
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Load existing profile & onboarding status on mount
  useEffect(() => {
    let isMounted = true;
    async function loadStatus() {
      try {
        setLoadingInitial(true);
        const [statusData, profileData] = await Promise.all([
          profileService.getOnboardingStatus().catch(() => null),
          profileService.getProfile().catch(() => null)
        ]);

        if (!isMounted) return;

        if (statusData?.onboardingCompleted) {
          navigate(PATHS.DASHBOARD, { replace: true });
          return;
        }

        if (profileData) {
          setProfile(profileData);
          if (profileData.resume?.filename) {
            populateReviewState(profileData);
            setStep('review');
          }
        }
      } catch (err) {
        console.warn('Failed to load initial onboarding status:', err);
      } finally {
        if (isMounted) setLoadingInitial(false);
      }
    }

    loadStatus();
    return () => {
      isMounted = false;
    };
  }, [navigate]);

  const populateReviewState = (prof: CandidateProfile, resumeMeta?: ResumeMetadata) => {
    const draft = resumeMeta?.draft || prof.extractedDraft;
    setFullName(draft?.fullName || user?.fullName || '');
    setCollege(prof.college || draft?.college || '');
    setDegree(prof.degree || draft?.degree || '');
    setGraduationYear(
      prof.graduationYear?.toString() || draft?.graduationYear?.toString() || ''
    );
    setExperienceYears(prof.experienceYears || (draft?.workExperience?.length ? 1 : 0));

    const combinedSkills = Array.from(
      new Set([
        ...(prof.skills || []),
        ...(draft?.skills || []),
        ...(resumeMeta?.extractedSkills || [])
      ])
    );
    setSkills(combinedSkills);

    const roles = Array.from(
      new Set([...(prof.targetRoles || []), ...(draft?.targetRoles || ['Full Stack Engineer'])])
    );
    setTargetRoles(roles.length > 0 ? roles : ['Full Stack Engineer']);

    setWorkExperience(prof.workExperience?.length ? prof.workExperience : draft?.workExperience || []);
    setProjects(prof.projects?.length ? prof.projects : draft?.projects || []);
    setCertifications(prof.certifications?.length ? prof.certifications : draft?.certifications || []);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const validateFile = (file: File): string | null => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      return 'Only PDF documents (.pdf) are accepted.';
    }
    if (file.size > MAX_FILE_SIZE) {
      return `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the strict 2 MB limit.`;
    }
    if (file.size === 0) {
      return 'Uploaded file is empty.';
    }
    return null;
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processUpload(e.target.files[0]);
    }
  };

  const processUpload = async (file: File) => {
    const errorMsg = validateFile(file);
    if (errorMsg) {
      setUploadError(errorMsg);
      return;
    }

    try {
      setIsUploading(true);
      setUploadError(null);
      setUploadProgress(10);

      const resumeMeta = await profileService.uploadResume(file, (progressEvent) => {
        if (progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 90) / progressEvent.total);
          setUploadProgress(Math.min(95, Math.max(15, percent)));
        }
      });

      setUploadProgress(100);

      // Re-fetch profile to get the full updated document with draft
      const updatedProfile = await profileService.getProfile();
      setProfile(updatedProfile);
      populateReviewState(updatedProfile, resumeMeta);

      // Transition to review step
      setStep('review');
    } catch (err: any) {
      console.error('Resume upload failed:', err);
      setUploadError(
        err.response?.data?.message ||
          err.message ||
          'Failed to upload and parse resume. Please ensure the file is an unencrypted PDF under 2 MB.'
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Skill management
  const handleAddSkill = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newSkillInput.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills((prev) => [...prev, trimmed]);
      setNewSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  // Target role toggle
  const handleToggleRole = (role: string) => {
    setTargetRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  // Work experience management
  const handleAddExperience = () => {
    setWorkExperience((prev) => [
      ...prev,
      { title: '', company: '', duration: '', description: '', isInternship: false }
    ]);
  };

  const handleRemoveExperience = (idx: number) => {
    setWorkExperience((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateExperience = (idx: number, field: keyof WorkExperience, val: any) => {
    setWorkExperience((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  // Projects management
  const handleAddProject = () => {
    setProjects((prev) => [...prev, { title: '', description: '', techStack: [] }]);
  };

  const handleRemoveProject = (idx: number) => {
    setProjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateProject = (idx: number, field: keyof Project, val: any) => {
    setProjects((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  // Final confirmation
  const handleConfirmOnboarding = async () => {
    if (!fullName.trim()) {
      setConfirmError('Full name is required.');
      return;
    }
    if (targetRoles.length === 0) {
      setConfirmError('Please select at least one target engineering role.');
      return;
    }

    try {
      setIsConfirming(true);
      setConfirmError(null);

      const payload: ConfirmOnboardingRequest = {
        fullName: fullName.trim(),
        college: college.trim(),
        degree: degree.trim(),
        graduationYear: graduationYear ? parseInt(graduationYear, 10) : null,
        experienceYears: Number(experienceYears) || 0,
        skills,
        workExperience: workExperience.filter((w) => w.title.trim() && w.company.trim()),
        projects: projects.filter((p) => p.title.trim()),
        certifications: certifications.filter((c) => c.name.trim()),
        targetRoles
      };

      await profileService.confirmOnboarding(payload);
      await checkAuth().catch(() => {});

      navigate(PATHS.DASHBOARD, { replace: true });
    } catch (err: any) {
      console.error('Confirmation failed:', err);
      setConfirmError(
        err.response?.data?.message ||
          err.message ||
          'Failed to confirm profile. Please review fields and try again.'
      );
    } finally {
      setIsConfirming(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate(PATHS.HOME, { replace: true });
  };

  if (loadingInitial) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center select-none text-ivory">
        <div className="w-10 h-10 border-4 border-surface-border border-t-crimson rounded-full animate-spin mb-4" />
        <p className="text-sm font-serif">Verifying candidate onboarding status...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-ivory flex flex-col justify-between selection:bg-crimson/30 selection:text-gold-light select-none relative overflow-x-hidden">
      {/* Ambient background glows */}
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-crimson/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-wine-light/15 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header */}
      <header className="border-b border-surface-border bg-surface-card/70 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F5DDA5] via-[#E9C77C] to-[#C99E42] flex items-center justify-center shadow-md border border-gold/50">
              <span className="text-[#1A0A0C] font-serif font-black text-sm leading-none">सा</span>
            </div>
            <div className="flex items-baseline">
              <span className="text-base font-serif font-bold text-ivory tracking-tight">Interview</span>
              <span className="text-base font-serif italic text-gold-champagne font-normal tracking-tight">X</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-light font-mono">
              <Lock className="w-3.5 h-3.5 text-gold" />
              <span>Candidate Portal</span>
            </div>
            <button
              onClick={handleLogout}
              className="text-xs font-semibold text-muted hover:text-crimson-light flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-surface-elevated transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full relative z-10 flex-grow">
        {/* Onboarding Progress Stepper */}
        <div className="mb-10 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-crimson/15 border border-crimson/30 text-crimson-light text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Step {step === 'upload' ? '1 of 2' : '2 of 2'} —{' '}
            {step === 'upload' ? 'Upload Resume' : 'Review & Confirm Profile'}
          </div>

          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory tracking-tight">
            {step === 'upload' ? 'Upload Your Technical Resume' : 'Verify Your Candidate Profile'}
          </h1>

          <p className="text-xs sm:text-sm text-muted-light max-w-xl mx-auto leading-relaxed">
            {step === 'upload'
              ? 'Our AI interviewers calibrate technical question depth, follow-ups, and architectural cross-examinations directly from your real project history.'
              : 'Review the information extracted from your resume. Edit any fields below to ensure your mock interviews test your exact strengths.'}
          </p>
        </div>

        {/* STEP 1: RESUME UPLOAD */}
        {step === 'upload' && (
          <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-10 shadow-card-dark space-y-6">
            {uploadError && (
              <div className="p-4 rounded-2xl bg-crimson/15 border border-crimson/40 text-crimson-light text-xs flex items-center gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Drag and Drop Box */}
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-3xl p-8 sm:p-14 text-center cursor-pointer transition-all duration-300 relative group overflow-hidden ${
                dragActive
                  ? 'border-crimson bg-crimson/10 shadow-glow-crimson'
                  : 'border-surface-borderLight hover:border-crimson/50 hover:bg-surface-elevated/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleFileChange}
                disabled={isUploading}
              />

              <div className="flex flex-col items-center space-y-4 relative z-10">
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center border transition-all ${
                    dragActive
                      ? 'bg-crimson text-white border-crimson-glow scale-110'
                      : 'bg-surface-elevated text-crimson-light border-surface-border group-hover:scale-105 group-hover:border-crimson/40'
                  }`}
                >
                  <UploadCloud className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-ivory">
                    {isUploading ? 'Uploading & Parsing Document...' : 'Drag & drop your resume PDF here'}
                  </h3>
                  <p className="text-xs text-muted-light mt-1">
                    {isUploading
                      ? 'Extracting structured projects, skills, and experience...'
                      : 'or click to browse from your device'}
                  </p>
                </div>

                {isUploading ? (
                  <div className="w-full max-w-xs space-y-2 pt-2">
                    <div className="w-full bg-surface-elevated h-2 rounded-full overflow-hidden border border-surface-border">
                      <div
                        className="bg-gradient-to-r from-crimson to-crimson-glow h-full rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-mono text-muted">
                      <span>Processing PDF</span>
                      <span>{uploadProgress}%</span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="px-6 py-2.5 rounded-xl bg-crimson hover:bg-crimson-glow text-white text-xs font-semibold flex items-center gap-2 shadow-glow-crimson transition"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Browse PDF File</span>
                  </button>
                )}
              </div>
            </div>

            {/* Validation & Requirements Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-surface-border text-xs">
              <div className="flex items-center gap-2 text-muted-light bg-surface-elevated/60 p-3 rounded-2xl border border-surface-border">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Format: PDF (.pdf) only</span>
              </div>
              <div className="flex items-center gap-2 text-muted-light bg-surface-elevated/60 p-3 rounded-2xl border border-surface-border">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Strict Limit: Max 2 MB</span>
              </div>
              <div className="flex items-center gap-2 text-muted-light bg-surface-elevated/60 p-3 rounded-2xl border border-surface-border">
                <ShieldCheck className="w-4 h-4 text-gold flex-shrink-0" />
                <span>Encrypted & Private</span>
              </div>
            </div>

            {/* Privacy Guarantee Note */}
            <div className="p-4 rounded-2xl bg-surface-elevated/40 border border-surface-border text-[11px] text-muted leading-relaxed">
              <span className="font-semibold text-ivory">Candidate Privacy Commitment:</span> Your resume is stored in isolated, non-public storage accessible only by your authenticated session. We never sell or share candidate data with external recruiters, advertisers, or training datasets.
            </div>
          </div>
        )}

        {/* STEP 2: PROFILE REVIEW & CONFIRMATION */}
        {step === 'review' && (
          <div className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 sm:p-10 shadow-card-dark space-y-8 animate-in fade-in">
            {confirmError && (
              <div className="p-4 rounded-2xl bg-crimson/15 border border-crimson/40 text-crimson-light text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{confirmError}</span>
              </div>
            )}

            {/* Header with resume replacement button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-surface-border gap-4">
              <div>
                <span className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1">
                  Step 2 • Profile Calibration
                </span>
                <h2 className="text-xl font-serif font-bold text-ivory">
                  Review Extracted Details
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setStep('upload')}
                className="text-xs font-semibold text-muted hover:text-crimson-light flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Upload Different Resume</span>
              </button>
            </div>

            {/* Section 1: Candidate Identity */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-crimson-light" />
                1. Candidate Information
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-muted-light mb-1.5">
                    Full Name <span className="text-crimson">*</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Alex Developer"
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-elevated border border-surface-border focus:border-crimson focus:outline-none text-ivory text-xs transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-light mb-1.5">
                    Years of Engineering Experience
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-elevated border border-surface-border focus:border-crimson focus:outline-none text-ivory text-xs transition"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Education */}
            <div className="space-y-4 pt-4 border-t border-surface-border">
              <h3 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-gold" />
                2. Academic Background
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-muted-light mb-1.5">
                    College / University
                  </label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. Stanford University"
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-elevated border border-surface-border focus:border-crimson focus:outline-none text-ivory text-xs transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-light mb-1.5">
                    Degree & Major
                  </label>
                  <input
                    type="text"
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="e.g. B.Tech Computer Science"
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-elevated border border-surface-border focus:border-crimson focus:outline-none text-ivory text-xs transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-light mb-1.5">
                    Graduation Year
                  </label>
                  <input
                    type="number"
                    min="2000"
                    max="2035"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    placeholder="e.g. 2025"
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-elevated border border-surface-border focus:border-crimson focus:outline-none text-ivory text-xs transition"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Target Roles */}
            <div className="space-y-3 pt-4 border-t border-surface-border">
              <h3 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-rose-400" />
                3. Target Engineering Roles <span className="text-crimson">*</span>
              </h3>
              <p className="text-xs text-muted">
                Select the role tracks you want mock interviews to evaluate.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {AVAILABLE_ROLES.map((role) => {
                  const selected = targetRoles.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleToggleRole(role)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border ${
                        selected
                          ? 'bg-crimson/20 border-crimson text-white shadow-sm'
                          : 'bg-surface-elevated/80 border-surface-border text-muted hover:text-ivory hover:border-surface-borderLight'
                      }`}
                    >
                      {selected && <span className="mr-1.5 text-crimson-light">✓</span>}
                      {role}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 4: Technical Skills */}
            <div className="space-y-3 pt-4 border-t border-surface-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-emerald-400" />
                    4. Technical Skills
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5">
                    Declared skills calibrate algorithmic challenge difficulty.
                  </p>
                </div>
                <span className="text-xs font-mono text-muted">{skills.length} skills</span>
              </div>

              {/* Skills Tags */}
              <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-surface-elevated/50 border border-surface-border min-h-[50px] items-center">
                {skills.length === 0 ? (
                  <span className="text-xs text-muted italic">No skills added yet.</span>
                ) : (
                  skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-elevated border border-surface-borderLight text-ivory text-xs font-mono group"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill)}
                        className="text-muted group-hover:text-crimson-light transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              {/* Add Skill Input */}
              <form onSubmit={handleAddSkill} className="flex gap-2">
                <input
                  type="text"
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
                  placeholder="Add another skill (e.g. Redis, GraphQL, Rust)..."
                  className="flex-grow px-4 py-2 rounded-xl bg-surface-elevated border border-surface-border focus:border-crimson focus:outline-none text-ivory text-xs transition font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-ivory text-xs font-semibold flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </div>

            {/* Section 5: Work Experience & Internships */}
            <div className="space-y-4 pt-4 border-t border-surface-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-gold-champagne" />
                    5. Work Experience & Internships
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5">
                    Our AI persona will formulate scenario questions based on these roles.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddExperience}
                  className="text-xs font-semibold text-crimson-light hover:text-crimson flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Role</span>
                </button>
              </div>

              <div className="space-y-3">
                {workExperience.map((exp, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-surface-elevated/60 border border-surface-border space-y-3 relative group"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveExperience(idx)}
                      className="absolute top-4 right-4 text-muted hover:text-crimson-light transition"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-8">
                      <div>
                        <label className="block text-[11px] font-semibold text-muted mb-1">
                          Job / Role Title
                        </label>
                        <input
                          type="text"
                          value={exp.title}
                          onChange={(e) => handleUpdateExperience(idx, 'title', e.target.value)}
                          placeholder="e.g. Software Engineer Intern"
                          className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-xs text-ivory focus:border-crimson focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-muted mb-1">
                          Company / Organization
                        </label>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) => handleUpdateExperience(idx, 'company', e.target.value)}
                          placeholder="e.g. Acme Corp"
                          className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-xs text-ivory focus:border-crimson focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-muted mb-1">
                        Key Responsibilities & Tech Stack
                      </label>
                      <textarea
                        rows={2}
                        value={exp.description || ''}
                        onChange={(e) => handleUpdateExperience(idx, 'description', e.target.value)}
                        placeholder="e.g. Developed high-throughput message consumer in Go..."
                        className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-xs text-ivory focus:border-crimson focus:outline-none resize-none"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`intern-${idx}`}
                        checked={exp.isInternship || false}
                        onChange={(e) => handleUpdateExperience(idx, 'isInternship', e.target.checked)}
                        className="rounded border-surface-border accent-crimson cursor-pointer"
                      />
                      <label htmlFor={`intern-${idx}`} className="text-xs text-muted-light cursor-pointer">
                        This was an internship / early career traineeship
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 6: Key Projects */}
            <div className="space-y-4 pt-4 border-t border-surface-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-ivory uppercase tracking-wider flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-crimson-light" />
                    6. Architectural Projects
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5">
                    Tested during system design and architecture deep-dive rounds.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddProject}
                  className="text-xs font-semibold text-crimson-light hover:text-crimson flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Project</span>
                </button>
              </div>

              <div className="space-y-3">
                {projects.map((proj, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-surface-elevated/60 border border-surface-border space-y-3 relative group"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveProject(idx)}
                      className="absolute top-4 right-4 text-muted hover:text-crimson-light transition"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="pr-8">
                      <label className="block text-[11px] font-semibold text-muted mb-1">
                        Project Name
                      </label>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => handleUpdateProject(idx, 'title', e.target.value)}
                        placeholder="e.g. Distributed Consensus Engine"
                        className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-xs text-ivory focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-muted mb-1">
                        Architecture Description
                      </label>
                      <textarea
                        rows={2}
                        value={proj.description || ''}
                        onChange={(e) => handleUpdateProject(idx, 'description', e.target.value)}
                        placeholder="e.g. Implemented Raft leader election and log replication..."
                        className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-xs text-ivory focus:border-crimson focus:outline-none resize-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Candidate Declaration Notice */}
            <div className="p-4 rounded-2xl bg-gold/10 border border-gold/30 text-[11px] text-gold-champagne leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-gold flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-ivory">Self-Declared Profile Notice:</span> By confirming this profile, you declare these details accurately represent your technical background. Extracted skills are candidate-declared and will be cross-examined during real mock interviews.
              </div>
            </div>

            {/* Confirmation CTA */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-surface-border">
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-ivory font-semibold text-xs transition"
              >
                Back to Upload
              </button>

              <button
                type="button"
                onClick={handleConfirmOnboarding}
                disabled={isConfirming}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-glow-crimson transition-all transform hover:-translate-y-0.5"
              >
                {isConfirming ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Confirming Candidate Profile...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm Profile & Access Studio</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-surface-border bg-surface-card/60 py-6 text-center text-xs text-muted font-mono">
        InterviewX Studio Edition • Candidate Onboarding & Verification Subsystem
      </footer>
    </div>
  );
};
