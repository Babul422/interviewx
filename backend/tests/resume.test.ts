import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { googleAuthService } from '../src/services/googleAuth.service.js';
import { resumeService } from '../src/services/resume.service.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Profile } from '../src/models/Profile.js';

describe('Resume Processing & Skill Extraction Pipeline (/api/v1/profile/resume)', () => {
  let mongoServer: MongoMemoryServer;

  // Minimal valid PDF binary representation
  const validMinimalPdf = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length 120 >>\nstream\nBT /F1 12 Tf 72 712 Td (Experienced Software Engineer with 3 years of experience in Python, TypeScript, React, Docker and MongoDB.) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000214 00000 n \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n386\n%%EOF'
  );

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB({ uri });
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Session.deleteMany({});
    await Profile.deleteMany({});
    vi.restoreAllMocks();
  });

  async function createAuthenticatedSession(customEmail?: string) {
    const email = customEmail || 'resume.candidate@example.com';
    const configRes = await request(app).get('/api/v1/auth/config');
    const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

    vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
      googleId: `google-resume-${email}`,
      email,
      emailVerified: true,
      fullName: 'Resume Candidate',
      givenName: 'Resume'
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/google')
      .set('Cookie', [onetapCookie])
      .send({ credential: 'mock_token' });

    return {
      cookies: loginRes.headers['set-cookie'] as string[],
      csrfToken: loginRes.body.csrfToken as string,
      user: loginRes.body.user
    };
  }

  describe('POST /api/v1/profile/resume', () => {
    it('should reject unauthenticated upload attempt', async () => {
      const res = await request(app)
        .post('/api/v1/profile/resume')
        .attach('file', validMinimalPdf, 'resume.pdf');

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });

    it('should reject upload missing CSRF token', async () => {
      const { cookies } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .attach('file', validMinimalPdf, 'resume.pdf');

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    it('should reject upload when no file is attached', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('Missing required file');
    });

    it('should reject files exceeding the strict 2 MB limit', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      // Create synthetic 2.1 MB buffer
      const oversizedBuffer = Buffer.alloc(2.1 * 1024 * 1024, '%PDF-oversized');

      const res = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', oversizedBuffer, 'oversized.pdf');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('2 MB limit');
    });

    it('should reject non-PDF file lacking %PDF- magic bytes', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      const fakePdfBuffer = Buffer.from('<html><body>Fake disguised as PDF</body></html>');

      const res = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', fakePdfBuffer, 'malicious.pdf');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('validation failed');
    });

    it('should fail safely on malformed PDF without exposing internal stack traces', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      // Starts with %PDF- header but contains completely corrupt garbage data
      const corruptPdfBuffer = Buffer.from('%PDF-1.4\nCorrupt<<Garbage>>Stream\n%%EOF');

      const res = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', corruptPdfBuffer, 'corrupt.pdf');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('Failed to parse PDF document');
      // Verify no internal stack traces or server file paths exposed
      expect(res.body.stack).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('node_modules');
      expect(JSON.stringify(res.body)).not.toContain('/Users/');
    });

    it('should successfully upload valid PDF, extract skills, and compute isExperienced', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Mock pdf parser to return extracted skills text
      vi.spyOn(resumeService, 'processResume').mockResolvedValueOnce({
        storagePath: '/uploads/resumes/mock-uuid.pdf',
        filename: 'My_Clean_Resume.pdf',
        sizeBytes: validMinimalPdf.length,
        extractedSkills: ['Docker', 'MongoDB', 'Python', 'React', 'TypeScript'],
        isExperienced: true,
        uploadedAt: new Date()
      });

      const res = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', validMinimalPdf, 'My Clean Resume.pdf');

      expect(res.status).toBe(200);
      expect(res.body.filename).toBe('My_Clean_Resume.pdf');
      expect(res.body.isExperienced).toBe(true);
      expect(res.body.extractedSkills).toEqual(['Docker', 'MongoDB', 'Python', 'React', 'TypeScript']);

      // Confirm Profile model was updated
      const profile = await Profile.findOne({ userId: user.id });
      expect(profile).toBeDefined();
      expect(profile!.resume).toBeDefined();
      expect(profile!.resume!.extractedSkills).toContain('Python');
    });
  });

  describe('DELETE /api/v1/profile/resume & Ownership Isolation', () => {
    it('should allow candidate to delete their own uploaded resume', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Setup profile with existing resume
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          resume: {
            storagePath: '/tmp/test_delete_resume.pdf',
            filename: 'test.pdf',
            sizeBytes: 100,
            isExperienced: false,
            extractedSkills: [],
            uploadedAt: new Date()
          }
        },
        { upsert: true }
      );

      const deleteRes = await request(app)
        .delete('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);

      const profile = await Profile.findOne({ userId: user.id });
      expect(profile!.resume?.filename).toBeUndefined();
    });

    it('should guarantee that Candidate A cannot read or delete Candidate B resume', async () => {
      const candidateA = await createAuthenticatedSession('candidate.a@example.com');
      const candidateB = await createAuthenticatedSession('candidate.b@example.com');

      // Candidate B uploads / has a resume
      await Profile.findOneAndUpdate(
        { userId: candidateB.user.id },
        {
          userId: candidateB.user.id,
          experienceYears: 4,
          resume: {
            storagePath: '/uploads/resumes/candidate-b-secret.pdf',
            filename: 'candidate_b_resume.pdf',
            sizeBytes: 1024,
            isExperienced: true,
            extractedSkills: ['Java', 'Spring Boot'],
            uploadedAt: new Date()
          }
        },
        { upsert: true }
      );

      // Candidate A calls GET /api/v1/profile
      const aProfileRes = await request(app)
        .get('/api/v1/profile')
        .set('Cookie', candidateA.cookies);

      expect(aProfileRes.status).toBe(200);
      // Candidate A does NOT see Candidate B's resume
      expect(aProfileRes.body.resume?.filename).toBeUndefined();

      // Candidate A calls DELETE /api/v1/profile/resume
      const aDeleteRes = await request(app)
        .delete('/api/v1/profile/resume')
        .set('Cookie', candidateA.cookies)
        .set('X-CSRF-Token', candidateA.csrfToken);

      expect(aDeleteRes.status).toBe(200);

      // Verify Candidate B's resume remains completely intact
      const bProfileInDb = await Profile.findOne({ userId: candidateB.user.id });
      expect(bProfileInDb).toBeDefined();
      expect(bProfileInDb!.resume?.filename).toBe('candidate_b_resume.pdf');
      expect(bProfileInDb!.resume?.extractedSkills).toContain('Java');
    });
  });

  describe('Deterministic isExperienced & Skill Extraction Logic', () => {
    it('should accurately extract skills and compute experience flag for clear senior candidates', () => {
      const resumeText = `
        Senior Software Engineer with 4 years of experience.
        Proficient in Python, Go, Docker, Kubernetes, PostgreSQL and System Design.
      `;

      const skills = resumeService.extractSkills(resumeText);
      expect(skills).toContain('Python');
      expect(skills).toContain('Go');
      expect(skills).toContain('Docker');
      expect(skills).toContain('Kubernetes');
      expect(skills).toContain('PostgreSQL');
      expect(skills).toContain('System Design');

      const isExp = resumeService.deriveIsExperienced(resumeText, 0);
      expect(isExp).toBe(true);

      const studentText = 'Computer Science Student at University. Projects in Python and React.';
      const isStudentExp = resumeService.deriveIsExperienced(studentText, 0);
      expect(isStudentExp).toBe(false);
    });

    it('should NOT produce false positives on ambiguous seniority words', () => {
      // Test words like "lead", "staff", "leadership" in non-senior contexts
      const ambiguousText1 = 'Worked on lead generation pipelines and customer acquisition.';
      expect(resumeService.deriveIsExperienced(ambiguousText1, 0)).toBe(false);

      const ambiguousText2 = 'Attended leadership workshops and staffed the university information booth.';
      expect(resumeService.deriveIsExperienced(ambiguousText2, 0)).toBe(false);

      const ambiguousText3 = 'Assisted a senior student with their graduation project.';
      expect(resumeService.deriveIsExperienced(ambiguousText3, 0)).toBe(false);
    });
  });
});
