import { expect, test } from "@playwright/test";

test("el cilindro responde al radio y permite revelar la resolución", async ({ page }) => {
  await page.goto("/#/clase-modelo/cilindro");
  await expect(page.getByRole("heading", { name: "Volumen y capacidad del cilindro" })).toBeVisible();
  await expect(page.getByText("V = πr²h = 90π cm³", { exact: true })).toBeVisible();
  const radio = page.getByRole("slider", { name: "Variable r" });
  await radio.focus();
  await radio.press("ArrowRight");
  await radio.press("ArrowRight");
  await radio.press("ArrowRight");
  await expect(page.getByText("V = πr²h = 360π cm³", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Resuelve paso a paso" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ver resolución paso a paso" }).click();
  await expect(page.getByText(/sí caben 600 mL en el cilindro ideal/i)).toBeVisible();
});
