#!/usr/bin/env node
/**
 * Screenshot + mobile UX audit.
 *
 * Logs in as the DEV test user, visits each app page at several viewports and
 * color-schemes, writes screenshots to /tmp/notaku-screens, and prints a table
 * of audit numbers:
 *   - horizontal scroll (scrollWidth > innerWidth) per page
 *   - count of interactive elements <44px tap target
 */

import { chromium, devices } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3000";
const EMAIL = "rajihkharissuha120701@gmail.com";
const PASSWORD = "Rajih123456789";
const OUT = "/tmp/notaku-screens";

const viewports = [
  { name: "iphone14",   device: devices["iPhone 14"] },
  { name: "pixel7",     device: devices["Pixel 7"]   },
  { name: "tablet-768", viewport: { width: 768,  height: 1024 }, deviceScaleFactor: 2, isMobile: false },
  { name: "desktop-1280", viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, isMobile: false },
];

const pages = [
  { name: "dashboard", path: "/dashboard" },
  { name: "invoices",  path: "/invoices"  },
  { name: "clients",   path: "/clients"   },
  { name: "account",   path: "/account"   },
];

const schemes = ["light", "dark"];

await fs.mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

async function login(context) {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await Promise.all([
    page.waitForURL(/\/dashboard/, { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.close();
}

const results = [];

for (const vp of viewports) {
  for (const scheme of schemes) {
    const ctxOpts = {
      ...(vp.device ?? {}),
      viewport: vp.viewport ?? vp.device?.viewport,
      deviceScaleFactor: vp.deviceScaleFactor ?? vp.device?.deviceScaleFactor ?? 1,
      isMobile: vp.isMobile ?? vp.device?.isMobile ?? false,
      hasTouch: vp.isMobile ?? vp.device?.hasTouch ?? false,
      colorScheme: scheme,
      ignoreHTTPSErrors: true,
    };
    const context = await browser.newContext(ctxOpts);
    await login(context);

    for (const pg of pages) {
      const page = await context.newPage();
      // Force theme via data-theme so the theme-switcher's effect applies consistently
      await page.addInitScript((s) => {
        try { localStorage.setItem("notaku.theme", s); } catch {}
      }, scheme);
      await page.goto(`${BASE}${pg.path}`, { waitUntil: "networkidle" });
      // Apply data-theme in case the app runs JS to set it only on client
      await page.evaluate((s) => {
        document.documentElement.dataset.theme = s;
      }, scheme);
      await page.waitForTimeout(400);

      const audit = await page.evaluate(() => {
        const tooSmall = [];
        const selectors = 'a, button, [role="button"], [role="tab"], input, select, textarea';
        for (const el of document.querySelectorAll(selectors)) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue; // hidden
          const style = getComputedStyle(el);
          if (style.visibility === "hidden" || style.display === "none") continue;
          if (r.width < 44 || r.height < 44) {
            tooSmall.push({
              tag: el.tagName.toLowerCase(),
              text: (el.textContent || "").trim().slice(0, 40),
              w: Math.round(r.width),
              h: Math.round(r.height),
            });
          }
        }
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          hasHScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
          tooSmall,
          tooSmallCount: tooSmall.length,
        };
      });

      const file = path.join(OUT, `${vp.name}-${scheme}-${pg.name}.png`);
      await page.screenshot({ path: file, fullPage: true });

      results.push({
        page: pg.name,
        viewport: vp.name,
        scheme,
        hScroll: audit.hasHScroll,
        scrollWidth: audit.scrollWidth,
        innerWidth: audit.innerWidth,
        tooSmall: audit.tooSmallCount,
        file,
      });

      await page.close();
    }
    await context.close();
  }
}

await browser.close();

// Print table
console.log("\n=== AUDIT RESULTS ===");
console.log("page\t\tviewport\tscheme\thScroll\tbelow44");
for (const r of results) {
  console.log(
    `${r.page.padEnd(10)}\t${r.viewport.padEnd(14)}\t${r.scheme}\t${r.hScroll ? "YES" : "no"}\t${r.tooSmall}`,
  );
}
console.log(`\nScreenshots → ${OUT}`);

// Write JSON for later inspection
await fs.writeFile(path.join(OUT, "audit.json"), JSON.stringify(results, null, 2));
