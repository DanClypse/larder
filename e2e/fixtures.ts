import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';

/** axe rule tags that together make up WCAG 2.2 level AA (AC-62). */
export const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** One axe finding, reduced to what a failing test message needs. */
export interface A11yViolation {
  /** axe rule id, such as `image-alt`. */
  id: string;
  /** Short description of the rule. */
  help: string;
  /** How many elements break the rule. */
  count: number;
}

/** Fixtures every end-to-end test gets from {@link test}. */
export interface LarderFixtures {
  /**
   * When true, requests to other hosts are still blocked and recorded but do not fail the test.
   * Only the tests of this fixture set it.
   */
  allowOutsideRequests: boolean;
  /** URLs of every request to a host other than the Larder server; each one was blocked. */
  outsideRequests: string[];
  /** Runs axe with the WCAG 2.2 AA tags on the current page and returns its violations. */
  scanA11y: () => Promise<A11yViolation[]>;
  /** Fails the test when the current page has any WCAG 2.2 AA violation that axe finds. */
  expectAccessible: () => Promise<void>;
}

/**
 * Playwright `test` with Larder's fixtures. Every test blocks and records requests to other
 * hosts and fails at the end if there were any (AC-64, RISK-09).
 */
export const test = base.extend<LarderFixtures>({
  allowOutsideRequests: [false, { option: true }],
  outsideRequests: [
    async ({ context, baseURL, allowOutsideRequests }, use) => {
      const larder = new URL(baseURL ?? 'http://localhost').origin;
      const outside: string[] = [];
      // Every request from any page of the context passes here; other hosts never get one.
      await context.route('**/*', async (route) => {
        const url = route.request().url();
        if (new URL(url).origin === larder) {
          await route.continue();
          return;
        }
        outside.push(url);
        await route.abort('blockedbyclient');
      });
      await use(outside);
      if (!allowOutsideRequests) {
        expect(outside, 'requests to hosts other than the Larder server (AC-64)').toEqual([]);
      }
    },
    { auto: true },
  ],
  scanA11y: async ({ page }, use) => {
    await use(async () => {
      const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
      return results.violations.map((v) => ({ id: v.id, help: v.help, count: v.nodes.length }));
    });
  },
  expectAccessible: async ({ scanA11y }, use) => {
    await use(async () => {
      expect(await scanA11y(), 'WCAG 2.2 AA violations found by axe (AC-62)').toEqual([]);
    });
  },
});

export { expect };
