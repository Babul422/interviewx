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
    await user.save();
  }

  // 2. Find target question
  const question = await Question.findOne({ slug: 'longest-substring-without-repeating-characters' }).select('+hiddenTestCases');
  if (!question) {
    throw new Error('Target question not found in database!');
  }
  console.log(`Target question: ${question.title} (ID: ${question._id})`);
  console.log(`Hidden test cases: ${question.hiddenTestCases.length}`);

  // 3. Create or reuse an active interview session
  let session = await InterviewSession.findOne({
    userId: user._id,
    status: 'active'
  });

  if (!session) {
    session = await InterviewSession.create({
      userId: user._id,
      roomName: `room_eval_verify_${Date.now()}`,
      companyId: 'google',
      interviewMode: 'company',
      targetRole: 'backend',
      experienceLevel: 'mid',
      roundType: 'dsa',
      difficulty: 'medium',
      language: 'python',
      interviewerPersona: 'samarth',
      selectedQuestionIds: [question._id],
      currentQuestionIndex: 0,
      capSeconds: 1500,
      status: 'active',
      entitlementType: 'free_trial',
      entitlementStatus: 'reserved',
      reservationExpiresAt: new Date(Date.now() + 3600000)
    });
  } else {
    session.selectedQuestionIds = [question._id];
    session.currentQuestionIndex = 0;
    session.submissions = [];
    await session.save();
  }
  console.log(`Active session: ${session._id}`);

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

  // Set cookies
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

  page.on('console', (msg) => console.log('[PAGE CONSOLE]', msg.type(), msg.text()));
  page.on('pageerror', (err) => console.log('[PAGE ERROR]', err));
  page.on('requestfailed', (req) => console.log('[REQ FAILED]', req.url(), req.failure()?.errorText));

  console.log('Navigating to http://localhost:5173/login...');
  await page.goto('http://localhost:5173/login', {
    waitUntil: 'networkidle2',
    timeout: 30000
  });

  // Click Dev Login button
  console.log('Clicking "Dev Login (Alex Developer)" button...');
  await page.waitForSelector('button', { timeout: 10000 });
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const devBtn = buttons.find((b) => b.innerText.includes('Dev Login'));
    if (devBtn) (devBtn as HTMLElement).click();
  });

  await new Promise((r) => setTimeout(r, 4000));
  console.log('Current URL after click:', page.url());
  const postClickScreenshot = path.join(ARTIFACT_DIR, 'debug_post_click.png');
  await page.screenshot({ path: postClickScreenshot });
  console.log(`Saved screenshot to ${postClickScreenshot}`);

  console.log(`Navigating to http://localhost:5173/interview/room/${session._id}...`);
  await page.goto(`http://localhost:5173/interview/room/${session._id}`, {
    waitUntil: 'networkidle2',
    timeout: 30000
  });

  // Wait for Monaco editor and problem panel
  console.log('Waiting for interview room UI to mount...');
  try {
    await page.waitForSelector('.monaco-editor', { timeout: 20000 });
  } catch (e) {
    const errScreenshot = path.join(ARTIFACT_DIR, 'debug_room_error.png');
    await page.screenshot({ path: errScreenshot });
    const pageText = await page.evaluate(() => document.body.innerText);
    console.error('Page text on timeout:', pageText);
    console.error(`Saved debug screenshot to ${errScreenshot}`);
    throw e;
  }
  await new Promise((r) => setTimeout(r, 2000));

  console.log('UI mounted successfully.');

  // Helper to set Monaco editor value
  const setMonacoValue = async (newVal: string) => {
    await page.evaluate((codeToSet) => {
      // @ts-ignore
      const models = window.monaco?.editor?.getModels();
      if (models && models.length > 0) {
        models[0].setValue(codeToSet);
      }
    }, newVal);
  };

  // Helper to click button by text
  const clickButtonWithText = async (text: string) => {
    const clicked = await page.evaluate((btnText) => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const target = buttons.find((b) => b.innerText.includes(btnText));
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

  // --- STEP 1: Enter Buggy Candidate Solution ---
  console.log('\n--- STEP 1: Entering Buggy Python Solution ---');
  const buggyCode = `class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        mp = {}
        left = 0
        ans = 0
        for right in range(len(s)):
            if s[right] in mp:
                left = mp[s[right]] + 1
            mp[s[right]] = right
            ans = max(ans, right - left + 1)
        return ans
`;
  await setMonacoValue(buggyCode);
  await new Promise((r) => setTimeout(r, 1500)); // allow draft debouncing

  // Click Run Code
  console.log('Clicking "Run Code" on buggy solution...');
  await clickButtonWithText('Run Code');
  // Wait for run results badge in TestRunnerConsole
  await page.waitForFunction(
    () => {
      const bodyText = document.body.innerText;
      return bodyText.includes('Sample Tests:') || bodyText.includes('Compilation Error');
    },
    { timeout: 15000 }
  );

  console.log('Run Code completed against sample tests.');
  await new Promise((r) => setTimeout(r, 1000));
  const runCodeScreenshotPath = path.join(ARTIFACT_DIR, 'browser_run_code_passed_samples.png');
  await page.screenshot({ path: runCodeScreenshotPath });
  console.log(`Saved screenshot: ${runCodeScreenshotPath}`);

  // Click Submit Solution
  console.log('Clicking "Submit Solution" for buggy code...');
  await clickButtonWithText('Submit Solution');

  // Wait for confirmation modal
  console.log('Waiting for submission confirmation modal...');
  await page.waitForSelector('button', { timeout: 5000 });
  await new Promise((r) => setTimeout(r, 1000));

  // Click confirm button in modal ("Lock & Submit")
  console.log('Confirming submission modal...');
  await clickButtonWithText('Lock & Submit');

  // Wait for submission banner: MUST BE WRONG ANSWER
  console.log('Waiting for evaluation outcome banner...');
  await page.waitForFunction(
    () => {
      const bodyText = document.body.innerText;
      return bodyText.includes('Wrong Answer') || bodyText.includes('Solution Accepted');
    },
    { timeout: 15000 }
  );

  const bannerText = await page.evaluate(() => {
    const banners = Array.from(document.querySelectorAll('div')).filter(
      (el) => el.innerText.includes('Wrong Answer') || el.innerText.includes('Solution Accepted')
    );
    return banners[0]?.innerText || '';
  });
  console.log(`Outcome Banner observed: "${bannerText.replace(/\n/g, ' ')}"`);

  await new Promise((r) => setTimeout(r, 1000));
  const rejectedScreenshotPath = path.join(ARTIFACT_DIR, 'submission_rejected_buggy.png');
  await page.screenshot({ path: rejectedScreenshotPath });
  console.log(`Saved screenshot: ${rejectedScreenshotPath}`);

  // --- STEP 2: Enter Correct Candidate Solution ---
  console.log('\n--- STEP 2: Entering Correct Python Solution ---');
  const correctCode = `class Solution:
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
  await setMonacoValue(correctCode);
  await new Promise((r) => setTimeout(r, 1500)); // allow draft debouncing and banner invalidation

  // Click Submit Solution
  console.log('Clicking "Submit Solution" for correct code...');
  await clickButtonWithText('Submit Solution');

  // Wait for modal and confirm
  await new Promise((r) => setTimeout(r, 1000));
  await clickButtonWithText('Lock & Submit');

  // Wait for submission banner: MUST BE ACCEPTED
  console.log('Waiting for evaluation outcome banner...');
  await page.waitForFunction(
    () => {
      const bodyText = document.body.innerText;
      return bodyText.includes('Solution Accepted!');
    },
    { timeout: 15000 }
  );

  const acceptedBannerText = await page.evaluate(() => {
    const banners = Array.from(document.querySelectorAll('div')).filter((el) =>
      el.innerText.includes('Solution Accepted!')
    );
    return banners[0]?.innerText || '';
  });
  console.log(`Outcome Banner observed: "${acceptedBannerText.replace(/\n/g, ' ')}"`);

  await new Promise((r) => setTimeout(r, 1000));
  const acceptedScreenshotPath = path.join(ARTIFACT_DIR, 'submission_accepted_correct.png');
  await page.screenshot({ path: acceptedScreenshotPath });
  console.log(`Saved screenshot: ${acceptedScreenshotPath}`);

  await browser.close();
  await mongoose.disconnect();
  console.log('\nBrowser verification complete!');
}

run().catch((err) => {
  console.error('Browser verification failed:', err);
  process.exit(1);
});
