import puppeteer from 'puppeteer-core';
import path from 'path';

const ARTIFACT_DIR = '/Users/babulkumar/.gemini/antigravity/brain/e361d8b5-90cb-4dcc-a2b6-04bbdfbd9e37';

async function main() {
  console.log('Starting Phase 1 Authentication Verification Suite...');
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1536,960'
    ]
  });

  const page = await browser.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.error('[BROWSER LOG ERROR]', msg.text());
    }
  });

  // -------------------------------------------------------------
  // Test 1: Protected Route Guard (Unauthenticated Access)
  // -------------------------------------------------------------
  console.log('1. Testing Protected Route Guard: Navigating directly to /dashboard without session...');
  await page.setViewport({ width: 1536, height: 960 });
  await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'networkidle2', timeout: 30000 });
  await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
  const finalUrl1 = page.url();
  console.log(`Current URL after unauthorized attempt: ${finalUrl1}`);
  if (!finalUrl1.includes('/login')) {
    throw new Error(`Expected redirect to /login but got ${finalUrl1}`);
  }
  console.log('✓ Protected route guard successfully redirected unauthorized visitor to /login.');

  // -------------------------------------------------------------
  // Test 2: Login Page Visual Appearance (Desktop 1536 x 960)
  // -------------------------------------------------------------
  console.log('2. Capturing Login Page Desktop Viewport (1536 x 960)...');
  const desktopLoginPath = path.join(ARTIFACT_DIR, 'phase1_login_desktop.png');
  await page.screenshot({ path: desktopLoginPath, fullPage: false });
  console.log(`Saved login desktop screenshot: ${desktopLoginPath}`);

  // -------------------------------------------------------------
  // Test 3: Login Page Mobile Viewport (390 x 844)
  // -------------------------------------------------------------
  console.log('3. Capturing Login Page Mobile Viewport (390 x 844)...');
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle2', timeout: 30000 });
  const mobileLoginPath = path.join(ARTIFACT_DIR, 'phase1_login_mobile.png');
  await page.screenshot({ path: mobileLoginPath, fullPage: false });
  console.log(`Saved login mobile screenshot: ${mobileLoginPath}`);

  // -------------------------------------------------------------
  // Test 4: Error State Alert Banner
  // -------------------------------------------------------------
  console.log('4. Testing Error State Alert with query parameter...');
  await page.setViewport({ width: 1536, height: 960 });
  await page.goto('http://127.0.0.1:5173/login?error=Google%20OAuth%20exchange%20failed%20or%20token%20expired', { waitUntil: 'networkidle2', timeout: 30000 });
  const errorAlertPath = path.join(ARTIFACT_DIR, 'phase1_login_error_state.png');
  await page.screenshot({ path: errorAlertPath, fullPage: false });
  console.log(`Saved login error alert screenshot: ${errorAlertPath}`);

  // -------------------------------------------------------------
  // Test 5: Authentication Flow via Dev Login (Alex Developer)
  // -------------------------------------------------------------
  console.log('5. Executing Authentication (Dev Login for Alex Developer)...');
  await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle2', timeout: 30000 });
  
  // Find and click Dev Login button
  const buttons = await page.$$('button');
  let devLoginFound = false;
  for (const btn of buttons) {
    const text = await page.evaluate(el => el.textContent, btn);
    if (text?.includes('Dev Login') || text?.includes('Alex Developer')) {
      devLoginFound = true;
      console.log('Clicking Dev Login button...');
      await btn.click();
      break;
    }
  }

  if (!devLoginFound) {
    throw new Error('Dev Login button not found on login page.');
  }

  // Wait for client SPA routing to /dashboard
  console.log('Waiting for SPA route transition to /dashboard...');
  await page.waitForFunction(() => window.location.pathname === '/dashboard', { timeout: 15000 });
  console.log(`Successfully reached: ${page.url()}`);

  await new Promise(r => setTimeout(r, 2000));
  const dashboardPath = path.join(ARTIFACT_DIR, 'phase1_dashboard_authenticated.png');
  await page.screenshot({ path: dashboardPath, fullPage: false });
  console.log(`Saved authenticated dashboard screenshot: ${dashboardPath}`);

  // -------------------------------------------------------------
  // Test 6: Verify User Session Persistence & Cookie State
  // -------------------------------------------------------------
  console.log('6. Inspecting candidate session cookies and UI user state...');
  const cookies = await page.cookies();
  const sessionToken = cookies.find(c => c.name === 'session_token');
  const csrfToken = cookies.find(c => c.name === 'csrf_token');
  console.log('Session Cookie present:', Boolean(sessionToken));
  console.log('CSRF Cookie present:', Boolean(csrfToken));
  if (!sessionToken) {
    throw new Error('Expected session_token cookie to be set.');
  }

  // -------------------------------------------------------------
  // Test 7: Logout Flow & Session Invalidation
  // -------------------------------------------------------------
  console.log('7. Testing Logout Flow...');
  // Trigger logout with valid CSRF header extracted from document.cookie
  await page.evaluate(async () => {
    try {
      const csrfMatch = document.cookie.match(/csrf_token=([^;]+)/);
      const token = csrfMatch ? decodeURIComponent(csrfMatch[1]) : '';
      const resp = await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': token
        }
      });
      console.log('Logout response status:', resp.status);
    } catch (e) {
      console.warn('Logout fetch warning:', e);
    }
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/login';
  });

  // Wait for redirect to /login
  await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
  console.log('Current URL after logout:', page.url());

  // Capture post-logout state
  const postLogoutPath = path.join(ARTIFACT_DIR, 'phase1_post_logout.png');
  await page.screenshot({ path: postLogoutPath, fullPage: false });
  console.log(`Saved post-logout screenshot: ${postLogoutPath}`);

  // Verify navigating back to /dashboard without session now redirects to /login
  console.log('Navigating back to /dashboard to verify unauthorized guard...');
  await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'networkidle2', timeout: 30000 });
  await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
  const logoutRedirectUrl = page.url();
  console.log(`URL after attempting dashboard post-logout: ${logoutRedirectUrl}`);
  if (!logoutRedirectUrl.includes('/login')) {
    throw new Error(`Expected redirect to /login after logout, got ${logoutRedirectUrl}`);
  }
  console.log('✓ Successfully verified logout and session termination.');

  // -------------------------------------------------------------
  // Test 8: Auth0 Provider Authentication & Onboarding Gate
  // -------------------------------------------------------------
  console.log('8. Testing Auth0 Provider Authentication & Onboarding Redirection...');
  await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle2', timeout: 30000 });
  const auth0Buttons = await page.$$('button');
  let auth0Found = false;
  for (const b of auth0Buttons) {
    const txt = await page.evaluate(el => el.textContent || '', b);
    if (txt.includes('Auth0')) {
      console.log('Clicking Continue with Auth0 button...');
      await b.click();
      auth0Found = true;
      break;
    }
  }

  if (!auth0Found) {
    throw new Error('Auth0 button not found on login page.');
  }

  // Auth0 returns a new/linked candidate who is routed to /onboarding (or /dashboard if onboarding completed)
  await page.waitForFunction(
    () => window.location.pathname === '/onboarding' || window.location.pathname === '/dashboard',
    { timeout: 15000 }
  );
  const auth0Destination = await page.evaluate(() => window.location.pathname);
  console.log(`✓ Successfully authenticated via Auth0 provider and routed to ${auth0Destination}!`);

  const auth0PostLoginPath = path.join(ARTIFACT_DIR, 'phase1_auth0_post_login.png');
  await page.screenshot({ path: auth0PostLoginPath, fullPage: false });
  console.log(`Saved Auth0 post-login screenshot: ${auth0PostLoginPath}`);

  await browser.close();
  console.log('================================================================');
  console.log('Phase 1 Authentication Verification Suite finished with 100% SUCCESS!');
  console.log('================================================================');
}

main().catch(err => {
  console.error('Phase 1 Verification Suite Error:', err);
  process.exit(1);
});
