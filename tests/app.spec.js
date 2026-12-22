// @ts-check
const { test, expect } = require('@playwright/test');
const { readFile } = require('node:fs/promises');

const DEFAULT_PHRASES = ['請再說一次', '我聽不到', '請等一下', '好', '不用了，謝謝', '謝謝', '請用打字', '在哪裡？', '多少錢？'];

// 備用字型走外部網路，測試時擋掉，避免不穩定
test.beforeEach(async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
});

/** 開頁面；storage 會先寫進 localStorage 再重新整理 */
async function open(page, storage) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('./');
  if (storage) {
    await page.evaluate((s) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }, storage);
    await page.reload();
  }
  return errors;
}

const chipTexts = (page, id) => page.locator(`#${id} .chip .t`).allTextContents();

/** 用 JS 送出文字（不受 400ms 防誤觸影響），再按 Esc 返回 */
async function sayAndBack(page, texts) {
  await page.evaluate((list) => {
    for (const t of list) {
      document.getElementById('input').value = t;
      document.getElementById('showBtn').click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
  }, texts);
}

test.describe('全螢幕', () => {
  test('Enter 全螢幕，Shift+Enter 換行', async ({ page }) => {
    await open(page);
    await page.fill('#input', '第一行');
    await page.press('#input', 'Shift+Enter');
    await expect(page.locator('#input')).toHaveValue('第一行\n');
    await expect(page.locator('#display')).not.toHaveClass(/show/);

    await page.fill('#input', '  你好  ');
    await page.press('#input', 'Enter');
    await expect(page.locator('#display')).toHaveClass(/show/);
    await expect(page.locator('#text')).toHaveText('你好');
  });

  test('輸入法選字時的 Enter 不會送出', async ({ page }) => {
    await open(page);
    await page.fill('#input', '你好');
    const shown = await page.evaluate(() => {
      const input = document.getElementById('input');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true }));
      return document.getElementById('display').classList.contains('show');
    });
    expect(shown).toBe(false);
  });

  test('剛進入時點擊被忽略，之後點一下返回；Esc 立刻返回', async ({ page }) => {
    await open(page);
    const stillShown = await page.evaluate(() => {
      document.getElementById('input').value = '等一下';
      document.getElementById('showBtn').click();
      document.getElementById('display').click();
      return document.getElementById('display').classList.contains('show');
    });
    expect(stillShown).toBe(true);
    await page.waitForTimeout(450);
    await page.locator('#display').click();
    await expect(page.locator('#display')).not.toHaveClass(/show/);
    await expect(page.locator('#input')).toHaveValue('等一下');

    await page.locator('#showBtn').click();
    await expect(page.locator('#display')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#display')).not.toHaveClass(/show/);
  });

  test('全螢幕時輸入畫面是 inert', async ({ page }) => {
    await open(page);
    await page.fill('#input', '好');
    await page.locator('#showBtn').click();
    expect(await page.evaluate(() => document.getElementById('editor').inert)).toBe(true);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.getElementById('editor').inert)).toBe(false);
  });

  for (const [name, content] of [['短句', '好'], ['長句', '請問這附近有沒有可以休息的地方，我現在身體不太舒服，需要坐下來一下。'.repeat(4)]]) {
    test(`字級不超過上限，而且不會溢出：${name}`, async ({ page }) => {
      await open(page);
      await page.fill('#input', content);
      await page.locator('#showBtn').click();
      await expect(page.locator('#display')).toHaveClass(/show/);
      await page.waitForTimeout(100);
      const m = await page.evaluate(() => {
        const d = document.getElementById('display'), t = document.getElementById('text');
        const r = t.getBoundingClientRect();
        return {
          font: parseFloat(t.style.fontSize), short: Math.min(d.clientWidth, d.clientHeight),
          fitsW: t.scrollWidth <= t.clientWidth + 1, top: r.top, bottom: r.bottom, h: d.clientHeight,
          overflow: d.classList.contains('overflow'),
        };
      });
      expect(m.font).toBeLessThanOrEqual(m.short * 0.24 + 1);
      expect(m.fitsW).toBe(true);
      expect(m.top).toBeGreaterThanOrEqual(0);
      expect(m.bottom).toBeLessThanOrEqual(m.h);
      expect(m.overflow).toBe(false);
    });
  }

  test('字級「大」的短句比「中」大', async ({ page }) => {
    await open(page);
    const sizeOf = async () => {
      await page.fill('#input', '好');
      await page.locator('#showBtn').click();
      await expect(page.locator('#display')).toHaveClass(/show/);
      const px = await page.evaluate(() => parseFloat(document.getElementById('text').style.fontSize));
      await page.keyboard.press('Escape');
      return px;
    };
    const mid = await sizeOf();
    await page.locator('#sizeBtn').click();
    await expect(page.locator('#sizeBtn')).toHaveText('字級：大');
    expect(await sizeOf()).toBeGreaterThan(mid);
  });
});

