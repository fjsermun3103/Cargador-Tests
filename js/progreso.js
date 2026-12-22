/**
 * Progreso: qué preguntas dominas y cuánto practicas cada día.
 *
 * Lo de cada pregunta se guarda con ella, en `pregunta.progreso`:
 *   { vistas: number, aciertos: number, seguidas: number }
 * Lo de cada día, en localStorage: { '2026-12-22': { hechas: 40, aciertos: 31 } }
 *
 * Son funciones puras salvo las dos últimas, que leen y escriben en el navegador.
 */

/** Aciertos seguidos para dar una pregunta por dominada. Con uno solo pudo ser suerte. */
export const PARA_DOMINAR = 2;

/** Los estados, en el orden en que se rellena el mapa. */
export const ESTADOS = {
  dominada: 'Dominadas',
  'en-marcha': 'En marcha',
  fallada: 'Falladas',
  nueva: 'Nuevas',
};

export function estadoDe({ progreso }) {
  if (!progreso?.vistas) return 'nueva';
  if (progreso.seguidas === 0) return 'fallada'; // manda la última vez
  return progreso.seguidas >= PARA_DOMINAR ? 'dominada' : 'en-marcha';
}

/** Progreso de una pregunta después de responderla otra vez. */
export function trasResponder(progreso, acertada) {
  const { vistas = 0, aciertos = 0, seguidas = 0 } = progreso ?? {};
  return { vistas: vistas + 1, aciertos: aciertos + (acertada ? 1 : 0), seguidas: acertada ? seguidas + 1 : 0 };
}

/** Fecha local como '2026-12-22'. (toISOString daría la de Londres.) */
export const claveDia = (fecha) => fecha.toLocaleDateString('sv');

const diasAtras = (hoy, n) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - n);

export function sumarRespuesta(dias, acertada, hoy = new Date()) {
  const clave = claveDia(hoy);
  const { hechas = 0, aciertos = 0 } = dias[clave] ?? {};
  return { ...dias, [clave]: { hechas: hechas + 1, aciertos: aciertos + (acertada ? 1 : 0) } };
}

/** Días seguidos practicando. Si hoy aún no has empezado, la racha de ayer sigue viva. */
export function racha(dias, hoy = new Date()) {
  const practicado = (n) => Boolean(dias[claveDia(diasAtras(hoy, n))]?.hechas);
  const desde = practicado(0) ? 0 : 1;
  let n = desde;
  while (practicado(n)) n++;
  return n - desde;
}

/** Los últimos siete días, de más antiguo a hoy. */
export function semana(dias, hoy = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = diasAtras(hoy, 6 - i);
    return { fecha, hechas: dias[claveDia(fecha)]?.hechas ?? 0 };
  });
}

/** Une dos registros de días sin contar nada dos veces: de cada día queda el mayor. */
export function unirDias(unos, otros) {
  const unidos = { ...unos };
  for (const [dia, registro] of Object.entries(otros)) {
    if (registro.hechas > (unidos[dia]?.hechas ?? 0)) unidos[dia] = registro;
  }
  return unidos;
}

/* ---------- Guardado en el navegador ---------- */

const CLAVE = 'banco-test-dias';

export function leerDias() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? {};
  } catch {
    return {};
  }
}

export function guardarDias(dias) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(dias));
  } catch (error) {
    console.warn('No se ha podido guardar la actividad de hoy', error);
  }
}
