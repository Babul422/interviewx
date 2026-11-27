import { Schema, model, Document, Types } from 'mongoose';

export interface ISkillProgress {
  name: string;
  score: number;
  tier: string;
}

export interface IWorkExperience {
  title: string;
  company: string;
  duration?: string;
  description?: string;
  isInternship?: boolean;
}

export interface IProject {
  title: string;
  description?: string;
  techStack?: string[];
  liveUrl?: string;
  githubUrl?: string;
}

export interface ICertification {
  name: string;
  issuer?: string;
  year?: number;
}

export interface IExtractedDraft {
  fullName?: string;
  college?: string;
  degree?: string;
  graduationYear?: number;
  skills?: string[];
  projects?: IProject[];
  workExperience?: IWorkExperience[];
  certifications?: ICertification[];
  targetRoles?: string[];
  rawTextSnippet?: string;
  extractedAt?: Date;
}

export interface IResumeMetadata {
  storagePath?: string;
  s3Key?: string;
  filename?: string;
  sizeBytes?: number;
  isExperienced?: boolean;
  extractedSkills?: string[];
  uploadedAt?: Date;
}

export interface IProfile extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  college?: string;
  degree?: string;
  graduationYear?: number;
  experienceYears: number;
  skills: string[];
  workExperience: IWorkExperience[];
  projects: IProject[];
  certifications: ICertification[];
  targetRoles: string[];
  resume?: IResumeMetadata;
  extractedDraft?: IExtractedDraft;
  skillsProgress: ISkillProgress[];
  onboardingCompleted: boolean;
  onboardingConfirmedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const ProfileSchema = new Schema<IProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    college: {
      type: String,
      trim: true
    },
    degree: {
      type: String,
      trim: true
    },
    graduationYear: {
      type: Number,
      min: 2000,
      max: 2100
    },
    experienceYears: {
      type: Number,
      default: 0,
      min: 0
    },
    skills: [
      {
        type: String,
        trim: true
      }
    ],
    workExperience: [
      {
        title: { type: String, required: true, trim: true },
        company: { type: String, required: true, trim: true },
        duration: { type: String, trim: true },
        description: { type: String, trim: true },
        isInternship: { type: Boolean, default: false }
      }
    ],
    projects: [
      {
        title: { type: String, required: true, trim: true },
        description: { type: String, trim: true },
        techStack: [{ type: String, trim: true }],
        liveUrl: { type: String, trim: true },
        githubUrl: { type: String, trim: true }
      }
    ],
    certifications: [
      {
        name: { type: String, required: true, trim: true },
        issuer: { type: String, trim: true },
        year: { type: Number }
      }
    ],
    targetRoles: [
      {
        type: String,
        trim: true
      }
    ],
    resume: {
      storagePath: { type: String },
      s3Key: { type: String },
      filename: { type: String },
      sizeBytes: { type: Number, max: 2097152 }, // 2MB Hard Limit
      // Informational classification only: calibrates AI interviewer persona question depth.
      // NEVER used as an authorization, permission, or billing eligibility gate.
      isExperienced: { type: Boolean, default: false },
      extractedSkills: [{ type: String }],
      uploadedAt: { type: Date }
    },
    extractedDraft: {
      fullName: { type: String, trim: true },
      college: { type: String, trim: true },
      degree: { type: String, trim: true },
      graduationYear: { type: Number },
      skills: [{ type: String, trim: true }],
      projects: [
        {
          title: { type: String, trim: true },
          description: { type: String, trim: true },
          techStack: [{ type: String, trim: true }]
        }
      ],
      workExperience: [
        {
          title: { type: String, trim: true },
          company: { type: String, trim: true },
          duration: { type: String, trim: true },
          description: { type: String, trim: true },
          isInternship: { type: Boolean, default: false }
        }
      ],
      certifications: [
        {
          name: { type: String, trim: true },
          issuer: { type: String, trim: true },
          year: { type: Number }
        }
      ],
      targetRoles: [{ type: String, trim: true }],
      rawTextSnippet: { type: String },
      extractedAt: { type: Date }
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
      index: true
    },
    onboardingConfirmedAt: {
      type: Date
    },
    skillsProgress: [
      {
        name: { type: String, required: true },
        score: { type: Number, required: true, min: 0, max: 100 },
        tier: { type: String, required: true }
      }
    ]
  },
  {
    timestamps: true
  }
);

export const Profile = model<IProfile>('Profile', ProfileSchema);