test.describe('全螢幕斷行', () => {
  /** 送出文字，回傳畫面上每一行的內容 */
  const linesOf = (page, content) => page.evaluate(async (s) => {
    document.getElementById('input').value = s;
    document.getElementById('showBtn').click();
    await new Promise((r) => setTimeout(r, 100));
    const el = document.getElementById('text'), range = document.createRange(), lines = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let last = null;
    while (walker.nextNode()) {
      const n = walker.currentNode;
      for (let i = 0; i < n.length; i++) {
        range.setStart(n, i); range.setEnd(n, i + 1);
        const { top } = range.getBoundingClientRect();
        if (last === null || Math.abs(top - last) > 20) { lines.push(''); last = top; }
        lines[lines.length - 1] += n.data[i];
      }
    }
    const result = { lines, content: el.textContent, font: parseFloat(el.style.fontSize), byWord: el.classList.contains('words') };
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return result;
  }, content);

  test('手機上不把詞拆成兩行，標點不在行首', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 740 });
    await open(page);
    const cases = {
      '我聽不到，請用打字': ['聽不到', '打字'],
      '請問洗手間在哪裡？': ['洗手間', '哪裡'],
      '請問這班車有到台北車站嗎？': ['台北', '車站'],
      '不好意思，我現在沒辦法說話': ['不好意思', '現在', '說話'],
    };
    for (const [s, words] of Object.entries(cases)) {
      const r = await linesOf(page, s);
      expect(r.content).toBe(s);
      for (const w of words) expect(r.lines.some((l) => l.includes(w)), `${w}：${r.lines.join('／')}`).toBe(true);
      for (const l of r.lines) expect(l).not.toMatch(/^[，。、？！：；」）]/);
    }
  });

  test('放得下的時候，在標點處斷行', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 740 });
    await open(page);
    expect((await linesOf(page, '我聽不到，請用打字')).lines).toEqual(['我聽不到，', '請用打字']);
    await page.setViewportSize({ width: 852, height: 393 });
    expect((await linesOf(page, '不好意思，我現在沒辦法說話')).lines).toEqual(['不好意思，', '我現在沒辦法說話']);
  });

  test('依詞斷行會讓字小太多時，改回一般斷行', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await open(page, { size: '"大"' });
    const r = await linesOf(page, '不好意思，我現在沒辦法說話');
    expect(r.byWord).toBe(false);
    expect(r.font).toBeGreaterThan(90);
  });

  test('保留換行，瀏覽器沒有 Intl.Segmenter 也能顯示', async ({ page }) => {
    await open(page);
    expect((await linesOf(page, '第一行\n第二行')).lines.map((l) => l.trim())).toEqual(['第一行', '第二行']);
    await page.addInitScript(() => { delete Intl.Segmenter; });
    const errors = await open(page);
    const r = await linesOf(page, '我聽不到，請用打字');
    expect(errors).toEqual([]);
    expect(r).toMatchObject({ content: '我聽不到，請用打字', byWord: false });
  });
});

