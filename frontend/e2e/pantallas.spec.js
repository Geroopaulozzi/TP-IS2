// S4-04 · Todas las pantallas se ven y se usan bien a 360 px y a 1280 px (HU-13).
// Para cada pantalla: que no haya scroll horizontal, que los botones se puedan tocar
// cómodamente y una captura en e2e/capturas/<celular|pc>/.
import { expect, test } from '@playwright/test'

const MANANA = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
const ALTO_MINIMO_TOCABLE = 36 // px; los controles principales tienen 44 (--alto-control)

async function entrar(page, usuario, password) {
  await page.goto('/login')
  await page.getByLabel('Usuario o mail').fill(usuario)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Buscar aulas' })).toBeVisible()
}

// Lo que se revisa en cada pantalla
async function revisar(page, testInfo, nombre) {
  await page.waitForLoadState('networkidle')
  const { anchoPagina, anchoVentana } = await page.evaluate(() => ({
    anchoPagina: document.documentElement.scrollWidth,
    anchoVentana: window.innerWidth,
  }))
  expect(anchoPagina, `${nombre}: no tiene que haber scroll horizontal`).toBeLessThanOrEqual(anchoVentana)

  // Botones y links con forma de botón visibles: lo bastante altos para tocarlos
  const chicos = await page.evaluate((minimo) =>
    [...document.querySelectorAll('button, .btn')]
      .filter((el) => el.offsetParent !== null)
      .filter((el) => el.getBoundingClientRect().height < minimo)
      .map((el) => el.textContent.trim()),
  ALTO_MINIMO_TOCABLE)
  expect(chicos, `${nombre}: botones demasiado chicos para tocar`).toEqual([])

  await page.screenshot({ path: `e2e/capturas/${testInfo.project.name}/${nombre}.png`, fullPage: true })
}

test('pantallas sin sesión', async ({ page }, testInfo) => {
  await page.goto('/login')
  await revisar(page, testInfo, '01-login')
  await page.getByLabel('Usuario o mail').fill('docente')
  await page.getByLabel('Contraseña').fill('mal')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await revisar(page, testInfo, '02-login-error')

  await page.goto('/registro')
  await page.getByLabel('Contraseña', { exact: true }).fill('abc')
  await revisar(page, testInfo, '03-registro')

  await page.goto('/recuperar-password')
  await revisar(page, testInfo, '04-recuperar-password')
  await page.goto('/restablecer-password?token=x')
  await revisar(page, testInfo, '05-restablecer-password')
  await page.goto('/verificar-mail')
  await revisar(page, testInfo, '06-reenviar-verificacion')
  await page.goto('/no-existe')
  await revisar(page, testInfo, '07-no-encontrada')
})

test('docente: buscar, reservar y mis reservas', async ({ page }, testInfo) => {
  await entrar(page, 'docente', 'Docente.2026')
  await revisar(page, testInfo, '10-busqueda-vacia')

  await page.getByRole('button', { name: 'Buscar' }).click()
  await revisar(page, testInfo, '11-busqueda-errores')

  await page.goto(`/buscar?fecha=${MANANA}&hora_inicio=10:00&hora_fin=12:00`)
  await expect(page.getByText(/espacios? libres?/).first()).toBeVisible()
  const masFiltros = page.getByRole('button', { name: /Más filtros/ })
  if (await masFiltros.isVisible()) await masFiltros.click()
  await revisar(page, testInfo, '12-busqueda-resultados')

  await page.getByRole('link', { name: 'Reservar' }).first().click()
  await expect(page.getByRole('heading', { name: 'Nueva reserva' })).toBeVisible()
  await page.getByLabel(/Repetir todas las semanas/).check()
  await revisar(page, testInfo, '13-nueva-reserva')

  await page.getByRole('button', { name: 'Confirmar reserva' }).click()
  await revisar(page, testInfo, '14-nueva-reserva-errores')

  await page.goto('/mis-reservas')
  await expect(page.getByRole('heading', { name: 'Mis reservas' })).toBeVisible()
  await revisar(page, testInfo, '15-mis-reservas')

  await page.getByRole('button', { name: /^Cancelar / }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await revisar(page, testInfo, '16-cancelar-dialogo')
  await page.getByRole('button', { name: 'No, volver' }).click()

  await page.getByRole('link', { name: /^Modificar / }).first().click()
  await expect(page.getByRole('heading', { name: 'Modificar reserva' })).toBeVisible()
  await revisar(page, testInfo, '17-modificar-reserva')
})

test('admin: usuarios', async ({ page }, testInfo) => {
  await entrar(page, 'admin', 'Admin.2026')
  await page.goto('/usuarios')
  await expect(page.getByText('Laura Gómez', { exact: true })).toBeVisible()
  await revisar(page, testInfo, '20-usuarios')
})
