const { chromium } = require('playwright');
const prompt = require('prompt-sync')();
const PptxGenJS = require('pptxgenjs');
const fs = require('fs');

(async () => {
  // ensure folder exists
  if (!fs.existsSync('screens')) fs.mkdirSync('screens');

  const browser = await chromium.launch({ headless: false });

  const context = await browser.newContext({
    viewport: { width: 1400, height: 800 },
    deviceScaleFactor: 2
  });

  const page = await context.newPage();
  const pptx = new PptxGenJS();

  // ✅ key listener — survives login/navigation
  await page.addInitScript(() => {
    let busy = false;

    document.addEventListener('keydown', async (e) => {
      if ((e.key === '`' || e.code === 'Backquote') && !busy) {
        busy = true;
        if (window.takeShot) {
          await window.takeShot();
        }
        setTimeout(() => busy = false, 700);
      }
    });
  });

  await page.goto('https://erp-company-web-uat-bpdthsanc7azabhv.z01.azurefd.net/');
  await page.waitForLoadState('networkidle');

  // expose screenshot function
  await page.exposeFunction("takeShot", async () => {
    const name = prompt("Screenshot ka naam likho: ");
    if (!name) return;

    const filePath = `screens/${name}.png`;

    await page.waitForLoadState('networkidle');

    await page.screenshot({
      path: filePath,
      type: 'png',
      fullPage: false
    });

    const slide = pptx.addSlide();

    // title
    slide.addText(name, {
      x: 0.5,
      y: 0.3,
      fontSize: 24,
      bold: true
    });

    // image — balanced height for 1400x800 viewport
    slide.addImage({
      path: filePath,
      x: 0.5,
      y: 1.2,
      w: 9,
      h: 4.2,
      sizing: {
        type: "contain",
        w: 9,
        h: 4.2
      }
    });

    console.log("✅ Screenshot + PPT slide added");
  });

  console.log("👉 Browser ready. ` key dabao screenshot ke liye.");

  // save PPT on exit
  process.on('SIGINT', async () => {
    await pptx.writeFile("UserManual.pptx");
    console.log("\n📄 PPT saved: UserManual.pptx");
    await browser.close();
    process.exit();
  });

})();
