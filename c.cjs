const { chromium } = require('playwright');
const PptxGenJS = require('pptxgenjs');
const { Document, Packer, Paragraph, ImageRun } = require('docx');
const fs = require('fs-extra');

(async () => {

  await fs.ensureDir('screens');

  const browser = await chromium.launch({ headless: false });

  const context = await browser.newContext({
    viewport: { width: 1400, height: 800 },
    deviceScaleFactor: 3
  });

  // ✅ inject into EVERY page + navigation + SPA render
  await context.addInitScript(() => {

    if (window.__markToolLoaded) return;
    window.__markToolLoaded = true;

    function drawRectTool() {

      const overlay = document.createElement("div");
      overlay.style.position = "fixed";
      overlay.style.inset = 0;
      overlay.style.zIndex = 2147483647;
      overlay.style.cursor = "crosshair";
      overlay.id = "__overlay__";
      document.body.appendChild(overlay);

      const box = document.createElement("div");
      box.style.position = "fixed";
      box.style.border = "3px solid red";
      box.style.pointerEvents = "none";
      overlay.appendChild(box);

      let sx, sy;

      overlay.onmousedown = e => {
        sx = e.clientX;
        sy = e.clientY;
      };

      overlay.onmousemove = e => {
        if (sx == null) return;
        const w = e.clientX - sx;
        const h = e.clientY - sy;

        box.style.left = (w < 0 ? e.clientX : sx) + "px";
        box.style.top = (h < 0 ? e.clientY : sy) + "px";
        box.style.width = Math.abs(w) + "px";
        box.style.height = Math.abs(h) + "px";
      };

      overlay.onmouseup = () => {

        const r = box.getBoundingClientRect();

        const mark = document.createElement("div");
        mark.style.position = "fixed";
        mark.style.left = r.x + "px";
        mark.style.top = r.y + "px";
        mark.style.width = r.width + "px";
        mark.style.height = r.height + "px";
        mark.style.border = "5px solid red";
        mark.style.pointerEvents = "none";
        mark.className = "__mark__";
        mark.style.zIndex = 2147483646;

        document.body.appendChild(mark);
        overlay.remove();
      };
    }

    document.addEventListener('keydown', e => {

      if (e.key === '`') drawRectTool();
      if (e.key === '~') window.__saveShotNow = true;
      if (e.key === '!') window.__resetShot = true;


      if (e.key === 'Escape') {
        document.querySelectorAll(".__mark__").forEach(e => e.remove());
        document.getElementById("__overlay__")?.remove();
      }

    });

    console.log("🟥 Mark tool ready");

  });

  const page = await context.newPage();

  const pptx = new PptxGenJS();
  let docChildren = [];
  let shotCount = 6;
  let saving = false;

  await page.goto('https://erp-company-web-uat-bpdthsanc7azabhv.z01.azurefd.net/');

  console.log("` = mark | Shift+` = save | ESC = clear");

  // ---------- SAVE LOOP ----------
  setInterval(async () => {

    if (saving) return;
const reset = await page.evaluate(() => window.__resetShot);
if (reset) {
  shotCount = 1;
  await page.evaluate(() => window.__resetShot = false);
}
    let flag = false;
    try {
      flag = await page.evaluate(() => window.__saveShotNow);
    } catch { return; }

    if (!flag) return;
    saving = true;

    await page.evaluate(() => window.__saveShotNow = false);

    const file = `screens/${shotCount}.png`;

    await page.screenshot({ path: file });

    // PPT
    const slide = pptx.addSlide();

slide.addText(`Step ${shotCount}`, {
  x: 0.5,
  y: 0.3,
  fontSize: 22,
  bold: true
});

slide.addImage({
  path: file,
  x: 0.5,
  y: 1.2,
  w: 9,
  h: 5,
  sizing: { type: "contain", w: 9, h: 5 }
});

// IMPORTANT — keep this syntax only
await pptx.writeFile({ fileName: "UserManual.pptx" });
    // DOCX
    const img = fs.readFileSync(file);
    docChildren.push(
      new Paragraph(`Step ${shotCount}`),
      new Paragraph({
        children: [new ImageRun({ data: img, transformation: { width: 400, height: 250 } })]
      })
    );

    const doc = new Document({ sections: [{ children: docChildren }] });
    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync("UserManual.docx", buffer);

    console.log("✅ Saved", shotCount);

    shotCount++;
    saving = false;

  }, 300);

})();
