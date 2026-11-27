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

describe('Candidate Onboarding & Resume Verification Pipeline (/api/v1/profile/onboarding)', () => {
  let mongoServer: MongoMemoryServer;

  // Minimal valid PDF binary representation
  const validMinimalPdf = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length 120 >>\nstream\nBT /F1 12 Tf 72 712 Td (Johnathan Doe\nStanford University\nB.Tech in Computer Science 2024\nExperience\nSoftware Engineer Intern at Acme Corp\n• Built microservices using TypeScript, Node.js and MongoDB.\nProjects\nAI Mock Interview Studio\n• Real-time WebRTC audio app using React, Python and Docker.\nSkills\nPython, TypeScript, React, Docker, MongoDB, System Design) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000214 00000 n \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n386\n%%EOF'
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
    const email = customEmail || 'new.candidate@example.com';
    const configRes = await request(app).get('/api/v1/auth/config');
    const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

    vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
      googleId: `google-user-${email}`,
      email,
      emailVerified: true,
      fullName: 'New Candidate',
      givenName: 'Candidate'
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

  describe('GET /api/v1/profile/onboarding/status', () => {
    it('should report onboardingCompleted: false and hasResume: false for brand-new candidate', async () => {
      const { cookies } = await createAuthenticatedSession();

      const res = await request(app)
        .get('/api/v1/profile/onboarding/status')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.onboardingCompleted).toBe(false);
      expect(res.body.hasResume).toBe(false);
      expect(res.body.confirmedAt).toBeUndefined();
    });

    it('should report onboardingCompleted: true for existing completed candidate', async () => {
      const { cookies, user } = await createAuthenticatedSession('completed.candidate@example.com');

      // Mark candidate as completed in DB
      await User.findByIdAndUpdate(user.id, {
        onboardingCompleted: true,
        onboardingCompletedAt: new Date()
      });
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          onboardingCompleted: true,
          onboardingConfirmedAt: new Date(),
          resume: { filename: 'existing.pdf', storagePath: '/tmp/existing.pdf', sizeBytes: 1000, isExperienced: true, extractedSkills: ['Python'], uploadedAt: new Date() }
        },
        { upsert: true }
      );

      const res = await request(app)
        .get('/api/v1/profile/onboarding/status')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.onboardingCompleted).toBe(true);
      expect(res.body.hasResume).toBe(true);
      expect(res.body.confirmedAt).toBeDefined();
    });
  });

  describe('Structured Resume Extraction on Upload', () => {
    it('should extract structured information into draft without inventing missing fields', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Mock processResume to return rich structured draft
      vi.spyOn(resumeService, 'processResume').mockResolvedValueOnce({
        storagePath: '/uploads/resumes/mock-uuid-rich.pdf',
        filename: 'Johnathan_Doe_Resume.pdf',
        sizeBytes: validMinimalPdf.length,
        extractedSkills: ['Docker', 'MongoDB', 'Node.js', 'Python', 'React', 'TypeScript'],
        isExperienced: false,
        uploadedAt: new Date(),
        draft: {
          fullName: 'Johnathan Doe',
          college: 'Stanford University',
          degree: 'B.Tech in Computer Science',
          graduationYear: 2024,
          skills: ['Docker', 'MongoDB', 'Node.js', 'Python', 'React', 'TypeScript'],
          projects: [
            {
              title: 'AI Mock Interview Studio',
              description: 'Real-time WebRTC audio app using React, Python and Docker.',
              techStack: ['Docker', 'Python', 'React']
            }
          ],
          workExperience: [
            {
              title: 'Software Engineer Intern',
              company: 'Acme Corp',
              description: 'Built microservices using TypeScript, Node.js and MongoDB.',
              isInternship: true
            }
          ],
          certifications: [],
          targetRoles: ['Full Stack Engineer', 'Backend Engineer'],
          extractedAt: new Date()
        }
      });

      const uploadRes = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', validMinimalPdf, 'Johnathan_Doe_Resume.pdf');

      expect(uploadRes.status).toBe(200);
      expect(uploadRes.body.filename).toBe('Johnathan_Doe_Resume.pdf');
      expect(uploadRes.body.draft).toBeDefined();
      expect(uploadRes.body.draft.fullName).toBe('Johnathan Doe');
      expect(uploadRes.body.draft.college).toBe('Stanford University');
      expect(uploadRes.body.draft.graduationYear).toBe(2024);
      expect(uploadRes.body.draft.workExperience).toHaveLength(1);
      expect(uploadRes.body.draft.workExperience[0].isInternship).toBe(true);

      // Verify draft is persisted on Profile document
      const profile = await Profile.findOne({ userId: user.id });
      expect(profile!.extractedDraft).toBeDefined();
      expect(profile!.extractedDraft!.fullName).toBe('Johnathan Doe');
    });

    it('should safely preserve unknown fields as null or empty when resume lacks them', () => {
      const minimalText = 'Python developer with experience in Django.';
      const draft = resumeService.extractStructuredDraft(minimalText);

      expect(draft.skills).toContain('Python');
      expect(draft.skills).toContain('Django');
      expect(draft.college).toBeUndefined();
      expect(draft.degree).toBeUndefined();
      expect(draft.graduationYear).toBeUndefined();
      expect(draft.projects).toEqual([]);
      expect(draft.workExperience).toEqual([]);
      expect(draft.certifications).toEqual([]);
    });
  });

  describe('POST /api/v1/profile/onboarding/confirm', () => {
    it('should reject confirmation when candidate has not uploaded a resume', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/profile/onboarding/confirm')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          fullName: 'Johnathan Doe',
          college: 'Stanford University',
          degree: 'B.Tech CS',
          graduationYear: 2024,
          experienceYears: 1,
          skills: ['Python', 'TypeScript'],
          targetRoles: ['Backend Engineer']
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('Mandatory resume upload');
    });

    it('should reject confirmation when targetRoles is empty', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Seed resume in profile
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          resume: { filename: 'valid.pdf', storagePath: '/tmp/valid.pdf', sizeBytes: 1000, isExperienced: false, extractedSkills: [], uploadedAt: new Date() }
        },
        { upsert: true }
      );

      const res = await request(app)
        .post('/api/v1/profile/onboarding/confirm')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          fullName: 'Johnathan Doe',
          college: 'Stanford University',
          skills: ['Python'],
          targetRoles: [] // Invalid: must have at least 1 role
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    it('should successfully confirm profile, set timestamps, and unlock onboarding', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // 1. Seed resume
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          resume: { filename: 'valid.pdf', storagePath: '/tmp/valid.pdf', sizeBytes: 1000, isExperienced: false, extractedSkills: ['Python'], uploadedAt: new Date() }
        },
        { upsert: true }
      );

      // 2. Confirm candidate profile
      const confirmRes = await request(app)
        .post('/api/v1/profile/onboarding/confirm')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          fullName: 'Confirmed Name',
          college: 'MIT',
          degree: 'BS in Computer Science',
          graduationYear: 2025,
          experienceYears: 2,
          skills: ['Python', 'Go', 'Docker', 'Kubernetes'],
          workExperience: [
            {
              title: 'Backend Engineer',
              company: 'Stripe',
              duration: '1 yr',
              description: 'Payment API development',
              isInternship: false
            }
          ],
          projects: [
            {
              title: 'Distributed KV Store',
              description: 'Raft consensus implementation in Go',
              techStack: ['Go', 'Raft']
            }
          ],
          certifications: [{ name: 'AWS Certified Solutions Architect', year: 2024 }],
          targetRoles: ['Backend Engineer', 'Systems Engineer']
        });

      expect(confirmRes.status).toBe(200);
      expect(confirmRes.body.success).toBe(true);
      expect(confirmRes.body.onboardingCompleted).toBe(true);
      expect(confirmRes.body.confirmedAt).toBeDefined();

      // 3. Verify in database: User and Profile are updated
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.fullName).toBe('Confirmed Name');
      expect(updatedUser!.onboardingCompleted).toBe(true);
      expect(updatedUser!.onboardingCompletedAt).toBeDefined();

      const updatedProfile = await Profile.findOne({ userId: user.id });
      expect(updatedProfile!.onboardingCompleted).toBe(true);
      expect(updatedProfile!.onboardingConfirmedAt).toBeDefined();
      expect(updatedProfile!.college).toBe('MIT');
      expect(updatedProfile!.skills).toEqual(['Python', 'Go', 'Docker', 'Kubernetes']);
      expect(updatedProfile!.workExperience[0].company).toBe('Stripe');
      expect(updatedProfile!.projects[0].title).toBe('Distributed KV Store');

      // 4. Verify fast status check endpoint reflects completion
      const statusRes = await request(app)
        .get('/api/v1/profile/onboarding/status')
        .set('Cookie', cookies);

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.onboardingCompleted).toBe(true);
      expect(statusRes.body.hasResume).toBe(true);
    });
  });

  describe('Resume Replacement & Candidate Profile Editing', () => {
    it('should replace resume and update draft without silently clearing confirmed candidate fields', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // 1. Initial confirmed state
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          college: 'University of Michigan',
          degree: 'B.S.',
          graduationYear: 2023,
          experienceYears: 1,
          skills: ['Python', 'SQL'],
          targetRoles: ['Backend Engineer'],
          onboardingCompleted: true,
          onboardingConfirmedAt: new Date(),
          resume: {
            filename: 'first_resume.pdf',
            storagePath: '/tmp/first_resume.pdf',
            sizeBytes: 500,
            isExperienced: false,
            extractedSkills: ['Python'],
            uploadedAt: new Date()
          }
        },
        { upsert: true }
      );

      // Mock removal of old file and saving of new file
      const removeSpy = vi.spyOn(resumeService, 'removeFile').mockResolvedValue();
      vi.spyOn(resumeService, 'processResume').mockResolvedValueOnce({
        storagePath: '/tmp/second_resume.pdf',
        filename: 'second_resume.pdf',
        sizeBytes: 800,
        extractedSkills: ['Python', 'TypeScript', 'Docker'],
        isExperienced: true,
        uploadedAt: new Date(),
        draft: {
          skills: ['Python', 'TypeScript', 'Docker'],
          projects: [],
          workExperience: [],
          certifications: [],
          targetRoles: ['Full Stack Engineer'],
          extractedAt: new Date()
        }
      });

      // 2. Upload replacement resume
      const replaceRes = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', validMinimalPdf, 'second_resume.pdf');

      expect(replaceRes.status).toBe(200);
      expect(replaceRes.body.filename).toBe('second_resume.pdf');
      expect(removeSpy).toHaveBeenCalledWith('/tmp/first_resume.pdf');

      // 3. Confirm profile fields (e.g. college, degree) were NOT wiped out by replacement
      const profile = await Profile.findOne({ userId: user.id });
      expect(profile!.college).toBe('University of Michigan');
      expect(profile!.degree).toBe('B.S.');
      expect(profile!.graduationYear).toBe(2023);
      expect(profile!.resume?.filename).toBe('second_resume.pdf');
    });

    it('should allow profile editing via PUT /api/v1/profile without resetting onboarding status', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Profile completed onboarding
      await User.findByIdAndUpdate(user.id, { onboardingCompleted: true });
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          college: 'Old College',
          experienceYears: 1,
          targetRoles: ['Frontend Engineer'],
          onboardingCompleted: true
        },
        { upsert: true }
      );

      const putRes = await request(app)
        .put('/api/v1/profile')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          college: 'New University',
          skills: ['React', 'Next.js', 'Tailwind CSS'],
          targetRoles: ['Senior Frontend Engineer']
        });

      expect(putRes.status).toBe(200);
      expect(putRes.body.college).toBe('New University');
      expect(putRes.body.skills).toContain('Tailwind CSS');
      expect(putRes.body.onboardingCompleted).toBe(true);

      // Verify in DB
      const profile = await Profile.findOne({ userId: user.id });
      expect(profile!.college).toBe('New University');
      expect(profile!.onboardingCompleted).toBe(true);
    });

    it('should NOT delete existing resume file if new upload fails validation', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Seed existing resume
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          resume: {
            filename: 'precious_existing_resume.pdf',
            storagePath: '/tmp/precious_existing_resume.pdf',
            sizeBytes: 1000,
            isExperienced: false,
            extractedSkills: ['Python'],
            uploadedAt: new Date()
          }
        },
        { upsert: true }
      );

      const removeSpy = vi.spyOn(resumeService, 'removeFile');

      // Attempt to upload invalid non-PDF file
      const fakePdfBuffer = Buffer.from('<html>Not a PDF</html>');
      const failRes = await request(app)
        .post('/api/v1/profile/resume')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .attach('file', fakePdfBuffer, 'bad.pdf');

      expect(failRes.status).toBe(400);

      // Verify that the existing file was NOT unlinked
      expect(removeSpy).not.toHaveBeenCalledWith('/tmp/precious_existing_resume.pdf');

      // Verify existing resume in DB remains completely unchanged
      const profile = await Profile.findOne({ userId: user.id });
      expect(profile!.resume?.filename).toBe('precious_existing_resume.pdf');
    });

    it('should preserve confirmed skills and education when candidate deletes their resume', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          college: 'Stanford University',
          degree: 'B.Tech Computer Science',
          graduationYear: 2024,
          skills: ['Python', 'Docker', 'Go'],
          projects: [{ title: 'Raft Engine', description: 'Consensus engine', techStack: ['Go'] }],
          workExperience: [{ title: 'Intern', company: 'Google', isInternship: true }],
          onboardingCompleted: true,
          resume: {
            filename: 'delete_me.pdf',
            storagePath: '/tmp/delete_me.pdf',
            sizeBytes: 200,
            isExperienced: false,
            extractedSkills: ['Python'],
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
      // Resume is removed
      expect(profile!.resume?.filename).toBeUndefined();
      // Confirmed candidate data is preserved
      expect(profile!.college).toBe('Stanford University');
      expect(profile!.degree).toBe('B.Tech Computer Science');
      expect(profile!.skills).toEqual(['Python', 'Docker', 'Go']);
      expect(profile!.projects[0].title).toBe('Raft Engine');
      expect(profile!.workExperience[0].company).toBe('Google');
      expect(profile!.onboardingCompleted).toBe(true);
    });
  });

  describe('Backend Onboarding Enforcement on Session Creation', () => {
    it('should reject POST /api/v1/sessions/start with 403 Forbidden for incomplete candidates', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession('unboarded@example.com');

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(res.body.message).toContain('onboarding and resume verification must be completed');
    });

    it('should allow POST /api/v1/sessions/start for candidates with completed onboarding', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession('onboarded@example.com');

      // Complete onboarding and verify phone
      await User.findByIdAndUpdate(user.id, {
        onboardingCompleted: true,
        phone: '+15551234567',
        phoneVerified: true,
        freeInterviewStatus: 'available'
      });
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          onboardingCompleted: true,
          skills: ['Python'],
          targetRoles: ['Backend Engineer'],
          resume: { filename: 'valid.pdf', storagePath: '/tmp/valid.pdf', sizeBytes: 1000, isExperienced: true, extractedSkills: ['Python'], uploadedAt: new Date() }
        },
        { upsert: true }
      );

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.sessionId).toBeDefined();
      expect(res.body.webrtc).toBeDefined();
    });
  });

  describe('User/Profile Consistency & Rollback Safety', () => {
    it('should rollback profile onboardingCompleted flag if user update fails', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession('rollback@example.com');

      // Seed resume
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          resume: { filename: 'test.pdf', storagePath: '/tmp/test.pdf', sizeBytes: 500, isExperienced: false, extractedSkills: [], uploadedAt: new Date() }
        },
        { upsert: true }
      );

      // Force User.save() to fail
      vi.spyOn(User.prototype, 'save').mockRejectedValueOnce(new Error('Simulated DB network failure'));

      const res = await request(app)
        .post('/api/v1/profile/onboarding/confirm')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          fullName: 'Rollback Candidate',
          college: 'Test College',
          skills: ['Python'],
          targetRoles: ['Backend Engineer']
        });

      expect(res.status).toBe(500);

      // Verify profile rolled back onboardingCompleted to false
      const profile = await Profile.findOne({ userId: user.id });
      expect(profile!.onboardingCompleted).toBe(false);
      expect(profile!.onboardingConfirmedAt).toBeUndefined();

      // Verify user document was not marked completed
      const userInDb = await User.findById(user.id);
      expect(userInDb!.onboardingCompleted).toBe(false);
    });
  });

  describe('Skill Provenance Separation in S2S Context', () => {
    it('should separate raw resume-extracted skills, candidate-confirmed skills, and verified skills', async () => {
      const { user } = await createAuthenticatedSession('provenance@example.com');

      // Seed profile with distinct categories:
      // - resume extracted: Python, TypeScript
      // - candidate confirmed/declared: Python, TypeScript, Rust, Docker
      // - independently evaluated/verified: Python (score 85), Algorithms (score 90)
      await Profile.findOneAndUpdate(
        { userId: user.id },
        {
          userId: user.id,
          skills: ['Python', 'TypeScript', 'Rust', 'Docker'],
          targetRoles: ['Systems Engineer'],
          resume: {
            filename: 'provenance.pdf',
            storagePath: '/tmp/provenance.pdf',
            sizeBytes: 1000,
            isExperienced: true,
            extractedSkills: ['Python', 'TypeScript'],
            uploadedAt: new Date()
          },
          skillsProgress: [
            { name: 'Python', score: 85, tier: 'advanced' },
            { name: 'Algorithms', score: 90, tier: 'verified' },
            { name: 'Rust', score: 40, tier: 'beginner' }
          ],
          onboardingCompleted: true
        },
        { upsert: true }
      );

      // Create an active session
      const { InterviewSession } = await import('../src/models/InterviewSession.js');
      const session = await InterviewSession.create({
        userId: user.id,
        roomName: 'room_provenance_test',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        reservationExpiresAt: new Date(Date.now() + 35 * 60 * 1000),
        transcriptConsent: true,
        transcriptConsentAt: new Date()
      });

      // Internal S2S service call with HMAC / internal secret
      const { env } = await import('../src/config/env.js');
      const s2sRes = await request(app)
        .get(`/api/v1/internal/sessions/${session._id}/context`)
        .set('x-internal-secret', env.INTERNAL_SERVICE_SECRET || 'development_internal_shared_secret')
        .set('x-internal-timestamp', Date.now().toString())
        .set('x-internal-nonce', 'test-nonce-provenance-123');

      expect(s2sRes.status).toBe(200);
      expect(s2sRes.body.candidate).toBeDefined();

      // Verify category 1: raw resume extracted skills
      expect(s2sRes.body.candidate.resumeExtractedSkills).toEqual(['Python', 'TypeScript']);

      // Verify category 2: candidate declared/confirmed skills
      expect(s2sRes.body.candidate.declaredSkills).toEqual(['Python', 'TypeScript', 'Rust', 'Docker']);

      // Verify category 3: independently evaluated skills (score >= 80)
      expect(s2sRes.body.candidate.independentlyVerifiedSkills).toContain('Python');
      expect(s2sRes.body.candidate.independentlyVerifiedSkills).toContain('Algorithms');
      expect(s2sRes.body.candidate.independentlyVerifiedSkills).not.toContain('Rust');
    });
  });
});
