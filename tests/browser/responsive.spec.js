import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("test-role"))
      localStorage.setItem("test-role", "admin");
  });
});

test("dates use DD/MM/YY and remain inside their cards at narrow widths", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [route, label] of [
      ["/sales/juice-hut", "Sales date"],
      ["/dashboard", "From"],
      ["/expenses", "Expense date"],
      ["/sales-records", "Sales date"],
    ]) {
      await page.goto(route);
      if (route === "/dashboard") {
        await page.getByLabel("Report period").waitFor();
        const datesToggle = page.getByRole("button", {
          name: "Dates",
          exact: true,
        });
        if (await datesToggle.isVisible()) await datesToggle.click();
      }
      const input = page.getByLabel(label, { exact: true });
      await expect(input).toBeAttached();
      await input.fill("2026-09-07");
      await expect(input.locator("..")).toContainText("07/09/26");
      const bounds = await input.evaluate((element) => {
        const inputRect = element.getBoundingClientRect();
        const card = element.closest(".panel").getBoundingClientRect();
        return {
          left: inputRect.left,
          right: inputRect.right,
          cardLeft: card.left,
          cardRight: card.right,
          scroll: document.documentElement.scrollWidth,
          viewport: innerWidth,
        };
      });
      expect(bounds.left).toBeGreaterThanOrEqual(bounds.cardLeft);
      expect(bounds.right).toBeLessThanOrEqual(bounds.cardRight);
      expect(bounds.scroll).toBeLessThanOrEqual(bounds.viewport);
      if (width === 390 && route === "/sales/juice-hut")
        await page.screenshot({
          path: info.outputPath("sales-mobile.png"),
          fullPage: true,
        });
    }
  }
  expect(errors).toEqual([]);
});

test("charts show weekdays and signed POS differences without .00", async ({
  page,
}, info) => {
  await page.goto("/dashboard");
  await expect(
    page.getByRole("button", { name: "Export Excel" }),
  ).toBeEnabled();
  const metric = page.getByRole("combobox", { name: "Sales metric" });
  if (await metric.isVisible()) {
    await metric.selectOption("remaining");
  } else {
    await page
      .locator(".studio-metric-tabs")
      .getByRole("button", { name: "Difference from POS" })
      .click();
  }
  await page.getByRole("button", { name: "Daily totals", exact: true }).click();
  const chart = page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Difference from POS",
      exact: true,
    }),
  });
  await expect(chart).toContainText("-₹150");
  await expect(chart).not.toContainText("₹150.00");
  await expect(
    chart.locator("svg[role=group] text").filter({ hasText: "Mon" }),
  ).toHaveCount(1);
  const bar = chart.locator("svg[role=group]").getByRole("button").first();
  await expect(bar.locator("text")).toHaveText("-₹50");
  await bar.click();
  await expect(chart.getByRole("status")).toContainText("-₹50");
  await chart.getByRole("button", { name: "Dismiss bar details" }).click();
  await expect(chart.getByRole("status")).toHaveCount(0);
  await bar.focus();
  await page.keyboard.press("Enter");
  await expect(chart.getByRole("status")).toContainText("-₹50");
  await expect(
    page.getByRole("heading", { name: "Sales outside POS", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "POS shortfall", exact: true }),
  ).toHaveCount(0);
  await chart.getByText("View exact values", { exact: true }).click();
  await expect(chart.locator("tbody tr").first()).toContainText(
    /\d{2}\/\d{2}\/\d{2}/,
  );
  await page.screenshot({
    path: info.outputPath("dashboard.png"),
    fullPage: true,
  });
});

test("all shops are visible, theme persists and inventory actions fit mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/dashboard");
  const chart = page.locator(".analytics-panel");
  await expect(chart).toBeVisible();
  for (const name of [
    "The Juice Hut",
    "Bubble Tea N Cotton Candy",
    "Coffee N Candy",
  ]) {
    await expect(
      chart.locator(".store-summary").filter({ hasText: name }),
    ).toBeVisible();
  }
  await chart.getByRole("button", { name: "By store" }).click();
  await expect(chart.locator(".comparison-track")).toHaveCount(3);
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("navigation", { name: "Quick navigation" })
    .getByRole("link", { name: "Stock" })
    .click();
  const card = page.getByRole("article").filter({ hasText: "Sugar" });
  await expect(card).toBeVisible();
  const actions = await card
    .locator(".stock-actions button")
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const { top, left, right, width } = button.getBoundingClientRect();
        return { top, left, right, width };
      }),
    );
  expect(actions).toHaveLength(3);
  for (const action of actions) {
    expect(action.top).toBe(actions[0].top);
    expect(action.width).toBeCloseTo(actions[0].width, 1);
    expect(action.right).toBeLessThanOrEqual(320);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await card.getByRole("button", { name: "Stock movements" }).click();
  await expect(card.getByText("Opening stock", { exact: true })).toBeVisible();
});

test("inventory metrics and actions stay aligned at common phone widths", async ({
  page,
}) => {
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/inventory");
    await expect(page.locator(".stock-card").first()).toBeVisible();
    const positions = await page
      .locator(".studio-stock-kpis > section")
      .evaluateAll((elements) =>
        elements.map((element) => element.getBoundingClientRect().top),
      );
    expect(positions).toHaveLength(3);
    expect(new Set(positions).size).toBe(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("login stays usable at narrow widths in both themes", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("test-role", "guest"));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/login");
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toBeVisible();
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