test.describe('全螢幕的字級與翻轉按鈕', () => {
  /** 進入全螢幕並等過 400ms 防誤觸 */
  async function showText(page, content) {
    await page.fill('#input', content);
    await page.locator('#showBtn').click();
    await expect(page.locator('#display')).toHaveClass(/show/);
    await page.waitForTimeout(450);
  }
  const fontPx = (page) => page.evaluate(() => parseFloat(document.getElementById('text').style.fontSize));

  test('切換後不會返回，和輸入畫面同步並保存', async ({ page }) => {
    await open(page);
    await showText(page, '好');
    const mid = await fontPx(page);
    await page.locator('#dSizeBtn').click();
    await expect(page.locator('#dSizeBtn')).toHaveText('字級：大');
    expect(await fontPx(page)).toBeGreaterThan(mid);
    await page.locator('#dFlipBtn').click();
    await expect(page.locator('#dFlipBtn')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#display')).toHaveClass(/show/);
    await expect(page.locator('#display')).toHaveClass(/flip/);

    // 用滑鼠或手指按過之後，Enter 還是返回，不會再切換一次
    await page.keyboard.press('Enter');
    await expect(page.locator('#display')).not.toHaveClass(/show/);
    await expect(page.locator('#sizeBtn')).toHaveText('字級：大');
    await expect(page.locator('#flipBtn')).toHaveText('翻轉：開');
    await page.reload();
    await expect(page.locator('#sizeBtn')).toHaveText('字級：大');
    await expect(page.locator('#flipBtn')).toHaveText('翻轉：開');
  });

  test('鍵盤聚焦在按鈕上時，Enter 是切換而不是返回', async ({ page }) => {
    await open(page);
    await showText(page, '好');
    await page.locator('#dSizeBtn').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#dSizeBtn')).toHaveText('字級：大');
    await expect(page.locator('#display')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#display')).not.toHaveClass(/show/);
  });

  test('剛進入時按到不會切換', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      document.getElementById('input').value = '好';
      document.getElementById('showBtn').click();
      document.getElementById('dSizeBtn').click();
    });
    await expect(page.locator('#dSizeBtn')).toHaveText('字級：中');
    await expect(page.locator('#display')).toHaveClass(/show/);
  });

  test('幾秒後淡出，淡出後點那個位置會返回', async ({ page }) => {
    await open(page);
    await showText(page, '好');
    const box = await page.locator('#dSizeBtn').boundingBox();
    await expect(page.locator('#displayTools')).toHaveClass(/gone/, { timeout: 7000 });
    await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).click(), { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await expect(page.locator('#display')).not.toHaveClass(/show/);
    await expect(page.locator('#sizeBtn')).toHaveText('字級：中');
  });

  test('淡出後移動滑鼠會再出現', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', '只在桌面測');
    await open(page);
    await showText(page, '好');
    await expect(page.locator('#displayTools')).toHaveClass(/gone/, { timeout: 7000 });
    await page.mouse.move(200, 200);
    await page.mouse.move(260, 220);
    await expect(page.locator('#displayTools')).not.toHaveClass(/gone/);
  });
});

