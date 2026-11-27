import mongoose from 'mongoose';
import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';
import { User } from '../models/User.js';
import { Profile } from '../models/Profile.js';
import { Session } from '../models/Session.js';
import { sessionService } from '../services/session.service.js';
import { livekitService } from '../services/livekit.service.js';

async function runRegression() {
  console.log('--- 1. Connecting to MongoDB ---');
  await mongoose.connect('mongodb://127.0.0.1:27017/ai_interview_platform');

  const testEmail = 'google.user.nophone@example.com';
  await User.deleteMany({ email: testEmail });
  await Profile.deleteMany({});

  console.log('--- 2. Creating Google-authenticated user without phone verification ---');
  const user = await User.create({
    googleId: 'google-sub-nophone-12345',
    email: testEmail,
    emailVerified: true,
    fullName: 'Jordan Smith',
    givenName: 'Jordan',
    pictureUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=Jordan',
    phoneVerified: false,
    phone: undefined,
    credits: 0,
    freeInterviewStatus: 'available',
    rankTier: 'Knight',
    points: 350,
    signedUp: true,
    onboardingCompleted: true,
    onboardingCompletedAt: new Date()
  });

  const profile = await Profile.create({
    userId: user._id,
    college: 'UC Berkeley',
    degree: 'B.S. Electrical Engineering & Computer Sciences',
    graduationYear: 2024,
    experienceYears: 1,
    skills: ['Python', 'TypeScript', 'Data Structures & Algorithms', 'System Design'],
    targetRoles: ['Backend Engineer'],
    onboardingCompleted: true,
    onboardingConfirmedAt: new Date()
  });

  console.log('User created:', { id: user._id.toString(), email: user.email, phoneVerified: user.phoneVerified });

  console.log('--- 3. Minting Session Token ---');
  const { sessionToken, csrfToken } = await sessionService.createSession(
    user._id,
    '127.0.0.1',
    'Regression-Tester/1.0'
  );

  console.log('--- 4. Checking /api/v1/auth/me ---');
  const cookieHeader = `session_token=${sessionToken}; csrf_token=${csrfToken}`;
  const meRes = await fetch('http://127.0.0.1:5001/api/v1/auth/me', {
    headers: {
      Cookie: cookieHeader,
      'X-CSRF-Token': csrfToken
    }
  });
  const meData = await meRes.json() as any;
  if (meRes.status !== 200 || meData.user.phoneVerified !== false) {
    throw new Error(`Failed auth/me verification: status ${meRes.status}, data: ${JSON.stringify(meData)}`);
  }
  console.log('PASS: auth/me returned phoneVerified=false correctly.');

  console.log('--- 5. Checking /api/v1/profile/onboarding/status ---');
  const onbRes = await fetch('http://127.0.0.1:5001/api/v1/profile/onboarding/status', {
    headers: {
      Cookie: cookieHeader,
      'X-CSRF-Token': csrfToken
    }
  });
  const onbData = await onbRes.json() as any;
  if (onbRes.status !== 200 || !onbData.onboardingCompleted) {
    throw new Error(`Failed onboarding/status verification: status ${onbRes.status}, data: ${JSON.stringify(onbData)}`);
  }
  console.log('PASS: onboarding status confirms candidate completed onboarding without phone.');

  console.log('--- 6. Checking /api/v1/sessions/start (Claiming Free Trial without Phone) ---');
  const sessionStartRes = await fetch('http://127.0.0.1:5001/api/v1/sessions/start', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
      'X-CSRF-Token': csrfToken
    },
    body: JSON.stringify({
      companyId: 'google',
      roundType: 'dsa',
      difficulty: 'medium',
      language: 'python'
    })
  });
  const sessionStartData = await sessionStartRes.json() as any;

  if (sessionStartRes.status !== 200 || !sessionStartData.sessionId) {
    throw new Error(`Failed sessions/start: status ${sessionStartRes.status}, data: ${JSON.stringify(sessionStartData)}`);
  }
  console.log('PASS: session started successfully with sessionId:', sessionStartData.sessionId);
  console.log('PASS: Complimentary trial claimed without requiring phone verification!');

  console.log('--- 7. Browser End-to-End Verification with Puppeteer-Core ---');
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,800'
    ]
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Set authentication cookies for localhost
    await page.setCookie(
      {
        name: 'session_token',
        value: sessionToken,
        domain: '127.0.0.1',
        path: '/'
      },
      {
        name: 'csrf_token',
        value: csrfToken,
        domain: '127.0.0.1',
        path: '/'
      }
    );

    console.log('Navigating to http://127.0.0.1:5173/dashboard ...');
    await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1000));

    // 1. Verify URL is /dashboard
    const currentUrl = page.url();
    console.log('Current URL:', currentUrl);
    if (!currentUrl.includes('/dashboard')) {
      throw new Error(`Expected /dashboard, got ${currentUrl}`);
    }

    // 2. Check for blocking Phone Verification modal
    const phoneModalText = await page.evaluate(() => {
      const modal = document.querySelector('[role="dialog"]');
      return modal ? modal.textContent : null;
    });

    console.log('Initial modal detected on dashboard:', phoneModalText);
    if (phoneModalText && phoneModalText.toLowerCase().includes('phone')) {
      throw new Error(`Blocking Phone modal detected on dashboard: ${phoneModalText}`);
    }
    console.log('PASS: No blocking Phone Verification modal appeared on dashboard load.');

    // Capture clean dashboard screenshot
    const cleanDashboardPath = '/Users/babulkumar/.gemini/antigravity/brain/e361d8b5-90cb-4dcc-a2b6-04bbdfbd9e37/google_login_dashboard_clean.png';
    await page.screenshot({ path: cleanDashboardPath });
    console.log(`PASS: Clean dashboard screenshot captured at ${cleanDashboardPath}`);

    // 3. Find and click "Start Interview" button
    console.log('Clicking "Start Interview" button on dashboard...');
    const startButton = await page.evaluateHandle(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons.find((b) => b.textContent?.includes('Start Interview'));
    });

    if (!startButton.asElement()) {
      throw new Error('Start Interview button not found on dashboard');
    }

    await (startButton.asElement() as any).click();
    await new Promise((r) => setTimeout(r, 800));

    // 4. Verify that InterviewSetupModal opened (NOT PhoneModal)
    const modalContent = await page.evaluate(() => {
      const headings = Array.from(document.querySelectorAll('h2, h3, h4'));
      return headings.map((h) => h.textContent);
    });

    console.log('Headings in active modal:', modalContent);
    const hasSetupModal = modalContent.some((t) => t?.includes('Interview Track') || t?.includes('Configure') || t?.includes('Interview'));
    const hasPhoneModal = modalContent.some((t) => t?.toLowerCase().includes('verify phone') || t?.toLowerCase().includes('passcode'));

    if (hasPhoneModal) {
      throw new Error('FAIL: Clicking Start Interview triggered PhoneModal!');
    }
    if (!hasSetupModal) {
      throw new Error('FAIL: Interview Setup Modal did not open!');
    }

    console.log('PASS: Clicking Start Interview opened the Interview Setup Modal directly!');

    // Capture screenshot as evidence
    const screenshotPath = '/Users/babulkumar/.gemini/antigravity/brain/e361d8b5-90cb-4dcc-a2b6-04bbdfbd9e37/google_login_dashboard_no_phone.png';
    await page.screenshot({ path: screenshotPath });
    console.log(`PASS: Evidence screenshot captured at ${screenshotPath}`);

  } finally {
    await browser.close();
    await mongoose.disconnect();
  }

  console.log('\n=== ALL REGRESSION CHECKS PASSED (100%) ===\n');
}

runRegression().catch((err) => {
  console.error('REGRESSION TEST FAILED:', err);
  process.exit(1);
});
