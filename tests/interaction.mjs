// Run against a local Vite server with Playwright on NODE_PATH and Chrome installed.
// node tests/interaction.mjs http://127.0.0.1:53917/
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL(process.argv[2]);
assert.equal(url.hostname, '127.0.0.1');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const width of [390, 1440]) {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    const byText = text => page.getByText(text, { exact: true }).filter({ visible: true }).first();
    const click = text => byText(text).click();
    const field = suffix => page.locator(`[id$="-${suffix}"]`);
    const button = name => page.getByRole('button', { name, exact: true });
    await page.goto(url.href);
    await click('体验示例命盘');

    if (!mobile) await click('保存到本机');
    const flowDate = page.locator('#flow-date-input');
    await click('流月');
    for (const [from, step, to] of [
      ['2026-01-31', '下一月', '2026-02-28'],
      ['2026-03-31', '上一月', '2026-02-28'],
      ['2024-01-31', '下一月', '2024-02-29'],
    ]) {
      await flowDate.fill(from);
      await button(step).click();
      assert.equal(await flowDate.inputValue(), to);
    }
    await click('流年');
    await button('下一年').click();
    assert.equal(await flowDate.inputValue(), '2025-02-28');
    await flowDate.fill('1991-01-01');

    if (mobile) {
      await click('十二宫清单');
      const cards = page.locator('.palace-list-grid button');
      await cards.first().focus();
      for (const key of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft']) {
        const visited = new Set();
        for (let i = 0; i < 12; i++) {
          const branch = await page.locator('.palace-list-grid :focus').getAttribute('data-branch');
          visited.add(branch);
          await page.keyboard.press(key);
          await page.waitForFunction(prev => document.activeElement?.dataset.branch &&
            document.activeElement.dataset.branch !== prev, branch);
        }
        assert.equal(visited.size, 12);
      }
    }

    await click('修改资料');
    await field('name').fill('虚构甲');
    await field('solar-date').fill('1990-07-10');
    await field('time').fill('12:30');
    await page.getByRole('button', { name: /按夏令时减/ }).click();
    await field('solar-date').fill('1990-07-11');
    assert.equal(await page.getByRole('button', { name: /恢复 12:30/ }).count(), 0);
    await field('solar-date').fill('1990-07-10');
    await field('approx').selectOption('00:30');
    const shift = page.getByRole('button', { name: /按夏令时减/ });
    const undo = page.getByRole('button', { name: /恢复 .*00:30/ });
    await shift.click();
    assert.equal(await field('solar-date').inputValue(), '1990-07-09');
    assert.equal(await field('time').inputValue(), '23:30');
    await click('真太阳时');
    await field('std').fill('8');
    assert.equal(await field('act').isDisabled(), true);
    await undo.click();
    assert.equal(await field('solar-date').inputValue(), '1990-07-10');
    assert.equal(await field('approx').inputValue(), '00:30');
    await field('act').fill('9');
    assert.equal(await shift.count(), 0);
    await click('钟表时间');
    await shift.click();
    await click('出生时间不确定，查看多个候选时辰');
    assert.equal(await field('solar-date').inputValue(), '1990-07-10');
    await click('出生时间不确定，查看多个候选时辰');
    await shift.click();
    await field('solar-date').fill('2023-04-19');
    assert.equal(await undo.count(), 0);
    await click('农历');
    await field('lunar-day').fill('30');
    await page.getByText(/该农历月为小月/).waitFor();
    await field('lunar-day').fill('29');
    await byText('对应公历 2023-04-19').waitFor();
    await click('生成我的命盘');
    assert.equal(await button('本命').getAttribute('aria-pressed'), 'true');
    await click('流月');
    assert.ok(await flowDate.inputValue() >= '2023-04-19');

    if (mobile) await click('导航');
    await click('双人合盘');
    const summary = '手动录入 / 修改命盘 B 的出生资料';
    const submit = '生成对方命盘并合盘';
    await click(summary);
    await field('name').fill('测试B');
    await field('gender').selectOption('female');
    await field('solar-date').fill('1995-03-14');
    await click('出生时间不确定，查看多个候选时辰');
    await click(submit);
    const choices = page.getByRole('button', { name: /时 .*命宫/ });
    assert.equal(await choices.count(), 13);
    await choices.last().click();
    assert.equal(await page.locator('button[aria-pressed=true]').and(choices).count(), 1);
    await click(summary);
    assert.equal(await field('name').isVisible(), false);
    await click(summary);
    await field('name').fill('虚构乙');
    assert.equal(await choices.count(), 0);
    await click(submit);
    const stale = await choices.first().elementHandle();
    await click('A ⇄ B 互换视角');
    assert.equal(await choices.count(), 0);
    assert.equal(await stale.evaluate(node => node.isConnected), false);
    await byText('命盘 A · 虚构乙').waitFor();
    assert.equal(await field('name').inputValue(), '虚构甲');
    await click('恢复当前排盘');
    await byText('命盘 A · 虚构甲').waitFor();
    assert.equal(await field('name').inputValue(), '虚构乙');
    assert.equal(await field('name').isVisible(), false);
    if (!mobile) {
      await click(summary);
      await click('真太阳时');
      await click(submit);
      await page.getByRole('alert').filter({ hasText: '真太阳时校正需要' }).waitFor();
      await button('示例命盘（虚构）（1990-01-01）').click();
      assert.equal(await page.getByRole('alert').count(), 0);
      assert.equal(await field('name').inputValue(), '示例命盘（虚构）');
      await click(summary);
      await click('出生时间不确定，查看多个候选时辰');
      await click(submit);
      assert.equal(await choices.count(), 13);
      await button('示例命盘（虚构）').click();
      assert.equal(await choices.count(), 0);
      assert.equal(await field('name').isVisible(), false);
    }
    // The first DST day rolls back outside the advisory interval. Undo must
    // still be available after saving and reloading the adjusted chart.
    await page.goto(url.href);
    await click('体验示例命盘');
    await click('修改资料');
    await field('name').fill('虚构丙');
    await field('solar-date').fill('1990-04-15');
    await field('approx').selectOption('00:30');
    await shift.click();
    await click('生成我的命盘');
    await click('保存到本机');
    await page.reload();
    await click('虚构丙');
    await click('修改资料');
    assert.equal(await field('solar-date').inputValue(), '1990-04-14');
    await undo.click();
    assert.equal(await field('solar-date').inputValue(), '1990-04-15');
    assert.equal(await field('approx').inputValue(), '00:30');
    assert.deepEqual(errors, []);
    console.log(`Chrome ${width}px passed`);
    await page.close();
  }
} finally {
  await browser.close();
}
