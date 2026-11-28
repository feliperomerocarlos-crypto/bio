import {test,expect} from '@playwright/test';
import {cdn} from './cdn-fixture.mjs';
test.beforeEach(async({page,request})=>{await cdn(page); await request.post('/__test/reset',{data:{}});});
async function login(page,preview=false){
  await page.locator('#teacherPin').fill(preview?'DEMO':'teacher-test');
  await page.locator('#teacherForm [type=submit]').click();
}
async function fillOrder(page){
  const f=page.locator('#opsNew');
  await f.getByLabel('Equipo').selectOption('1');
  await f.getByLabel('Fecha prevista').fill('2027-01-15');
  await f.getByLabel('Responsable').selectOption('Carlos Romero');
  await f.getByLabel('Trabajo previsto').fill('Comprobar el sensor de prueba');
  await f.getByRole('button',{name:'Guardar orden'}).click();
  await expect(page.locator('#opsRows')).toContainText('Programada');
}
test('Plantas permite programar, intervenir y verificar una orden en móvil',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/#/plantas');await page.locator('#openOrders').click();await login(page);
  await page.locator('#opsForm summary').click();await fillOrder(page);
  await page.getByRole('button',{name:'Iniciar intervención'}).click();
  await page.getByLabel('Trabajo realizado y verificación').fill('Se verificó el sensor con datos de prueba.');
  await page.getByRole('button',{name:'Verificar y cerrar orden'}).click();
  await expect(page.locator('#opsRows')).toContainText('Cerrada');
  expect(await page.locator('#opsDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
});
test('la gestión docente abre una correctiva vinculada al ticket y conserva la privacidad al salir',async({page,request})=>{
  await request.post('/api/tickets',{headers:{'x-idempotency-key':crypto.randomUUID()},data:{name:'Prueba',email:'test@example.invalid',subject:'Falla de prueba',category:'Sistemas',priority:'Media',description:'Revisar un equipo de demostración.'}});
  await page.goto('/#/ayuda');await page.locator('#teacherAccess').click();await login(page);
  await page.locator('[data-ticket]').first().click();await page.getByText('Gestión docente',{exact:true}).click();
  await page.locator('[data-order]').click();await expect(page.locator('#opsTitle')).toContainText('BV-1');await fillOrder(page);
  await expect(page.locator('#opsRows')).toContainText('Correctivo');await expect(page.locator('#opsRows')).toContainText('BV-1');
  await page.locator('#opsClose').click();await page.locator('#teacherExit').click();
  await expect(page.getByRole('button',{name:'Alertas de seguridad'})).toHaveCount(0);
  await expect(page.locator('#opsRows')).toBeEmpty();
});
test('la revisión permite revisar una alerta ficticia sin enviar datos por la red',async({page})=>{
  const apiRequests=[];page.on('request',r=>{if(r.url().includes('/api/'))apiRequests.push(r.url());});
  await page.goto('/__test/revision#/ayuda');
  await page.getByText('Catálogo de servicios y procedimientos',{exact:true}).click();
  await expect(page.getByText('Revisar una alerta de Dependabot · SEG-01 v1')).toBeVisible();
  await page.locator('#teacherAccess').click();await login(page,true);
  await page.getByRole('button',{name:'Alertas de seguridad'}).click();
  await expect(page.locator('#opsRows')).toContainText('Aviso simulado');
  await page.locator('#opsRows select').selectOption('José Montalvo');
  await page.getByLabel('Impacto sobre BioVolt').fill('Revisión de la cola docente de prueba.');
  await page.getByRole('button',{name:'Guardar responsable e impacto'}).click();
  await expect(page.locator('#opsRows p').first()).toContainText('José Montalvo');
  await page.getByLabel('Evidencia de revisión').fill('Revisión comprobada en el entorno de demostración.');
  await page.getByRole('button',{name:'Verificar y cerrar alerta'}).click();
  await expect(page.locator('#opsRows')).toContainText('Revisión cerrada');
  expect(apiRequests).toEqual([]);
});
