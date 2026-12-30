import { test, expect } from "@playwright/test";

import { APP_ROOT } from "./common.js";

test("has title", async ({ page }) => {
    await page.goto(APP_ROOT);
    await expect(page).toHaveTitle(/Meet Online/);
});

test("has home, login, and signup links", async ({ page }) => {
    await page.goto(APP_ROOT);
    const nav = page.locator("nav");
    await expect(nav.getByRole("button", { name: "Home" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Login" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Sign up" })).toBeVisible();
});

test("clicking /login takes user to /login page", async ({ page }) => {
    await page.goto(APP_ROOT);
    const navLogin = page.locator("nav").getByRole("button", { name: "Login" });
    await expect(navLogin).toBeVisible();
    await navLogin.click();
    await page.waitForURL("**/login");
    expect(page.url().endsWith("/login")).toBe(true);
    await expect(page.getByText("Welcome back")).toBeVisible();
    await expect(page.getByPlaceholder("Enter your username")).toBeVisible();
    await expect(page.locator("input#login_username")).toBeVisible();
});

test("clicking /signup takes user to /signup page", async ({ page }) => {
    await page.goto(APP_ROOT);
    const navSignup = page.locator("nav").getByRole("button", { name: "Sign up" });
    await expect(navSignup).toBeVisible();
    await navSignup.click();
    await page.waitForURL("**/signup");
    expect(page.url().endsWith("/signup")).toBe(true);
    await expect(page.getByText("Create an account")).toBeVisible();
    await expect(page.getByPlaceholder("Choose a username")).toBeVisible();
    await expect(page.locator("input#signup_username")).toBeVisible();
});