test.describe('保存', () => {
  test('字級、翻轉、草稿重新整理後還在', async ({ page }) => {
    await open(page);
    await page.locator('#sizeBtn').click();
    await page.locator('#flipBtn').click();
    await expect(page.locator('#flipBtn')).toHaveAttribute('aria-pressed', 'true');
    await page.fill('#input', '還沒說完的草稿');
    await page.waitForTimeout(400);
    await page.reload();
    await expect(page.locator('#sizeBtn')).toHaveText('字級：大');
    await expect(page.locator('#flipBtn')).toHaveText('翻轉：開');
    await expect(page.locator('#flipBtn')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#input')).toHaveValue('還沒說完的草稿');
  });

  test('localStorage 資料壞掉時照常運作', async ({ page }) => {
    const errors = await open(page, {
      phrases: '{"a":1}', history: '"不是陣列"', flipped: '"yes"', size: '"巨"', draft: '{bad json',
    });
    expect(errors).toEqual([]);
    expect(await chipTexts(page, 'phrases')).toEqual(DEFAULT_PHRASES);
    await expect(page.locator('#history .empty')).toBeVisible();
    await expect(page.locator('#sizeBtn')).toHaveText('字級：中');
    await expect(page.locator('#flipBtn')).toHaveText('翻轉');

    await open(page, { phrases: [1, '好', null, '好', '  ', '謝謝'] });
    expect(await chipTexts(page, 'phrases')).toEqual(['好', '謝謝']);
  });
});

test.describe('常用句', () => {
  test('新增到最前面', async ({ page }) => {
    await open(page);
    await page.fill('#input', '請幫我叫計程車');
    await page.locator('#saveBtn').click();
    await expect(page.locator('#saveBtn')).toHaveText('已加入');
    expect((await chipTexts(page, 'phrases'))[0]).toBe('請幫我叫計程車');
  });

  test('刪除後可以復原到原位', async ({ page }) => {
    await open(page);
    await page.locator('#manageBtn').click();
    await page.locator('#phrases .chip').nth(2).locator('.x').click();
    expect(await chipTexts(page, 'phrases')).not.toContain('請等一下');
    await expect(page.locator('#toast')).toContainText('已刪除「請等一下」');
    // 提示文字不能被截斷（曾因 left:50% 讓提示列只有半個畫面寬）
    expect(await page.evaluate(() => {
      const m = document.getElementById('toastMsg');
      return m.scrollWidth <= m.clientWidth;
    })).toBe(true);
    await page.locator('#toastUndo').click();
    expect(await chipTexts(page, 'phrases')).toEqual(DEFAULT_PHRASES);
    await expect(page.locator('#toast')).not.toBeVisible();
  });

  test('長句的 × 看得到也點得到', async ({ page }) => {
    const long = '不好意思，我是聽障人士，麻煩您用寫的或打字的方式告訴我，謝謝您的耐心與幫忙。';
    await open(page, { phrases: [long, '好'] });
    await page.locator('#manageBtn').click();
    const chip = page.locator('#phrases .chip').first();
    const x = chip.locator('.x');
    await expect(x).toBeVisible();
    const cb = await chip.boundingBox(), xb = await x.boundingBox();
    expect(xb && cb && xb.x + xb.width <= cb.x + cb.width).toBe(true);
    await x.click();
    expect(await chipTexts(page, 'phrases')).toEqual(['好']);
  });

  test('鍵盤：Alt+→ 排序、Delete 刪除', async ({ page }) => {
    await open(page, { phrases: ['一', '二', '三'] });
    await page.locator('#manageBtn').click();
    await page.locator('#phrases .chip').first().focus();
    await page.keyboard.press('Alt+ArrowRight');
    expect(await chipTexts(page, 'phrases')).toEqual(['二', '一', '三']);
    // 焦點跟著移動的那一句
    expect(await page.evaluate(() => document.activeElement.textContent)).toContain('一');
    await page.keyboard.press('Alt+ArrowRight');
    expect(await chipTexts(page, 'phrases')).toEqual(['二', '三', '一']);
    await page.keyboard.press('Delete');
    expect(await chipTexts(page, 'phrases')).toEqual(['二', '三']);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phrases')))).toEqual(['二', '三']);
  });

  test('匯出成 JSON', async ({ page }) => {
    await open(page, { phrases: ['一', '二'] });
    await page.locator('#manageBtn').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
    expect(download.suggestedFilename()).toBe('看我說-常用句.json');
    const data = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(data).toEqual({ app: 'kan-wo-shuo', version: 1, phrases: ['一', '二'] });
  });

  test('匯入會合併去重，壞檔案顯示錯誤', async ({ page }) => {
    await open(page, { phrases: ['一', '二'] });
    await page.locator('#manageBtn').click();
    const file = (name, content) => ({ name, mimeType: 'application/json', buffer: Buffer.from(content) });

    await page.setInputFiles('#importFile', file('a.json', JSON.stringify({ phrases: ['二', ' 三 ', 3, '四'] })));
    await expect(page.locator('#toast')).toContainText('已匯入 2 句');
    expect(await chipTexts(page, 'phrases')).toEqual(['一', '二', '三', '四']);

    await page.setInputFiles('#importFile', file('b.json', JSON.stringify(['四', '五'])));
    await expect(page.locator('#toast')).toContainText('已匯入 1 句');
    expect(await chipTexts(page, 'phrases')).toEqual(['一', '二', '三', '四', '五']);

    await page.setInputFiles('#importFile', file('c.json', '這不是 JSON'));
    await expect(page.locator('#toast')).toContainText('檔案格式不對');
    expect(await chipTexts(page, 'phrases')).toHaveLength(5);
  });
});

test.describe('修正過的問題', () => {
  test('螢幕常亮：返回之後才拿到的鎖定要立刻釋放', async ({ page }) => {
    await page.addInitScript(() => {
      window.__lock = { req: 0, rel: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
        request: () => {
          window.__lock.req++;
          return new Promise((r) => setTimeout(() => r({ release: () => { window.__lock.rel++; return Promise.resolve(); } }), 100));
        },
      } });
    });
    await open(page);
    await sayAndBack(page, ['好']);
    await expect.poll(() => page.evaluate(() => window.__lock)).toEqual({ req: 1, rel: 1 });
  });

  test('草稿不是字串時當作沒有草稿', async ({ page }) => {
    await open(page);
    await page.evaluate(() => addEventListener('pagehide', () => localStorage.setItem('draft', '{"a":1}')));
    await page.reload();
    await expect(page.locator('#input')).toHaveValue('');
  });

  test('清除後可以復原；開始打新的字就收掉提示', async ({ page }) => {
    await open(page);
    await page.fill('#input', '打了很久的一段話');
    await page.locator('#clearBtn').click();
    await expect(page.locator('#input')).toHaveValue('');
    await page.locator('#toastUndo').click();
    await expect(page.locator('#input')).toHaveValue('打了很久的一段話');

    await page.locator('#clearBtn').click();
    await expect(page.locator('#toast')).toBeVisible();
    await page.fill('#input', '新的');
    await expect(page.locator('#toast')).toBeHidden();
    // 本來就是空的，不用跳提示
    await page.fill('#input', '');
    await page.locator('#clearBtn').click();
    await expect(page.locator('#toast')).toBeHidden();
  });

  test('讀屏讀得到全螢幕的文字，也有返回按鈕', async ({ page }) => {
    await open(page);
    await page.fill('#input', '我聽不到');
    await page.locator('#showBtn').click();
    await expect(page.getByRole('dialog', { name: '我聽不到' })).toBeVisible();
    await expect(page.getByRole('button', { name: '點一下返回' })).toBeAttached();
  });

  test('雙指放大時輸入畫面不會縮短', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-chrome', '用 CDP 模擬縮放');
    await open(page);
    const vvh = () => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--vvh')));
    const before = await vvh();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    await expect.poll(() => page.evaluate(() => visualViewport.scale)).toBe(2);
    await page.waitForTimeout(100);
    expect(Math.abs((await vvh()) - before)).toBeLessThanOrEqual(2);
  });

  /** 用真的觸控事件滑動（Chromium） */
  async function swipe(page, context, from, to) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 12; i++) {
      const p = { x: from.x + ((to.x - from.x) * i) / 12, y: from.y + ((to.y - from.y) * i) / 12 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  test('管理模式：手指在常用句上可以捲動頁面，拖把手才是排序', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-chrome', '用 CDP 模擬觸控');
    const many = Array.from({ length: 60 }, (_, i) => `這是第${i}句常用的句子`);
    await open(page, { phrases: many });
    await page.locator('#manageBtn').tap();
    const grip = await page.locator('#phrases .chip .grip').first().boundingBox();
    const target = await page.locator('#phrases .chip').nth(2).boundingBox();
    await swipe(page, context,
      { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
      { x: target.x + target.width * 0.8, y: target.y + target.height / 2 });
    await expect.poll(async () => (await chipTexts(page, 'phrases')).slice(0, 3)).toEqual([many[1], many[2], many[0]]);
    expect(await page.evaluate(() => scrollY)).toBe(0);

    const text = await page.locator('#phrases .chip .t').nth(4).boundingBox();
    const at = { x: text.x + text.width / 2, y: text.y + text.height / 2 };
    await swipe(page, context, at, { x: at.x, y: at.y - 250 });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
    expect(await chipTexts(page, 'phrases')).toEqual([many[1], many[2], many[0], ...many.slice(3)]);
  });

  test('滑鼠可以拖整句排序', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', '只在桌面測');
    await open(page, { phrases: ['第一句', '第二句', '第三句'] });
    await page.locator('#manageBtn').click();
    const a = await page.locator('#phrases .chip .t').first().boundingBox();
    const c = await page.locator('#phrases .chip').nth(2).boundingBox();
    await page.mouse.move(a.x + 10, a.y + 10);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width * 0.9, c.y + c.height / 2, { steps: 12 });
    await page.mouse.up();
    expect(await chipTexts(page, 'phrases')).toEqual(['第二句', '第三句', '第一句']);
  });

  for (const width of [320, 360, 393]) {
    test(`寬 ${width}px：四顆小按鈕同一列，標題列按鈕不壓到句子`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await open(page);
      const check = () => page.evaluate(() => {
        const r = (el) => el.getBoundingClientRect();
        const four = ['clearBtn', 'saveBtn', 'sizeBtn', 'flipBtn'].map((id) => r(document.getElementById(id)));
        return {
          rows: new Set(four.map((b) => Math.round(b.top))).size,
          below: four[0].top >= r(document.getElementById('showBtn')).bottom,
          noOverflow: document.documentElement.scrollWidth <= innerWidth,
          labelClear: r(document.getElementById('manageBtn')).bottom <= r(document.querySelector('#phrases .chip')).top,
        };
      });
      const ok = { rows: 1, below: true, noOverflow: true, labelClear: true };
      expect(await check()).toEqual(ok);
      // 文字變長的狀態也要放得下
      await page.locator('#flipBtn').click();
      await page.fill('#input', '好');
      await page.locator('#saveBtn').click();
      expect(await check()).toEqual(ok);
    });
  }
});

