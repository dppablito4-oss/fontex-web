import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });

test("abre GeoCrochet desde Lienzo y comparte el tema de Fontex", async ({ page }, info) => {
  await page.goto("/#/lienzo");
  const product = page.getByRole("navigation", { name: "Áreas de Fontex" });
  await product.getByRole("link", { name: "GeoCrochet", exact: true }).click();
  await expect(page).toHaveURL(/#\/geocrochet$/);
  await expect(product.getByRole("link", { name: "GeoCrochet", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(product.getByRole("link", { name: "Mi espacio" })).toHaveAttribute("href", "#/inicio");
  await expect(page.getByRole("heading", { name: "Cubo", exact: true })).toBeVisible();

  const initiallyDark = info.project.name !== "desktop-light";
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", initiallyDark ? "dark" : "light");
  await page.getByRole("button", { name: initiallyDark ? "Activar tema claro" : "Activar tema oscuro" }).click();
  const color = initiallyDark ? "rgb(21, 128, 61)" : "rgb(34, 197, 94)";
  await expect(page.getByRole("button", { name: "Exportar", exact: true })).toHaveCSS("background-color", color);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await product.getByRole("link", { name: "Aprender", exact: true }).click();
  await expect(page).toHaveURL(/#\/demo$/);
  await expect(root).toHaveAttribute("data-theme", initiallyDark ? "light" : "dark");
  await expect(product.getByRole("link", { name: "GeoCrochet", exact: true })).toBeVisible();
});

test("calcula y exporta el cubo de 10 cm dentro de Fontex", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "La comprobación de exportación es la misma en ambos diseños.");
  await page.goto("/#/geocrochet");
  await expect(page.getByText("600 cm²", { exact: true })).toBeVisible();
  await expect(page.getByText(/1[.\s]?000 cm³/).first()).toBeVisible();
  await expect(page.locator("[data-geocrochet-viewer] canvas")).toBeVisible();
  const studio = page.getByRole("navigation", { name: "Vistas del sólido" });
  await studio.getByRole("button", { name: "Desarrollo", exact: true }).click();
  const netFace = page.getByRole("button", { name: /Seleccionar cara/ }).first();
  await netFace.click();
  await expect(netFace).toHaveAttribute("aria-pressed", "true");

  await studio.getByRole("button", { name: "Patrón", exact: true }).click();
  const rows = page.locator(".geocrochet tbody tr");
  await expect(rows).toHaveCount(22);
  await expect(rows.first()).toContainText("21 cad");
  await expect(rows.first().getByRole("cell").last()).toHaveText("20");
  await studio.getByRole("button", { name: "Construir", exact: true }).click();
  await expect(page.getByText("12 correspondencias de costura")).toBeVisible();

  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /PDF · Cuaderno/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.pdf$/i);
  const path = await file.path();
  expect((await readFile(path)).subarray(0, 5).toString()).toBe("%PDF-");
});

test("abre la academia integrada desde la barra de GeoCrochet", async ({ page }) => {
  await page.goto("/#/geocrochet");
  await page.getByRole("navigation", { name: "Herramientas de GeoCrochet" }).getByRole("button", { name: "Aprender" }).click();
  await expect(page.getByRole("heading", { name: "Academia de crochet" })).toBeVisible();
  await expect(page.locator(".academy svg[role='img']")).toBeVisible();
});

test("el catálogo y las texturas se editan desde el lienzo", async ({ page }) => {
  await page.goto("/#/geocrochet");
  const tools = page.getByRole("navigation", { name: "Herramientas de GeoCrochet" });
  await tools.getByRole("button", { name: "Sólidos" }).click();
  const library = page.getByRole("dialog", { name: "Biblioteca de sólidos" });
  await expect(library.getByRole("textbox", { name: "Buscar un sólido" })).toBeFocused();
  await library.getByRole("textbox", { name: "Buscar un sólido" }).fill("cilindro");
  await library.getByRole("button", { name: "Cilindro", exact: true }).click();
  await expect(library).toBeHidden();
  await expect(page.getByRole("heading", { name: "Cilindro", exact: true })).toBeVisible();

  await tools.getByRole("button", { name: "Material" }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const tile = inspector.getByRole("img", { name: "Vista previa ampliada de los puntos" });
  await expect(tile).toBeVisible();
  const wool = await tile.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await inspector.getByRole("combobox", { name: "Fibra", exact: true }).selectOption("cotton");
  await expect.poll(() => tile.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())).not.toBe(wool);
  await inspector.getByRole("slider", { name: "Relieve visual" }).fill("75");
  await expect(inspector.getByText("75 %")).toBeVisible();
  await inspector.getByText("Cómo se hace la textura", { exact: true }).click();
  await expect(inspector.getByText(/mosaico/)).toBeVisible();
  await inspector.getByRole("button", { name: "Cerrar inspector" }).click();
  await expect(inspector).toBeHidden();
  await page.getByRole("combobox", { name: "Modo de visualización" }).selectOption("math");
});
