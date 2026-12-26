import { test, expect } from "@playwright/test";

test("renders landing page and navigates to login", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText(/Job AI Tracker/i);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
});

test("renders forgot password flow", async ({ page }) => {
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: /forgot password/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /send reset link/i })).toBeVisible();
});