test.describe('最近說過', () => {
  test('最多 15 句，最新的在前面', async ({ page }) => {
    await open(page);
    await sayAndBack(page, Array.from({ length: 17 }, (_, i) => `第${i}句`));
    const list = await chipTexts(page, 'history');
    expect(list).toHaveLength(15);
    expect(list[0]).toBe('第16句');
  });

  test('清空後可以復原', async ({ page }) => {
    await open(page);
    await sayAndBack(page, ['甲', '乙']);
    await page.locator('#clearHistBtn').click();
    await expect(page.locator('#history .empty')).toBeVisible();
    await page.locator('#toastUndo').click();
    expect(await chipTexts(page, 'history')).toEqual(['乙', '甲']);
  });
});

test.describe('離線', () => {
  test.use({ serviceWorkers: 'allow' });

  test('開過一次後離線也能開', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', '只在 Chromium 測 service worker 離線');
    await open(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
      }
    });
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#showBtn')).toBeVisible();
    await page.goto('./?from=homescreen');
    await expect(page.locator('#showBtn')).toBeVisible();
  });

  /** 等 service worker 接手這個頁面 */
  const controlled = (page) => page.waitForFunction(() => !!navigator.serviceWorker.controller);

  test('從帶參數的網址進來，也會更新首頁的快取', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '只在 Chromium 測 service worker');
    await open(page);
    await controlled(page);
    await page.evaluate(async () => {
      const cache = await caches.open('kan-wo-shuo-v2');
      await cache.put('./', new Response('<p id="old">舊版</p>', { headers: { 'Content-Type': 'text/html' } }));
    });
    await page.goto('./?from=share');
    await expect(page.locator('#old')).toBeVisible();   // 先給快取
    await expect(async () => {
      await page.goto('./?from=share');
      await expect(page.locator('#showBtn')).toBeVisible({ timeout: 300 });
    }).toPass({ timeout: 5000 });
    // 帶參數的網址不會另外存一份
    const keys = await page.evaluate(async () => (await (await caches.open('kan-wo-shuo-v2')).keys()).map((r) => r.url));
    expect(keys.filter((k) => k.includes('from='))).toEqual([]);
  });

  test('換了字型網址時，不會拿到舊的字型 CSS', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '只在 Chromium 測 service worker');
    await open(page);
    await controlled(page);
    const css = await page.evaluate(async () => {
      const cache = await caches.open('kan-wo-shuo-v2');
      const url = 'https://fonts.googleapis.com/css2?family=';
      await cache.put(url + 'old', new Response('舊的'));
      await cache.put(url + 'new', new Response('新的'));
      return (await fetch(url + 'new')).text();
    });
    expect(css).toBe('新的');
  });

  test('清舊快取時不動同網域其他專案的快取', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '只在 Chromium 測 service worker');
    await page.goto('./icons/icon.svg');   // 同網域但不會註冊 service worker 的頁面
    await page.evaluate(() => Promise.all([caches.open('kan-wo-shuo-v1'), caches.open('other-app-v1')]));
    await open(page);
    await controlled(page);
    expect((await page.evaluate(() => caches.keys())).sort()).toEqual(['kan-wo-shuo-v2', 'other-app-v1']);
  });
});

