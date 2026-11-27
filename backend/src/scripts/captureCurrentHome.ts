import puppeteer from 'puppeteer-core';
import path from 'path';

const ARTIFACT_DIR = '/Users/babulkumar/.gemini/antigravity/brain/e361d8b5-90cb-4dcc-a2b6-04bbdfbd9e37';

async function main() {
  console.log('Launching Headless Chrome for multi-viewport visual verification...');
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

  // Listen to console errors
  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.error('BROWSER CONSOLE ERROR:', msg.text());
    }
  });

  // 1. Desktop Viewport 1536 x 960 (Hero above the fold)
  console.log('1. Capturing Desktop Hero Viewport (1536 x 960)...');
  await page.setViewport({ width: 1536, height: 960 });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));

  const desktopHeroPath = path.join(ARTIFACT_DIR, 'interviewx_home_desktop_hero.png');
  await page.screenshot({ path: desktopHeroPath, fullPage: false });
  console.log(`Saved desktop hero screenshot to: ${desktopHeroPath}`);

  // 2. Full Page Desktop
  console.log('2. Capturing Full Page Desktop...');
  const desktopFullPath = path.join(ARTIFACT_DIR, 'interviewx_home_desktop_full.png');
  await page.screenshot({ path: desktopFullPath, fullPage: true });
  console.log(`Saved full page screenshot to: ${desktopFullPath}`);

  // 3. Test interactive code switcher (Python tab)
  console.log('3. Testing Python code tab click...');
  const pythonButtons = await page.$$('button');
  for (const btn of pythonButtons) {
    const text = await page.evaluate(el => el.textContent, btn);
    if (text?.trim() === 'Python') {
      await btn.click();
      break;
    }
  }
  await new Promise(r => setTimeout(r, 500));
  const pythonTabPath = path.join(ARTIFACT_DIR, 'interviewx_home_python_tab.png');
  await page.screenshot({ path: pythonTabPath, fullPage: false });
  console.log(`Saved python tab screenshot to: ${pythonTabPath}`);

  // 4. Tablet Viewport 768 x 1024
  console.log('4. Capturing Tablet Viewport (768 x 1024)...');
  await page.setViewport({ width: 768, height: 1024 });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1000));
  const tabletPath = path.join(ARTIFACT_DIR, 'interviewx_home_tablet.png');
  await page.screenshot({ path: tabletPath, fullPage: false });
  console.log(`Saved tablet screenshot to: ${tabletPath}`);

  // 5. Mobile Viewport 390 x 844
  console.log('5. Capturing Mobile Viewport (390 x 844)...');
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1000));
  const mobilePath = path.join(ARTIFACT_DIR, 'interviewx_home_mobile.png');
  await page.screenshot({ path: mobilePath, fullPage: false });
  console.log(`Saved mobile screenshot to: ${mobilePath}`);

  // 6. Test Navigation to Sign-in
  console.log('6. Testing Sign-in Navigation...');
  await page.setViewport({ width: 1536, height: 960 });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 30000 });
  const signinLink = await page.$('a[href="/login"]');
  if (signinLink) {
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      signinLink.click()
    ]);
    console.log('Successfully navigated to:', page.url());
    const loginPath = path.join(ARTIFACT_DIR, 'interviewx_login_navigation.png');
    await page.screenshot({ path: loginPath, fullPage: false });
    console.log(`Saved login navigation screenshot to: ${loginPath}`);
  }

  await browser.close();
  console.log('Multi-viewport visual verification completed successfully!');
}

main().catch(err => {
  console.error('Multi-viewport verification error:', err);
  process.exit(1);
});
