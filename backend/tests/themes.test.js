// Estilos de la web y sus épocas (services/themeService.js): qué diseño toca cada día. No requiere base de datos.
const test = require('node:test');
const assert = require('node:assert/strict');
const themes = require('../src/services/themeService');

let n = 0;
const period = (repeat, from, to, extra = {}) => ({ id: `e${++n}`, name: 'Época', theme: 'ochenta', repeat, from, to, ...extra });
const settings = (list = [], extra = {}) => ({ site_theme: 'elegante', site_theme_schedule: JSON.stringify(list), timezone: 'America/Toronto', ...extra });
/** Los días de la lista en que toca el estilo de los 80 */
const on = (list, days) => days.filter((day) => themes.themeOn(day, settings(list)).theme === 'ochenta');

test('los tres estilos del catálogo valen; otro nombre, no', () => {
  assert.deepEqual(themes.THEME_IDS, ['elegante', 'original', 'ochenta']);
  for (const id of themes.THEME_IDS) assert.equal(themes.themeOn('2027-01-15', settings([], { site_theme: id })).theme, id);
  // Cada época con su estilo, y al terminar vuelve el de siempre
  const list = [period('yearly', '12-12', '12-31', { theme: 'original' }), period('monthly', '01', '05')];
  assert.deepEqual(['2027-12-11', '2027-12-12', '2027-12-31', '2028-01-01', '2028-01-06'].map((day) => themes.themeOn(day, settings(list)).theme), ['elegante', 'original', 'original', 'ochenta', 'elegante']);
});

test('sin épocas manda el estilo de siempre', () => {
  assert.deepEqual(themes.themeOn('2027-01-15', settings()), { theme: 'elegante', period: null });
  assert.equal(themes.themeOn('2027-01-15', settings([], { site_theme: 'ochenta' })).theme, 'ochenta');
  // Un valor dañado en la base no deja la web sin estilo
  assert.equal(themes.themeOn('2027-01-15', { site_theme: 'otro', site_theme_schedule: '{mal' }).theme, themes.DEFAULT_THEME);
  assert.equal(themes.themeOn('2027-01-15', {}).theme, themes.DEFAULT_THEME);
});

test('una época incluye su primer y su último día', () => {
  assert.deepEqual(on([period('once', '2027-02-08', '2027-02-14')], ['2027-02-07', '2027-02-08', '2027-02-14', '2027-02-15', '2028-02-10']), ['2027-02-08', '2027-02-14']);
  // Cada año, también cruzando Año Nuevo
  assert.deepEqual(on([period('yearly', '12-20', '01-06')], ['2026-12-19', '2026-12-20', '2026-12-31', '2027-01-01', '2027-01-06', '2027-01-07', '2027-12-25']), ['2026-12-20', '2026-12-31', '2027-01-01', '2027-01-06', '2027-12-25']);
  // Cada mes, también cruzando el fin de mes
  assert.deepEqual(on([period('monthly', '28', '03')], ['2027-02-27', '2027-02-28', '2027-03-03', '2027-03-04', '2027-12-30', '2028-01-02']), ['2027-02-28', '2027-03-03', '2027-12-30', '2028-01-02']);
});

test('un día que no existe en ese mes pasa a ser el último', () => {
  assert.deepEqual(on([period('monthly', '31', '31')], ['2027-02-27', '2027-02-28', '2027-04-29', '2027-04-30', '2027-05-30', '2027-05-31']), ['2027-02-28', '2027-04-30', '2027-05-31']);
  assert.deepEqual(on([period('yearly', '02-29', '02-29')], ['2027-02-28', '2028-02-28', '2028-02-29']), ['2027-02-28', '2028-02-29']);
});

test('si dos épocas coinciden manda la que empezó después; juntas, la que menos se repite y luego la última', () => {
  const season = period('yearly', '01-15', '03-15', { theme: 'elegante' });
  const valentine = period('yearly', '02-08', '02-14');
  for (const list of [[season, valentine], [valentine, season]]) {
    assert.equal(themes.themeOn('2027-02-10', settings(list)).period, valentine.id);
    assert.equal(themes.themeOn('2027-02-20', settings(list)).period, season.id);
  }
  const monthly = period('monthly', '01', '05');
  const once = period('once', '2027-03-01', '2027-03-05', { theme: 'elegante' });
  for (const list of [[monthly, once], [once, monthly]]) assert.equal(themes.themeOn('2027-03-02', settings(list)).period, once.id);
  const again = period('once', '2027-03-01', '2027-03-05');
  assert.equal(themes.themeOn('2027-03-02', settings([once, again])).period, again.id);
});

