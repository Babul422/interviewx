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

  const user = await User.findOne({ email: 'alex.developer@example.com' });
  if (!user) throw new Error('User not found');

  const question = await Question.findOne({ slug: 'longest-substring-without-repeating-characters' });
  if (!question) throw new Error('Question not found');

  // Create an INTRODUCTION stage session
  const introSession = await InterviewSession.create({
    userId: user._id,
    roomName: `room_intro_${Date.now()}`,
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
    currentStage: 'introduction',
    stageTimestamps: {
      introductionStartedAt: new Date()
    },
    entitlementType: 'free_trial',
    entitlementStatus: 'reserved',
    reservationExpiresAt: new Date(Date.now() + 3600000)
  });

  const { sessionToken, csrfToken } = await sessionService.createSession(user._id);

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

  const page = await browser.newPage();
  await page.setViewport({ width: 1536, height: 960, deviceScaleFactor: 2 });

  await page.setCookie(
    { name: 'session_token', value: sessionToken, domain: 'localhost', path: '/' },
    { name: 'csrf_token', value: csrfToken, domain: 'localhost', path: '/' }
  );

  // Capture Introduction Stage
  console.log(`Navigating to intro stage: http://localhost:5173/interview/room/${introSession._id}...`);
  await page.goto(`http://localhost:5173/interview/room/${introSession._id}`, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 3000));

  const introScreenshot = path.join(ARTIFACT_DIR, 'theme_stage1_introduction_1536x960.png');
  await page.screenshot({ path: introScreenshot });
  console.log(`✓ Intro screenshot saved: ${introScreenshot}`);

  // Transition to coding & click "Run test cases"
  console.log('Transitioning to coding...');
  await page.evaluate(() => {
    // @ts-ignore
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find((b: any) => b.innerText.includes('Begin Live Coding') || b.innerText.includes('Start Coding'));
    if (btn) (btn as HTMLElement).click();
  });
  await new Promise((r) => setTimeout(r, 3000));

  // Click Run Test Cases
  console.log('Clicking "Run test cases"...');
  await page.evaluate(() => {
    // @ts-ignore
    const btns = Array.from(document.querySelectorAll('button'));
    const runBtn = btns.find((b: any) => b.innerText.includes('Run test cases'));
    if (runBtn) (runBtn as HTMLElement).click();
  });
  await new Promise((r) => setTimeout(r, 4000));

  const runResultsScreenshot = path.join(ARTIFACT_DIR, 'theme_desktop_with_run_results.png');
  await page.screenshot({ path: runResultsScreenshot });
  console.log(`✓ Run results screenshot saved: ${runResultsScreenshot}`);

  await browser.close();
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('Capture failed:', err);
  process.exit(1);
});
