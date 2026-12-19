const { test, expect } = require("@playwright/test");

test("localhost refresh cookie is set correctly and survives browser refresh", async ({
  page,
}) => {
  const email = "local-cookie@example.com";
  const password = "StrongPass123!";

  const loginResult = await page.evaluate(
    async ({ email, password }) => {
      const response = await fetch("http://localhost/api/v1/user/auth/login/", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const text = await response.text();
      return {
        status: response.status,
        text: text.slice(0, 400),
        setCookieHeader: response.headers.get("set-cookie"),
      };
    },
    { email, password },
  );

  expect(loginResult.status).toBe(200);
  expect(loginResult.setCookieHeader).toContain("refresh_token=");

  const cookies = await page.context().cookies();
  const refreshCookie = cookies.find(
    (cookie) => cookie.name === "refresh_token",
  );

  expect(refreshCookie).toBeTruthy();
  expect(refreshCookie.secure).toBe(false);
  expect(refreshCookie.httpOnly).toBe(true);
  expect(refreshCookie.sameSite).toBe("Lax");

  await page.goto("http://localhost/");
  await expect(page).toHaveURL(/http:\/\/localhost\//);

  const freshCookies = await page.context().cookies();
  const refreshedCookie = freshCookies.find(
    (cookie) => cookie.name === "refresh_token",
  );
  expect(refreshedCookie).toBeTruthy();
});