test('el calendario del panel dice qué toca hoy, hasta cuándo y qué viene después', () => {
  const valentine = period('yearly', '02-08', '02-14');
  const past = period('once', '2026-11-01', '2026-11-05');
  const running = themes.overview(settings([valentine, past]), { today: '2027-02-10' });
  assert.deepEqual([running.theme, running.period, running.until, running.always], ['ochenta', valentine.id, '2027-02-14', 'elegante']);
  assert.deepEqual(running.next, { day: '2027-02-15', theme: 'elegante', period: null });
  assert.deepEqual(running.schedule.map((p) => [p.start, p.end]), [['2027-02-08', '2027-02-14'], [null, null]]);
  assert.equal(running.days.length, 190);
  assert.equal(running.days[0].day, '2027-02-10');
  // Lo que viene se ve aunque falten más meses de los que muestra el calendario
  const later = themes.overview(settings([valentine]), { today: '2027-02-15' });
  assert.deepEqual([later.theme, later.until, later.next.day], ['elegante', '2028-02-07', '2028-02-08']);
  // Sin cambios a la vista no se promete ninguna fecha
  assert.deepEqual([themes.overview(settings([past])).until, themes.overview(settings([past])).next], [null, null]);
});

test('hoy es el día del negocio, no el del servidor', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-02-15T03:00:00Z') }); // en Toronto son las 22:00 del 14
  const list = [period('yearly', '02-08', '02-14')];
  assert.equal(themes.current(settings(list)), 'ochenta');
  assert.equal(themes.current(settings(list, { timezone: 'UTC' })), 'elegante');
});

test('las épocas se validan antes de guardarse', () => {
  const check = (list) => { const r = themes.scheduleText.safeParse(typeof list === 'string' ? list : JSON.stringify(list)); return r.success ? 'ok' : r.error.issues[0].message; };
  assert.equal(check([period('once', '2027-02-08', '2027-02-08'), period('yearly', '02-29', '03-01'), period('monthly', '28', '03')]), 'ok');
  assert.equal(check('{mal'), 'Formato de épocas inválido');
  assert.equal(check([period('once', '2027-02-14', '2027-02-08')]), 'La fecha final es anterior a la inicial');
  for (const [repeat, from, to] of [['once', '2027-02-30', '2027-03-01'], ['yearly', '04-31', '05-02'], ['monthly', '0', '3'], ['monthly', '32', '33'], ['yearly', '2027-02-08', '02-14']]) assert.equal(check([period(repeat, from, to)]), 'Fecha inválida');
  assert.equal(check([period('monthly', '01', '05', { name: '  ' })]), 'Ponle un nombre a la época');
  assert.equal(check([period('monthly', '01', '05', { id: 'x' }), period('monthly', '10', '12', { id: 'x' })]), 'Hay épocas repetidas');
  assert.equal(check(Array.from({ length: 41 }, () => period('monthly', '01', '05'))), 'Se pueden guardar hasta 40 épocas');
  for (const extra of [{ theme: 'otro' }, { id: 'con espacio' }, { sobra: 1 }]) assert.notEqual(check([period('monthly', '01', '05', extra)]), 'ok');
  assert.notEqual(check(`[${' '.repeat(12_000)}]`), 'ok');
});

test('la página usa lo que ya está en memoria y no espera de más a la base', async () => {
  const values = settings([], { site_theme: 'ochenta' });
  assert.equal(await themes.forPage({ peek: () => values, getAll: () => assert.fail('no debía preguntar a la base') }), 'ochenta');
  assert.equal(await themes.forPage({ peek: () => null, getAll: async () => values }), 'ochenta');
  assert.equal(await themes.forPage({ peek: () => null, getAll: () => new Promise(() => {}) }, 20), null);
});
