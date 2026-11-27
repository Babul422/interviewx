import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import { env } from '../config/env.js';
import { BadRequestError } from '../errors/AppError.js';
import { IWorkExperience, IProject, ICertification, IExtractedDraft } from '../models/Profile.js';

export interface ExtractedResumeData {
  storagePath: string;
  filename: string;
  sizeBytes: number;
  extractedSkills: string[];
  isExperienced: boolean;
  uploadedAt: Date;
  draft: IExtractedDraft;
}

// Curated technical skill taxonomy for clean extraction
const TECH_SKILLS_TAXONOMY = [
  'Python', 'JavaScript', 'TypeScript', 'C++', 'Java', 'Go', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'SQL',
  'React', 'Next.js', 'Node.js', 'Express', 'FastAPI', 'Django', 'Flask', 'Spring Boot', 'Vue', 'Angular',
  'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'DynamoDB', 'Cassandra', 'Elasticsearch',
  'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Git', 'Linux', 'CI/CD', 'Terraform',
  'Data Structures', 'Algorithms', 'System Design', 'Microservices', 'REST', 'GraphQL', 'WebSockets', 'WebRTC'
];

export class ResumeService {
  /**
   * Validates that the buffer begins with the PDF magic bytes (%PDF-).
   */
  public validatePdfMagicBytes(buffer: Buffer): void {
    if (!buffer || buffer.length < 5) {
      throw new BadRequestError('Corrupt or empty file upload');
    }

    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new BadRequestError('File signature validation failed: Document is not a valid PDF (%PDF-)');
    }
  }

  /**
   * Sanitizes candidate-supplied filename to prevent path traversal.
   */
  public sanitizeFilename(originalName: string): string {
    const basename = path.basename(originalName);
    // Remove unsafe characters, keeping only alphanumerics, hyphens, underscores, dots
    const sanitized = basename.replace(/[^a-zA-Z0-9._-]/g, '_');
    return sanitized.length > 0 ? sanitized : 'resume.pdf';
  }

  /**
   * Deterministic rule used to derive candidate experience status (isExperienced).
   */
  public deriveIsExperienced(text: string, explicitProfileYears: number = 0): boolean {
    if (explicitProfileYears > 0) {
      return true;
    }

    const lower = text.toLowerCase();

    // Match explicit experience phrases like "3 years of experience", "2+ yrs experience", "1 year experience"
    const expRegex = /\b(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?experience\b/i;
    const match = lower.match(expRegex);
    if (match && match[1]) {
      const parsedYears = parseInt(match[1], 10);
      if (parsedYears >= 1) {
        return true;
      }
    }

    // Match unambiguous senior engineering titles using exact word boundaries
    const seniorTitleRegex = /\b(?:senior software engineer|lead software engineer|staff software engineer|principal engineer|tech lead|senior developer|senior backend engineer|senior frontend engineer)\b/i;
    if (seniorTitleRegex.test(lower)) {
      return true;
    }

    return false;
  }

  /**
   * Extracts technical skills from resume text using word boundary matching.
   */
  public extractSkills(text: string): string[] {
    const extracted = new Set<string>();

    for (const skill of TECH_SKILLS_TAXONOMY) {
      const escaped = skill.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');

      if (regex.test(text)) {
        extracted.add(skill);
      }
    }

    return Array.from(extracted).sort();
  }

  /**
   * Heuristic extraction of candidate's full name from the initial lines.
   */
  public extractFullName(text: string): string | undefined {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    // Look within the first 5 lines for a clean 2-4 word capitalized name
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      const line = lines[i];
      // Skip if contains email, URL, phone number, or resume metadata
      if (
        /@/.test(line) ||
        /https?:\/\//i.test(line) ||
        /\b(?:curriculum vitae|resume|page \d|contact|email|phone)\b/i.test(line)
      ) {
        continue;
      }

      // Check if line looks like a person's name (2-4 words, starts with letters)
      if (/^[A-Z][a-zA-Z'.]+(?:\s+[A-Z][a-zA-Z'.]+){1,3}$/.test(line) && line.length <= 60) {
        return line;
      }
    }

    return undefined;
  }

  /**
   * Extracts education details: College/University, Degree, Graduation Year.
   */
  public extractEducation(text: string): { college?: string; degree?: string; graduationYear?: number } {
    let college: string | undefined;
    let degree: string | undefined;
    let graduationYear: number | undefined;

    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);

    // 1. Look for graduation year: 2000 - 2035
    const yearMatch = text.match(/\b(20[0-3]\d)\b/);
    if (yearMatch && yearMatch[1]) {
      const yr = parseInt(yearMatch[1], 10);
      if (yr >= 2000 && yr <= 2035) {
        graduationYear = yr;
      }
    }

    // 2. Look for institution/university
    for (const line of lines) {
      if (!college && /\b(?:university|institute of technology|college of engineering|polytechnic|academy|iit|nit|bits)\b/i.test(line)) {
        college = line.replace(/^[-•*]\s*/, '').slice(0, 100).trim();
      }
      if (!degree && /\b(?:b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|b\.?s\.?|m\.?s\.?|bachelor|master|ph\.?d\.?|bca|mca|diploma)\b/i.test(line)) {
        degree = line.replace(/^[-•*]\s*/, '').slice(0, 100).trim();
      }
      if (college && degree) break;
    }

    return { college, degree, graduationYear };
  }

  /**
   * Extracts projects from resume text.
   */
  public extractProjects(text: string): IProject[] {
    const projects: IProject[] = [];
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);

    let inProjectsSection = false;
    let currentProject: IProject | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Detect section header
      if (/^(?:projects|academic projects|personal projects|technical projects|key projects)\b/i.test(line)) {
        inProjectsSection = true;
        continue;
      }

      // Exit section if another major section begins
      if (
        inProjectsSection &&
        /^(?:experience|work experience|employment|education|skills|certifications|achievements)\b/i.test(line)
      ) {
        if (currentProject) projects.push(currentProject);
        break;
      }

      if (inProjectsSection) {
        // A project title is typically a non-bullet line or starts with a title/link
        if (!line.startsWith('•') && !line.startsWith('-') && !line.startsWith('*') && line.length < 80) {
          if (currentProject) {
            projects.push(currentProject);
          }
          currentProject = {
            title: line.replace(/[:|–-].*$/, '').trim(),
            description: '',
            techStack: this.extractSkills(line)
          };
        } else if (currentProject) {
          const bullet = line.replace(/^[-•*]\s*/, '').trim();
          currentProject.description = currentProject.description
            ? `${currentProject.description} ${bullet}`
            : bullet;

          // Also scan bullet points for tech stack
          const bulletSkills = this.extractSkills(bullet);
          if (bulletSkills.length > 0) {
            const set = new Set([...(currentProject.techStack || []), ...bulletSkills]);
            currentProject.techStack = Array.from(set);
          }
        }
      }
    }

    if (currentProject) {
      projects.push(currentProject);
    }

    // Limit to max 5 projects and ensure descriptions are bounded
    return projects.slice(0, 5).map((p) => ({
      ...p,
      title: p.title.slice(0, 80),
      description: p.description?.slice(0, 500) || undefined
    }));
  }

  /**
   * Extracts work experience and internships from resume text.
   */
  public extractWorkExperience(text: string): IWorkExperience[] {
    const experiences: IWorkExperience[] = [];
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);

    let inExperienceSection = false;
    let currentExp: IWorkExperience | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (/^(?:experience|work experience|employment history|professional experience|internships)\b/i.test(line)) {
        inExperienceSection = true;
        continue;
      }

      if (
        inExperienceSection &&
        /^(?:projects|education|skills|certifications|awards|publications)\b/i.test(line)
      ) {
        if (currentExp) experiences.push(currentExp);
        break;
      }

      if (inExperienceSection) {
        // Detect job header line, e.g. "Software Engineer Intern - Acme Corp" or "Acme Corp | Software Engineer"
        if (!line.startsWith('•') && !line.startsWith('-') && !line.startsWith('*') && line.length < 100) {
          const isIntern = /\b(?:intern|internship|trainee|apprentice)\b/i.test(line);

          let title = line;
          let company = 'Company';

          if (line.includes(' at ')) {
            const parts = line.split(' at ');
            title = parts[0].trim();
            company = parts[1].trim();
          } else if (line.includes(' - ')) {
            const parts = line.split(' - ');
            title = parts[0].trim();
            company = parts[1].trim();
          } else if (line.includes(' | ')) {
            const parts = line.split(' | ');
            title = parts[0].trim();
            company = parts[1].trim();
          }

          if (currentExp) {
            experiences.push(currentExp);
          }

          currentExp = {
            title: title.slice(0, 80),
            company: company.slice(0, 80),
            description: '',
            isInternship: isIntern
          };
        } else if (currentExp) {
          const bullet = line.replace(/^[-•*]\s*/, '').trim();
          currentExp.description = currentExp.description
            ? `${currentExp.description} ${bullet}`
            : bullet;
        }
      }
    }

    if (currentExp) {
      experiences.push(currentExp);
    }

    return experiences.slice(0, 5).map((e) => ({
      ...e,
      description: e.description?.slice(0, 500) || undefined
    }));
  }

  /**
   * Extracts certifications from resume text.
   */
  public extractCertifications(text: string): ICertification[] {
    const certs: ICertification[] = [];
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);

    let inCertSection = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (/^(?:certifications|certificates|licenses & certifications|accreditations)\b/i.test(line)) {
        inCertSection = true;
        continue;
      }

      if (
        inCertSection &&
        /^(?:projects|experience|education|skills|interests|languages)\b/i.test(line)
      ) {
        break;
      }

      if (inCertSection) {
        const cleanLine = line.replace(/^[-•*]\s*/, '').trim();
        if (cleanLine.length > 3 && cleanLine.length < 120) {
          const yearMatch = cleanLine.match(/\b(20[0-3]\d)\b/);
          certs.push({
            name: cleanLine.replace(/\b(20[0-3]\d)\b/, '').trim(),
            year: yearMatch ? parseInt(yearMatch[1], 10) : undefined
          });
        }
      }
    }

    return certs.slice(0, 5);
  }

  /**
   * Suggests target engineering roles based on detected skill profile.
   */
  public extractTargetRoles(skills: string[], text: string): string[] {
    const roles = new Set<string>();
    const lowerText = text.toLowerCase();
    const skillsLower = skills.map((s) => s.toLowerCase());

    const hasFrontend = skillsLower.some((s) => ['react', 'vue', 'angular', 'javascript', 'typescript', 'next.js'].includes(s));
    const hasBackend = skillsLower.some((s) => ['python', 'node.js', 'java', 'go', 'express', 'django', 'fastapi', 'spring boot', 'sql', 'postgresql', 'mongodb'].includes(s));
    const hasDevOps = skillsLower.some((s) => ['docker', 'kubernetes', 'aws', 'gcp', 'azure', 'terraform', 'ci/cd'].includes(s));

    if (hasFrontend && hasBackend) {
      roles.add('Full Stack Engineer');
    }
    if (hasBackend) {
      roles.add('Backend Engineer');
    }
    if (hasFrontend) {
      roles.add('Frontend Engineer');
    }
    if (hasDevOps) {
      roles.add('DevOps Engineer');
    }

    if (lowerText.includes('data engineer') || lowerText.includes('machine learning')) {
      roles.add('Data / ML Engineer');
    }

    // Default fallback role if no specific cluster matched
    if (roles.size === 0) {
      roles.add('Software Engineer');
    }

    return Array.from(roles);
  }

  /**
   * Constructs the full structured profile draft without inventing missing fields.
   */
  public extractStructuredDraft(text: string): IExtractedDraft {
    const fullName = this.extractFullName(text);
    const { college, degree, graduationYear } = this.extractEducation(text);
    const skills = this.extractSkills(text);
    const projects = this.extractProjects(text);
    const workExperience = this.extractWorkExperience(text);
    const certifications = this.extractCertifications(text);
    const targetRoles = this.extractTargetRoles(skills, text);

    return {
      fullName,
      college,
      degree,
      graduationYear,
      skills,
      projects,
      workExperience,
      certifications,
      targetRoles,
      rawTextSnippet: text.slice(0, 1000),
      extractedAt: new Date()
    };
  }

  /**
   * Safely parses PDF buffer with resource limits and stores file on disk outside web root.
   */
  public async processResume(
    buffer: Buffer,
    originalName: string,
    explicitProfileYears: number = 0
  ): Promise<ExtractedResumeData> {
    // 1. Enforce Magic Bytes Check
    this.validatePdfMagicBytes(buffer);

    // 2. Parse text with page limit (max 100 pages) & safe error handling
    let parsedText = '';
    let parser: PDFParse | null = null;
    try {
      parser = new PDFParse({ data: buffer });

      // Enforce max page limit if metadata provides page count
      try {
        const info = await parser.getInfo();
        if (info && typeof info.total === 'number' && info.total > 100) {
          throw new BadRequestError('Resume PDF exceeds maximum allowed page count (max 100 pages)');
        }
      } catch (err: any) {
        if (err instanceof BadRequestError) {
          throw err;
        }
      }

      const textResult = await parser.getText();
      parsedText = textResult.text || '';
    } catch (err) {
      if (err instanceof BadRequestError) {
        throw err;
      }
      throw new BadRequestError('Failed to parse PDF document. Please verify the file is a valid, unencrypted PDF.');
    } finally {
      if (parser) {
        try {
          await parser.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
    }

    // Resource limit: Truncate oversized text to max 500,000 chars
    const safeText = parsedText.slice(0, 500000);

    // 3. Extract skills & compute deterministic experience flag & structured draft
    const extractedSkills = this.extractSkills(safeText);
    const isExperienced = this.deriveIsExperienced(safeText, explicitProfileYears);
    const draft = this.extractStructuredDraft(safeText);

    // 4. Save file to disk outside web root with randomized storage name
    const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);
    await fs.mkdir(uploadRoot, { recursive: true });

    const randomName = `${crypto.randomUUID()}.pdf`;
    const fullStoragePath = path.join(uploadRoot, randomName);

    await fs.writeFile(fullStoragePath, buffer);

    return {
      storagePath: fullStoragePath,
      filename: this.sanitizeFilename(originalName),
      sizeBytes: buffer.length,
      extractedSkills,
      isExperienced,
      uploadedAt: new Date(),
      draft
    };
  }

  /**
   * Safely removes prior resume file from storage.
   */
  public async removeFile(storagePath?: string): Promise<void> {
    if (!storagePath) return;
    try {
      await fs.unlink(storagePath);
    } catch {
      // File may already have been removed; ignore cleanup errors
    }
  }
}

export const resumeService = new ResumeService();
