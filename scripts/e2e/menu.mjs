// Ayudas de los recorridos para la navegación nueva (consola con secciones plegables y app con destino «Más»).
// Valen con el menú entero o plegado: si el enlace no se ve, lo buscan con el buscador del menú.
const nav = (page) => page.locator('nav[aria-label="Principal"]');

/** Entra en una sección de la consola por su enlace del menú. `opciones` es lo que se pasaría a getByRole("link", {...}). */
export async function irMenu(page, nombre, opciones = {}) {
  const enlace = nav(page).getByRole("link", { name: nombre, ...opciones }).first();
  if (await enlace.isVisible().catch(() => false)) return enlace.click();
  await page.locator("#buscar-menu").fill(typeof nombre === "string" ? nombre : nombre.source.replace(/[\\^$]/g, ""));
  await nav(page).locator(".menu-resultados").getByRole("link", { name: nombre, ...opciones }).first().click();
}

/** Cuántos enlaces del menú de la consola tienen ese nombre, estén plegados o no. */
export const cuentaMenu = (page, nombre, opciones = {}) => nav(page).getByRole("link", { name: nombre, includeHidden: true, ...opciones }).count();

/** Abre «Más» de la app, entra en un destino y la hoja se cierra sola al navegar. */
export async function irMas(page, nombre, opciones = { exact: true }) {
  await page.getByTestId("abrir-mas").click();
  await page.getByTestId("hoja-mas").getByRole("link", { name: nombre, ...opciones }).click();
}

/** Cuántos enlaces con ese nombre ofrece la hoja «Más» (la abre y la cierra). */
export async function cuentaMas(page, nombre, opciones = { exact: true }) {
  await page.getByTestId("abrir-mas").click();
  const n = await page.getByTestId("hoja-mas").getByRole("link", { name: nombre, ...opciones }).count();
  await page.keyboard.press("Escape");
  return n;
}
