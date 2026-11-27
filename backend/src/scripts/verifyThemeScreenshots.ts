import puppeteer from 'puppeteer-core';
import mongoose from 'mongoose';
import path from 'path';
import { User } from '../models/User.js';
import { Question } from '../models/Question.js';
import { InterviewSession } from '../models/InterviewSession.js';
import { sessionService } from '../services/session.service.js';

const ARTIFACT_DIR = '/Users/babulkumar/.gemini/antigravity/brain/5ee98950-8d24-40f6-bb8a-98efb6ed716e';

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect('mongodb://127.0.0.1:27017/ai_interview_platform');

  // 1. Ensure User
  let user = await User.findOne({ email: 'alex.developer@example.com' });
  if (!user) {
    user = await User.create({
      googleId: 'dev_alex_developer_id',
      email: 'alex.developer@example.com',
      fullName: 'Yogesh',
      credits: 10,
      freeInterviewStatus: 'available',
      phoneVerified: true,
      onboardingCompleted: true,
      countryCode: '+1',
      nationalNumber: '5550199'
    });
  } else {
    user.fullName = 'Yogesh';
    user.onboardingCompleted = true;
    user.phoneVerified = true;
    await user.save();
  }

  // 2. Find target question
  const question = await Question.findOne({ slug: 'longest-substring-without-repeating-characters' });
  if (!question) {
    throw new Error('Target question not found in database!');
  }

  // 3. Create fresh interview session in LIVE CODING stage
  const session = await InterviewSession.create({
    userId: user._id,
    roomName: `room_theme_${Date.now()}`,
    companyId: 'google',
    interviewMode: 'company',
    targetRole: 'backend',
    experienceLevel: 'mid',
    roundType: 'dsa',
    difficulty: 'medium',
    language: 'python',
    interviewerPersona: 'Samarth Rao',
    selectedQuestionIds: [question._id],
    currentQuestionIndex: 0,
    capSeconds: 1500,
    status: 'active',
    currentStage: 'live_coding',
    stageTimestamps: {
      introductionStartedAt: new Date(Date.now() - 600000),
      codingStartedAt: new Date(Date.now() - 597000)
    },
    entitlementType: 'free_trial',
    entitlementStatus: 'reserved',
    reservationExpiresAt: new Date(Date.now() + 3600000)
  });

  // 4. Create auth session tokens
  const { sessionToken, csrfToken } = await sessionService.createSession(user._id);

  // 5. Launch Chrome
  console.log('Launching Google Chrome via puppeteer-core...');
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    ]
  });

  // -------------------------------------------------------------
  // DESKTOP: 1536 × 960
  // -------------------------------------------------------------
  console.log('\n--- Capturing Desktop Viewport: 1536 × 960 ---');
  const desktopPage = await browser.newPage();
  await desktopPage.setViewport({ width: 1536, height: 960, deviceScaleFactor: 2 });

  await desktopPage.setCookie(
    { name: 'session_token', value: sessionToken, domain: 'localhost', path: '/' },
    { name: 'csrf_token', value: csrfToken, domain: 'localhost', path: '/' }
  );

  console.log(`Navigating to http://localhost:5173/interview/room/${session._id}...`);
  await desktopPage.goto(`http://localhost:5173/interview/room/${session._id}`, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 4000));

  const desktopScreenshot = path.join(ARTIFACT_DIR, 'theme_desktop_1536x960.png');
  await desktopPage.screenshot({ path: desktopScreenshot });
  console.log(`✓ Desktop screenshot saved: ${desktopScreenshot}`);

  // -------------------------------------------------------------
  // TABLET: 768 × 1024
  // -------------------------------------------------------------
  console.log('\n--- Capturing Tablet Viewport: 768 × 1024 ---');
  const tabletPage = await browser.newPage();
  await tabletPage.setViewport({ width: 768, height: 1024, deviceScaleFactor: 2 });

  await tabletPage.setCookie(
    { name: 'session_token', value: sessionToken, domain: 'localhost', path: '/' },
    { name: 'csrf_token', value: csrfToken, domain: 'localhost', path: '/' }
  );

  await tabletPage.goto(`http://localhost:5173/interview/room/${session._id}`, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 3000));

  const tabletScreenshot = path.join(ARTIFACT_DIR, 'theme_tablet_768x1024.png');
  await tabletPage.screenshot({ path: tabletScreenshot });
  console.log(`✓ Tablet screenshot saved: ${tabletScreenshot}`);

  // -------------------------------------------------------------
  // MOBILE: 390 × 844
  // -------------------------------------------------------------
  console.log('\n--- Capturing Mobile Viewport: 390 × 844 ---');
  const mobilePage = await browser.newPage();
  await mobilePage.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  await mobilePage.setCookie(
    { name: 'session_token', value: sessionToken, domain: 'localhost', path: '/' },
    { name: 'csrf_token', value: csrfToken, domain: 'localhost', path: '/' }
  );

  await mobilePage.goto(`http://localhost:5173/interview/room/${session._id}`, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 3000));

  const mobileScreenshot = path.join(ARTIFACT_DIR, 'theme_mobile_390x844.png');
  await mobilePage.screenshot({ path: mobileScreenshot });
  console.log(`✓ Mobile screenshot saved: ${mobileScreenshot}`);

  // Also capture mobile 'call' tab
  try {
    await mobilePage.evaluate(() => {
      // @ts-ignore
      const btns = Array.from(document.querySelectorAll('button'));
      const callBtn = btns.find((b: any) => b.innerText.includes('Call'));
      if (callBtn) (callBtn as HTMLElement).click();
    });
    await new Promise((r) => setTimeout(r, 1000));
    const mobileCallScreenshot = path.join(ARTIFACT_DIR, 'theme_mobile_call_tab_390x844.png');
    await mobilePage.screenshot({ path: mobileCallScreenshot });
    console.log(`✓ Mobile Call Tab screenshot saved: ${mobileCallScreenshot}`);
  } catch (err) {
    console.warn('Mobile call tab switch note:', err);
  }

  await browser.close();
  await mongoose.disconnect();
  console.log('\nAll viewport screenshots captured successfully!');
  process.exit(0);
}

run().catch((err) => {
  console.error('Screenshot verification failed:', err);
  process.exit(1);
});
