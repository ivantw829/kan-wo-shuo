// 產生 manifest 的安裝截圖（Chrome / Edge 安裝視窗會顯示）。
// 用法：npm run screenshots（會自己啟動 tests/serve.mjs，結束後關掉）
// 輸出：icons/screenshot-narrow.png（1080×2400）、icons/screenshot-wide.png（1920×1080）
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const PORT = 4174;
const root = fileURLToPath(new URL('..', import.meta.url));
const url = `http://localhost:${PORT}/`;
const out = (name) => fileURLToPath(new URL(`../icons/${name}`, import.meta.url));

const server = spawn(process.execPath, ['tests/serve.mjs', String(PORT)], { cwd: root, stdio: 'ignore' });
const waitServer = async () => {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('伺服器沒有啟動');
};

const browser = await chromium.launch();
try {
  await waitServer();
  const storage = {
    history: JSON.stringify(['可以幫我叫計程車嗎？', '我要一杯熱拿鐵', '請問廁所在哪裡？']),
  };

  async function openPage(viewport, scale, mobile = false) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(url);
    await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    return { ctx, page };
  }

  // 手機：輸入畫面
  {
    const { ctx, page } = await openPage({ width: 540, height: 1200 }, 2, true);
    // 重新整理時 pagehide 會存草稿，所以草稿在這裡才填
    await page.evaluate(() => {
      const input = document.getElementById('input');
      input.value = '請問這班車有到台北車站嗎？';
      input.blur();
    });
    await page.screenshot({ path: out('screenshot-narrow.png') });
    await ctx.close();
  }
  // 桌面：全螢幕大字
  {
    const { ctx, page } = await openPage({ width: 1920, height: 1080 }, 1);
    await page.evaluate(() => {
      document.getElementById('input').value = '請再說一次';
      document.getElementById('showBtn').click();
      for (const id of ['tapHint', 'displayTools']) document.getElementById(id).classList.add('gone');
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: out('screenshot-wide.png') });
    await ctx.close();
  }
  console.log('已輸出 icons/screenshot-narrow.png、icons/screenshot-wide.png');
} finally {
  await browser.close();
  server.kill();
}
