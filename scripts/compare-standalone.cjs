// Run with the host's Electron binary and an isolated --user-data-dir.
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

// A hidden window can still expose the previous compositor frame after two RAFs.
// Reserve a row outside the 960 × 680 scene and wait for its presentation token.
const width = 960, height = 680;
app.commandLine.appendSwitch('force-device-scale-factor', '1');
async function presentedFrame(wc, marker) {
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error(`Compositor did not present frame ${marker}`)), 5000);
      wc.beginFrameSubscription(image => {
        const pixels = image.toBitmap();
        if (pixels.at(-2) === marker && pixels.at(-3) === 255 && pixels.at(-4) === 0) resolve(pixels.subarray(0, width * height * 4));
      });
      wc.executeJavaScript(`(() => {
        const flag = document.getElementById('paint-flag') ?? document.body.appendChild(document.createElement('div'));
        flag.id = 'paint-flag';
        flag.style.cssText = 'position:fixed;inset:auto 0 0 auto;width:1px;height:1px;z-index:2147483647;background:rgb(${marker},255,0)';
      })()`).catch(reject);
    });
  } finally {
    clearTimeout(timer);
    wc.endFrameSubscription();
  }
}

async function compare() {
  const [renderer, original, installed] = process.argv.slice(-3);
  const win = new BrowserWindow({ show: false, useContentSize: true, width, height: height + 1,
    webPreferences: { sandbox: true, backgroundThrottling: false, nodeIntegration: false, contextIsolation: true } });
  try {
    await win.loadFile(resolve(renderer), { query: { themePreview: '1' } });
    const styles = [original, installed].map(file => readFileSync(file, 'utf8'));
    for (const scene of ['sidebar', 'tools', 'chat', 'settings']) {
      const frames = [];
      for (const css of ['', ...styles]) {
        const input = { action: 'render', scene, width, height, base: process.env.STUDIO_COMPARE_BASE || 'dark', css, states: ['selected', 'expanded', 'success'] };
        const marker = 32 + 16 * frames.length;
        const count = await win.webContents.executeJavaScript(`(async () => {
          await window.themePreviewReady;
          const frame = await window.themePreview.request(${JSON.stringify(input)});
          await document.fonts.ready;
          for (const animation of document.getAnimations()) animation.pause();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return frame.bounds.length;
        })()`);
        assert.ok(count > 0, scene);
        const bitmap = await presentedFrame(win.webContents, marker);
        assert.equal(bitmap.length, width * height * 4);
        frames.push(bitmap);
      }
      const [plain, source, output] = frames;
      assert.equal(source.length, output.length);
      let changed = 0, different = 0;
      for (let i = 0; i < source.length; i += 4) {
        if (plain.readUInt32LE(i) !== source.readUInt32LE(i)) changed++;
        if (source.readUInt32LE(i) !== output.readUInt32LE(i)) different++;
      }
      console.log(`${scene}: ${changed} themed pixels, ${different} different after install`);
      assert.ok(changed > 100, `No visible theme in ${scene}`);
      assert.equal(different, 0, scene);
    }
  } finally { win.destroy(); }
}
const deadline = setTimeout(() => app.exit(2), 45000);
app.whenReady().then(compare).then(() => { clearTimeout(deadline); app.exit(0); }, err => { console.error(err); app.exit(1); });