test.describe('SEO 與結構化資料', () => {
  test('包含必要的 Meta、Canonical、H1 與合法 JSON-LD', async ({ page }) => {
    await open(page);
    await expect(page).toHaveTitle(/看我說/);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://ivantw829.github.io/kan-wo-shuo/');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /全螢幕/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /icons\/og-image\.png$/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');

    const schemas = await page.evaluate(() =>
      [...document.querySelectorAll('script[type="application/ld+json"]')].map((el) => JSON.parse(el.textContent))
    );
    expect(schemas.some((s) => s['@type'] === 'WebApplication')).toBe(true);
    const faq = schemas.find((s) => s['@type'] === 'FAQPage');
    expect(faq).toBeTruthy();
    const aboutText = await page.locator('#about').textContent();
    for (const q of faq.mainEntity) {
      expect(aboutText).toContain(q.name);
    }
  });
});

test.describe('安裝到主畫面', () => {
  test('一般瀏覽器預設不顯示；收到 beforeinstallprompt 才出現，點了呼叫 prompt 並隱藏', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'iphone-safari', 'iPhone 會直接顯示說明，另外測');
    await open(page);
    await expect(page.locator('#installWrap')).toBeHidden();
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true });
      window.__prompted = 0;
      e.prompt = () => { window.__prompted++; return Promise.resolve(); };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(e);
    });
    await expect(page.locator('#installWrap')).toBeVisible();
    await page.locator('#installBtn').click();
    await expect(page.locator('#installWrap')).toBeHidden();
    expect(await page.evaluate(() => window.__prompted)).toBe(1);
  });

  test('iPhone：顯示入口，點了展開「加入主畫面」說明', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'iphone-safari', '只在 iPhone 測');
    await open(page);
    await expect(page.locator('#installWrap')).toBeVisible();
    await expect(page.locator('#iosInstallHint')).toBeHidden();
    await page.locator('#installBtn').click();
    await expect(page.locator('#iosInstallHint')).toBeVisible();
    await expect(page.locator('#installBtn')).toHaveAttribute('aria-expanded', 'true');
  });

  test('appinstalled 後隱藏入口並提示', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      document.getElementById('installWrap').hidden = false;
      window.dispatchEvent(new Event('appinstalled'));
    });
    await expect(page.locator('#installWrap')).toBeHidden();
    await expect(page.locator('#toast')).toContainText('已安裝');
  });

  test('manifest 的截圖存在且尺寸正確', async ({ page }) => {
    const manifest = JSON.parse(await readFile('manifest.webmanifest', 'utf8'));
    expect(manifest.screenshots.map((s) => s.form_factor).sort()).toEqual(['narrow', 'wide']);
    for (const s of manifest.screenshots) {
      const png = await readFile(s.src);
      // PNG IHDR：寬高在第 16、20 個位元組
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(s.sizes);
    }
    for (const icon of manifest.icons) {
      const res = await page.request.get(icon.src);
      expect(res.ok()).toBe(true);
    }
  });
});

test.describe('手機', () => {
  test('觸控裝置從全螢幕返回不會聚焦輸入框（不跳鍵盤）；桌面會', async ({ page }, testInfo) => {
    await open(page);
    await page.evaluate(() => {
      document.getElementById('input').value = '好';
      document.getElementById('showBtn').click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
    if (testInfo.project.name === 'desktop-chromium') expect(focused).toBe('input');
    else expect(focused).not.toBe('input');
  });

  test('常用句的 × 點擊熱區至少 44px', async ({ page }) => {
    await open(page);
    await page.locator('#manageBtn').click();
    const size = await page.evaluate(() => {
      const x = document.querySelector('#phrases .chip .x');
      const r = x.getBoundingClientRect();
      const inset = parseFloat(getComputedStyle(x, '::after').top);
      return Math.min(r.width, r.height) - inset * 2;
    });
    expect(size).toBeGreaterThanOrEqual(44);
  });
});
