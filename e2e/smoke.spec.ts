import { expect, test } from "@playwright/test";

test("홈 화면이 열리고 빈 상태와 잘못된 URL 오류가 보인다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("URL → Markdown");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Markdown으로"
  );
  await expect(page.getByText("아직 변환한 페이지가 없습니다")).toBeVisible();

  await page.getByLabel("웹 페이지 URL").fill("not a url");
  await page.getByRole("button", { name: "변환" }).click();
  await expect(page.locator("[data-slot=field-error]")).toContainText("올바른 URL이 아닙니다");
});
