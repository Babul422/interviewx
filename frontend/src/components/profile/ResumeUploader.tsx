import React, { useState, useRef } from 'react';
import { ResumeMetadata } from '../../types';
import { profileService } from '../../services/profile.service';
import {
  FileText,
  UploadCloud,
  Trash2,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

interface ResumeUploaderProps {
  resume?: ResumeMetadata;
  onUpdate: (metadata?: ResumeMetadata) => void;
}

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

export const ResumeUploader: React.FC<ResumeUploaderProps> = ({ resume, onUpdate }) => {
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const validateAndUpload = async (file: File) => {
    setError(null);
    setSuccess(null);

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF documents (.pdf) are supported.');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError(`File is too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum allowed size is 2.00 MB.`);
      return;
    }

    try {
      setIsUploading(true);
      const metadata = await profileService.uploadResume(file);
      setSuccess('Resume parsed and calibrated successfully!');
      onUpdate(metadata);
      setTimeout(() => setSuccess(null), 3500);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to upload resume.';
      setError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndUpload(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndUpload(e.target.files[0]);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to remove your resume?')) return;
    try {
      setIsDeleting(true);
      setError(null);
      await profileService.deleteResume();
      onUpdate(undefined);
      setSuccess('Resume deleted.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete resume.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4 select-none">
      {error && (
        <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-crimson/15 border border-crimson/30 text-crimson-light text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs">
          <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {resume ? (
        <div className="bg-surface-elevated border border-surface-borderLight rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-crimson/20 border border-crimson/40 flex items-center justify-center text-crimson-light">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-ivory truncate max-w-xs">{resume.filename}</h4>
                <p className="text-[11px] font-mono text-muted">
                  {(resume.sizeBytes / 1024).toFixed(1)} KB • {resume.isExperienced ? 'Experienced' : 'Early Career'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="p-2 rounded-xl text-muted hover:text-crimson-light bg-surface-card hover:bg-surface-highlight border border-surface-border transition"
              title="Delete Resume"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Extracted Skills */}
          {resume.extractedSkills && resume.extractedSkills.length > 0 && (
            <div className="pt-3 border-t border-surface-border">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider block mb-2">
                Parsed Technical Skills ({resume.extractedSkills.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {resume.extractedSkills.map((skill, index) => (
                  <span
                    key={index}
                    className="px-2.5 py-1 rounded-lg bg-surface-card border border-surface-borderLight text-xs font-mono text-gold-champagne"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition ${
            dragActive
              ? 'border-crimson bg-crimson/10'
              : 'border-surface-borderLight bg-surface-elevated/50 hover:bg-surface-elevated hover:border-gold/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleChange}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-card border border-surface-borderLight flex items-center justify-center text-gold shadow-md">
              <UploadCloud className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-ivory">
                {isUploading ? 'Parsing Resume...' : 'Click or drag technical resume to upload'}
              </p>
              <p className="text-xs text-muted">Supports standard PDF documents up to 2.00 MB</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
