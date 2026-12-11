import { test, expect } from '@playwright/test';

test.describe('Contract Track A: Minimal Toggle & Collapsing Specifications', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/test/e2e/harness/contract.html');
    await page.waitForFunction(
      () => (window as unknown as { __harnessReady?: boolean }).__harnessReady === true
    );
  });

  test('should toggle minimal mode when clicking close button and restore when clicking minimal badge', async ({
    page
  }) => {
    const closeBtn = page.locator('#btn-close');
    const minimalBtn = page.locator('.aw-minimal');

    // 1. 點擊收合按鈕
    await closeBtn.click();

    // 驗證 isMinimal 狀態變更，懸浮球顯示
    await expect(minimalBtn).toHaveCSS('display', 'flex');

    // 2. 點擊懸浮球展開
    await minimalBtn.click();

    // 驗證懸浮球隱藏
    await expect(minimalBtn).toHaveCSS('display', 'none');
  });

  test('should trigger onMinimalTrigger callback when minimal state changes', async ({
    page
  }) => {
    // 重新以自訂 onMinimalTrigger 初始化
    await page.evaluate(async () => {
      const win = window as unknown as {
        __minimalTriggers: boolean[];
        initHarness: (opts?: Record<string, unknown>) => Promise<unknown>;
      };
      win.__minimalTriggers = [];
      await win.initHarness({
        onMinimalTrigger: (isMinimal: boolean) => {
          win.__minimalTriggers.push(isMinimal);
        }
      });
    });

    // 等待初始化就緒並清空初始 trigger 紀錄
    await page.waitForFunction(
      () => (window as unknown as { __harnessReady?: boolean }).__harnessReady === true
    );
    await page.evaluate(() => {
      (
        window as unknown as { __minimalTriggers: boolean[] }
      ).__minimalTriggers = [];
    });

    // 點擊收起
    await page.locator('#btn-close').click();

    // 點擊展開
    await page.locator('.aw-minimal').click();

    // 驗證回呼按順序觸發 [true, false]
    const triggers = await page.evaluate(
      () => (window as unknown as { __minimalTriggers: boolean[] }).__minimalTriggers
    );
    expect(triggers).toEqual([true, false]);
  });

  test('should support programmatic showMinimalEl and hideMinimalEl API methods', async ({
    page
  }) => {
    const minimalBtn = page.locator('.aw-minimal');

    await page.evaluate(() => {
      const widget = (
        window as unknown as {
          aiAvatarWidget?: {
            showMinimalEl: () => void;
            hideMinimalEl: () => void;
          };
        }
      ).aiAvatarWidget;
      widget?.showMinimalEl();
    });
    await expect(minimalBtn).toHaveAttribute('css-is-minimal', 'true');
    await expect(minimalBtn).toHaveCSS('display', 'flex');

    await page.evaluate(() => {
      const widget = (
        window as unknown as {
          aiAvatarWidget?: {
            hideMinimalEl: () => void;
          };
        }
      ).aiAvatarWidget;
      widget?.hideMinimalEl();
    });
    await expect(minimalBtn).toHaveAttribute('css-is-minimal', 'false');
    await expect(minimalBtn).toHaveCSS('display', 'none');
  });
});
