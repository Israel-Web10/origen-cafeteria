// Estilo de la web (frontend/src/themes): cuál se usa siempre y en qué épocas se usa otro.
// Todo va en días LOCALES del negocio (AAAA-MM-DD), con el primero y el último incluidos. No hay tarea programada:
// el estilo sale de la fecha de hoy cada vez que alguien abre la web.
const { z } = require('zod');
const { todayIn } = require('./periods');

const THEME_IDS = ['elegante', 'original', 'ochenta'];
const DEFAULT_THEME = 'elegante';
const MAX_PERIODS = 40;
const AHEAD = 400; // días que se miran hacia adelante para saber cuándo cambia

const pad = (n) => String(n).padStart(2, '0');
/** Día `d` de ese mes. Si no existe (31 de abril, 29 de febrero) es el último; el mes 0 es diciembre del año anterior y el 13, enero del siguiente. */
function onDay(year, month, d) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const [y, m] = [first.getUTCFullYear(), first.getUTCMonth() + 1];
  return `${y}-${pad(m)}-${pad(Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()))}`;
}
const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// Una época guarda sus fechas según se repita: una vez (AAAA-MM-DD), cada año (MM-DD) o cada mes (DD)
const VALID = {
  once: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && onDay(+v.slice(0, 4), +v.slice(5, 7), +v.slice(8)) === v,
  yearly: (v) => /^\d{2}-\d{2}$/.test(v) && onDay(2028, +v.slice(0, 2), +v.slice(3)) === `2028-${v}`, // 2028 es bisiesto
  monthly: (v) => /^(0[1-9]|[12]\d|3[01])$/.test(v),
};
const periodSchema = z.object({
  id: z.string().regex(/^[\w-]{1,40}$/),
  name: z.string().trim().min(1, 'Ponle un nombre a la época').max(60),
  theme: z.enum(THEME_IDS),
  repeat: z.enum(['once', 'yearly', 'monthly']),
  from: z.string(),
  to: z.string(),
}).strict().superRefine((p, ctx) => {
  if (!VALID[p.repeat](p.from) || !VALID[p.repeat](p.to)) ctx.addIssue({ code: 'custom', message: 'Fecha inválida' });
  else if (p.repeat === 'once' && p.to < p.from) ctx.addIssue({ code: 'custom', message: 'La fecha final es anterior a la inicial' });
});
const scheduleSchema = z.array(periodSchema).max(MAX_PERIODS, `Se pueden guardar hasta ${MAX_PERIODS} épocas`)
  .refine((list) => new Set(list.map((p) => p.id)).size === list.length, 'Hay épocas repetidas');

/** Valida el texto guardado en la configuración (clave site_theme_schedule). */
const scheduleText = z.string().max(12_000).superRefine((text, ctx) => {
  let list;
  try { list = JSON.parse(text); } catch { ctx.addIssue({ code: 'custom', message: 'Formato de épocas inválido' }); return; }
  const parsed = scheduleSchema.safeParse(list);
  if (!parsed.success) ctx.addIssue({ code: 'custom', message: parsed.error.issues[0].message });
});

function readSchedule(settings) {
  try { return scheduleSchema.parse(JSON.parse(settings.site_theme_schedule || '[]')); } catch { return []; }
}

/** La vez en curso o, si ese día no le toca, la próxima: [primer día, último día]. null si ya no vuelve. */
function occurrence(period, day) {
  if (period.repeat === 'once') return day <= period.to ? [period.from, period.to] : null;
  const [year, month] = day.split('-').map(Number);
  // Puede cruzar el fin de mes o de año (del 28 al 3, del 20 de diciembre al 6 de enero): empezó el anterior
  const crosses = period.from > period.to ? 1 : 0;
  const turns = [-1, 0, 1].map((n) => (period.repeat === 'monthly'
    ? [onDay(year, month + n, +period.from), onDay(year, month + n + crosses, +period.to)]
    : [onDay(year + n, +period.from.slice(0, 2), +period.from.slice(3)), onDay(year + n + crosses, +period.to.slice(0, 2), +period.to.slice(3))]));
  return turns.filter(([start, end]) => start <= day && day <= end).pop() ?? turns.find(([start]) => start > day);
}

/** El estilo que se usa cuando no toca ninguna época. */
const always = (settings) => (THEME_IDS.includes(settings.site_theme) ? settings.site_theme : DEFAULT_THEME);

const RANK = { monthly: 0, yearly: 1, once: 2 };
/**
 * Estilo de un día. Si dos épocas coinciden manda la que empezó después (la semana de San Valentín dentro de una
 * temporada larga); si empiezan juntas, la que menos se repite y, a igualdad, la última de la lista.
 */
function themeOn(day, settings, schedule = readSchedule(settings)) {
  let best = null;
  for (const period of schedule) {
    const start = occurrence(period, day)?.[0];
    if (start && start <= day && (!best || start > best.start || (start === best.start && RANK[period.repeat] >= RANK[best.period.repeat]))) best = { start, period };
  }
  if (best) return { theme: best.period.theme, period: best.period.id };
  return { theme: always(settings), period: null };
}

/** Estilo de hoy. */
const current = (settings) => themeOn(todayIn(settings.timezone || 'America/Toronto'), settings).theme;

/**
 * Estilo de hoy para escribirlo en la página (frontendHost.js). Usa la configuración que ya está en memoria: los
 * buscadores y robots piden páginas todo el día y no deben despertar la base por eso (Neon se duerme y cobra por hora).
 * Solo la primera vez se consulta, sin esperar más de `limit` ms. null = no se sabe: lo averigua la propia web.
 */
async function forPage(settingsService, limit = 1500) {
  let timer;
  const values = settingsService.peek() ?? await Promise.race([
    settingsService.getAll(),
    new Promise((resolve) => { timer = setTimeout(resolve, limit, null); }),
  ]).finally(() => clearTimeout(timer));
  return values ? current(values) : null;
}

/**
 * Lo que muestra el panel (Estilos): el de hoy, hasta cuándo, qué viene después, las épocas guardadas con su vez en
 * curso o próxima (start y end; sin ellas ya pasó) y qué toca cada día de los próximos meses.
 */
function overview(settings, { today = todayIn(settings.timezone || 'America/Toronto'), days = 190 } = {}) {
  const schedule = readSchedule(settings);
  const list = [];
  let until = null;
  let next = null;
  for (let day = today, i = 0; i < AHEAD && (i < days || !next); day = nextDay(day), i++) {
    const it = { day, ...themeOn(day, settings, schedule) };
    if (i < days) list.push(it);
    if (!next && it.theme !== list[0].theme) next = it;
    else if (!next) until = day;
  }
  const saved = schedule.map((period) => { const [start, end] = occurrence(period, today) ?? [null, null]; return { ...period, start, end }; });
  return { today, theme: list[0].theme, period: list[0].period, until: next ? until : null, next, always: always(settings), schedule: saved, days: list };
}

module.exports = { THEME_IDS, DEFAULT_THEME, scheduleText, themeOn, current, forPage, overview };
