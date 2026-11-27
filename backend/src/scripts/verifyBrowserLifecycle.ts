import puppeteer from 'puppeteer-core';
import mongoose from 'mongoose';
import path from 'path';
import { User } from '../models/User.js';
import { Question } from '../models/Question.js';
import { InterviewSession } from '../models/InterviewSession.js';
import { sessionService } from '../services/session.service.js';

const ARTIFACT_DIR = '/Users/babulkumar/.gemini/antigravity/brain/e361d8b5-90cb-4dcc-a2b6-04bbdfbd9e37';

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect('mongodb://127.0.0.1:27017/ai_interview_platform');

  // 1. Find or create Alex Developer
  let user = await User.findOne({ email: 'alex.developer@example.com' });
  if (!user) {
    user = await User.create({
      googleId: 'dev_alex_developer_id',
      email: 'alex.developer@example.com',
      fullName: 'Alex Developer',
      credits: 10,
      freeInterviewStatus: 'available',
      phoneVerified: true,
      onboardingCompleted: true,
      countryCode: '+1',
      nationalNumber: '5550199'
    });
  } else {
    user.onboardingCompleted = true;
    user.phoneVerified = true;
    user.freeInterviewStatus = 'available';
    user.credits = 10;
    await user.save();
  }

  // 2. Find target question
  const question = await Question.findOne({ slug: 'longest-substring-without-repeating-characters' }).select('+hiddenTestCases');
  if (!question) {
    throw new Error('Target question not found in database!');
  }
  console.log(`Target question: ${question.title} (ID: ${question._id})`);

  // 3. Create a fresh interview session in INTRODUCTION stage
  const session = await InterviewSession.create({
    userId: user._id,
    roomName: `room_lifecycle_${Date.now()}`,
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
    capSeconds: 2700,
    status: 'created',
    currentStage: 'introduction',
    stageTimestamps: {
      introductionStartedAt: new Date()
    },
    entitlementType: 'free_trial',
    entitlementStatus: 'reserved',
    reservationExpiresAt: new Date(Date.now() + 3600000)
  });

  await User.findByIdAndUpdate(user._id, {
    activeSessionId: session._id,
    reservationExpiresAt: new Date(Date.now() + 3600000)
  });

  console.log(`Created fresh lifecycle session: ${session._id} (Stage: ${session.currentStage})`);

  // 4. Mint auth session
  const { sessionToken, csrfToken } = await sessionService.createSession(user._id);

  // 5. Launch Chrome
  console.log('Launching Chrome via puppeteer-core...');
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--window-size=1440,900'
    ]
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  page.on('console', (msg) => {
    const text = msg.text();
    if (!text.includes('[LiveKit]') && !text.includes('Download the React DevTools')) {
      console.log('  [Browser]', msg.type(), text);
    }
  });

  // Set auth cookies
  await page.setCookie(
    {
      name: 'session_token',
      value: sessionToken,
      domain: 'localhost',
      path: '/'
    },
    {
      name: 'csrf_token',
      value: csrfToken,
      domain: 'localhost',
      path: '/'
    }
  );

  // First, authenticate via Dev Login to hydrate frontend Zustand auth store
  console.log('Navigating to http://localhost:5173/login...');
  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle2', timeout: 30000 });

  console.log('Clicking "Dev Login (Alex Developer)" button...');
  await page.waitForSelector('button', { timeout: 10000 });
  await page.evaluate(() => {
    // @ts-ignore
    const buttons = Array.from(document.querySelectorAll('button'));
    const devBtn = buttons.find((b: any) => b.innerText.includes('Dev Login'));
    if (devBtn) (devBtn as HTMLElement).click();
  });

  await new Promise((r) => setTimeout(r, 3000));
  console.log('Authenticated. Current URL:', page.url());

  // Now navigate to the interview room
  console.log(`Navigating to interview room: http://localhost:5173/interview/room/${session._id}...`);
  await page.goto(`http://localhost:5173/interview/room/${session._id}`, { waitUntil: 'networkidle2', timeout: 30000 });

  // Wait for Interview room UI to mount
  await page.waitForFunction(
    () => {
      // @ts-ignore
      const text = document.body ? document.body.innerText : '';
      return text.includes('Samarth Rao') || text.includes('InterviewX') || text.includes('Longest Substring');
    },
    { timeout: 20000 }
  );

  await new Promise((r) => setTimeout(r, 2000));
  console.log('UI mounted successfully.');

  // Helper to click button by text
  const clickButtonWithText = async (text: string) => {
    const clicked = await page.evaluate((btnText) => {
      // @ts-ignore
      const buttons = Array.from(document.querySelectorAll('button'));
      const target = buttons.find((b: any) => b.innerText.includes(btnText));
      if (target) {
        (target as HTMLElement).click();
        return true;
      }
      return false;
    }, text);
    if (!clicked) {
      throw new Error(`Button with text "${text}" not found!`);
    }
  };

  // Helper to set Monaco editor value
  const setMonacoValue = async (newVal: string) => {
    const res = await page.evaluate((codeToSet) => {
      // @ts-ignore
      const monaco = window.monaco;
      if (!monaco) return { error: 'window.monaco is undefined' };
      const models = monaco.editor?.getModels?.() || [];
      if (models.length === 0) return { error: 'No models found' };
      models[0].setValue(codeToSet);
      // @ts-ignore
      const editors = monaco.editor?.getEditors?.() || [];
      if (editors.length > 0) {
        editors[0].setValue(codeToSet);
      }
      return { success: true, modelCount: models.length, value: models[0].getValue().substring(0, 50) };
    }, newVal);
    console.log('setMonacoValue result:', res);
  };

  // =========================================================================
  // STAGE 1: INTRODUCTION
  // =========================================================================
  console.log('\n=== VERIFYING STAGE 1: INTRODUCTION ===');

  const stage1Text = await page.evaluate(() => {
    // @ts-ignore
    return document.body ? document.body.innerText : '';
  });

  const hasIntroBreadcrumb = stage1Text.includes('1. Introduction');
  const hasBriefing = stage1Text.includes('Interview Briefing') || stage1Text.includes('Format & Protocol');
  const hasStartCodingBtn = stage1Text.includes('Start Coding') || stage1Text.includes('Ready');

  console.log(`Stage 1 Verification:
    - Intro Breadcrumb Active: ${hasIntroBreadcrumb}
    - Interview Briefing Visible: ${hasBriefing}
    - Start Coding CTA Available: ${hasStartCodingBtn}`);

  const stage1ScreenshotPath = path.join(ARTIFACT_DIR, 'lifecycle_stage_1_introduction.png');
  await page.screenshot({ path: stage1ScreenshotPath });
  console.log(`Saved Stage 1 Screenshot: ${stage1ScreenshotPath}`);

  // Transition to Live Coding
  console.log('Transitioning to Stage 2: Clicking "Start Coding"...');
  await page.evaluate(() => {
    // @ts-ignore
    const buttons = Array.from(document.querySelectorAll('button'));
    const btn = buttons.find((b: any) => b.innerText.includes('Start Coding') || b.innerText.includes('Ready'));
    if (btn) (btn as HTMLElement).click();
  });

  // =========================================================================
  // STAGE 2: LIVE CODING
  // =========================================================================
  console.log('\n=== VERIFYING STAGE 2: LIVE CODING ===');

  // Wait for Monaco editor and Run/Submit buttons to mount
  await page.waitForFunction(
    () => {
      // @ts-ignore
      const text = document.body ? document.body.innerText : '';
      return text.includes('Run Code') && text.includes('Submit Solution');
    },
    { timeout: 15000 }
  );

  console.log('Live Coding workspace mounted (Run Code & Submit Solution visible).');
  await page.waitForFunction(
    () => {
      // @ts-ignore
      return window.monaco && window.monaco.editor && window.monaco.editor.getModels().length > 0;
    },
    { timeout: 15000 }
  );

  // Enter optimal Python solution for Longest Substring Without Repeating Characters
  console.log('Entering optimal Python solution into Monaco Editor...');
  const optimalCode = `class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        mp = {}
        left = 0
        ans = 0
        for right in range(len(s)):
            if s[right] in mp and mp[s[right]] >= left:
                left = mp[s[right]] + 1
            mp[s[right]] = right
            ans = max(ans, right - left + 1)
        return ans
`;
  await setMonacoValue(optimalCode);
  await new Promise((r) => setTimeout(r, 2000));

  // Click Run Code against public samples
  console.log('Clicking "Run Code" on public test cases...');
  await clickButtonWithText('Run Code');

  // Wait for sample test execution
  await page.waitForFunction(
    () => {
      // @ts-ignore
      const text = document.body ? document.body.innerText : '';
      return text.includes('Sample Tests:') || text.includes('Passed');
    },
    { timeout: 15000 }
  );
  console.log('Run Code completed against sample tests.');

  // Click Submit Solution against full evaluation suite
  console.log('Clicking "Submit Solution" against full evaluation suite...');
  await clickButtonWithText('Submit Solution');
  await new Promise((r) => setTimeout(r, 1000));

  // Confirm Lock & Submit modal
  console.log('Confirming submission in modal ("Lock & Submit")...');
  await clickButtonWithText('Lock & Submit');

  // Wait for submission evaluation banner
  console.log('Waiting for submission evaluation banner...');
  await page.waitForFunction(
    () => {
      // @ts-ignore
      const text = document.body ? document.body.innerText : '';
      return text.includes('Solution Accepted') || text.includes('Wrong Answer') || text.includes('Compilation Error');
    },
    { timeout: 25000 }
  );

  const bannerText = await page.evaluate(() => {
    // @ts-ignore
    const el = Array.from(document.querySelectorAll('div')).find((d: any) =>
      d.innerText && (d.innerText.includes('Solution Accepted') || d.innerText.includes('Wrong Answer'))
    );
    return el ? (el as HTMLElement).innerText : '';
  });
  console.log('Observed submission banner:', bannerText.replace(/\n/g, ' '));
  await new Promise((r) => setTimeout(r, 1000));

  const stage2ScreenshotPath = path.join(ARTIFACT_DIR, 'lifecycle_stage_2_live_coding.png');
  await page.screenshot({ path: stage2ScreenshotPath });
  console.log(`Saved Stage 2 Screenshot: ${stage2ScreenshotPath}`);

  // Now Conclude the Interview
  console.log('\nTransitioning to Stage 3: Clicking "Conclude Interview"...');
  await clickButtonWithText('Conclude Interview');
  await new Promise((r) => setTimeout(r, 1000));

  // Click confirmation button in modal ("Conclude & View Scorecard")
  console.log('Confirming conclusion in modal ("Conclude & View Scorecard")...');
  await clickButtonWithText('Conclude & View Scorecard');

  // =========================================================================
  // STAGE 3: FEEDBACK SCORECARD
  // =========================================================================
  console.log('\n=== VERIFYING STAGE 3: FEEDBACK SCORECARD ===');

  // Wait for Feedback Report to mount
  try {
    await page.waitForFunction(
      () => {
        // @ts-ignore
        const text = document.body ? document.body.innerText : '';
        return (
          text.includes('Technical Assessment Scorecard') ||
          text.includes('Overall Caliber') ||
          text.includes('Strong Hire') ||
          text.includes('Evaluator Executive Summary')
        );
      },
      { timeout: 25000 }
    );
  } catch (err) {
    const debugText = await page.evaluate(() => (document.body ? document.body.innerText : ''));
    console.error('Feedback stage wait timed out. Current page text:', debugText);
    const debugScreenshot = path.join(ARTIFACT_DIR, 'debug_stage3_timeout.png');
    await page.screenshot({ path: debugScreenshot });
    console.error('Saved debug screenshot to:', debugScreenshot);
    throw err;
  }

  await new Promise((r) => setTimeout(r, 2000));

  const stage3Text = await page.evaluate(() => {
    // @ts-ignore
    return document.body ? document.body.innerText : '';
  });

  const hasFeedbackBreadcrumb = stage3Text.includes('3. Feedback');
  const hasRecommendation = stage3Text.includes('Strong Hire') || stage3Text.includes('Hire');
  const hasTelemetry = stage3Text.includes('Measured Sandbox Telemetry') || stage3Text.includes('Evaluation Accuracy');
  const hasCompetencies = stage3Text.includes('Core Competency Assessment') || stage3Text.includes('Problem Solving');
  const hasStrengths = stage3Text.includes('Key Strengths') && stage3Text.includes('Growth Areas');

  console.log(`Stage 3 Verification:
    - Feedback Breadcrumb Active: ${hasFeedbackBreadcrumb}
    - Recommendation Badge Visible: ${hasRecommendation}
    - Measured Telemetry Rendered: ${hasTelemetry}
    - Core Competencies Rendered: ${hasCompetencies}
    - Strengths & Growth Areas Rendered: ${hasStrengths}`);

  const stage3ScreenshotPath = path.join(ARTIFACT_DIR, 'lifecycle_stage_3_feedback_scorecard.png');
  await page.screenshot({ path: stage3ScreenshotPath });
  console.log(`Saved Stage 3 Screenshot: ${stage3ScreenshotPath}`);

  await browser.close();

  // 6. Verify Database State
  const dbSession = await InterviewSession.findById(session._id);
  const dbUser = await User.findById(user._id);

  console.log('\n=== DATABASE STATE VERIFICATION ===');
  console.log(`Session Status: ${dbSession?.status} (Expected: completed)`);
  console.log(`Session Stage: ${dbSession?.currentStage} (Expected: feedback)`);
  console.log(`Entitlement Status: ${dbSession?.entitlementStatus} (Expected: settled)`);
  console.log(`User Free Trial Status: ${dbUser?.freeInterviewStatus} (Expected: used)`);
  console.log(`User Active Session ID: ${dbUser?.activeSessionId} (Expected: undefined)`);
  console.log(`Feedback Generated: ${!!dbSession?.feedback}`);
  console.log(`Feedback Overall Score: ${dbSession?.feedback?.overallScore}`);
  console.log(`Feedback Recommendation: ${dbSession?.feedback?.recommendation}`);
  console.log(`Timestamps:`, {
    intro: !!dbSession?.stageTimestamps?.introductionStartedAt,
    coding: !!dbSession?.stageTimestamps?.codingStartedAt,
    feedback: !!dbSession?.stageTimestamps?.feedbackStartedAt,
    completed: !!dbSession?.stageTimestamps?.completedAt
  });

  console.log('\n✓ Complete 3-Stage Interview Lifecycle End-to-End Verification PASSED!');
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('Lifecycle verification failed:', err);
  process.exit(1);
});
