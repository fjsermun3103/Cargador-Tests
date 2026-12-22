/**
 * Lógica del examen: sorteo de preguntas, orden de las opciones y nota.
 * Funciones puras. `azar` se puede sustituir en las pruebas para que no sea aleatorio.
 */

/** Devuelve una copia barajada (algoritmo de Fisher-Yates). */
export function barajar(lista, azar = Math.random) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// «Todas las anteriores», «Ninguna es correcta»: tienen que ir al final.
const VA_AL_FINAL = /^(?:todas|todos|ninguna|ninguno)\b.*\b(?:anteriores|correctas?|ciertas?|verdaderas?|falsas?|respuestas|opciones)\b/i;

// «a y b son correctas», «Las respuestas A, B y C»: nombran a otras opciones por su letra.
const CITA_LETRAS = /^(?:(?:son\s+)?(?:solo|sólo)?\s*(?:las?|ambas)?\s*(?:respuestas?|opci[oó]n(?:es)?)?\s*)\(?[a-d]\)?(?:\s*(?:,|y|o|ni)\s*(?:la\s+)?\(?[a-d]\)?)+(?:\s+(?:son|es)\b.*|\s*\.?)$/i;

// «Las dos primeras son correctas», «Ambas son falsas»: dependen de la posición.
const CITA_POSICION = /^(?:ambas|las\s+dos|los\s+dos)\b.*\b(?:anteriores|primeras?|[uú]ltimas?|correctas|ciertas|verdaderas|falsas)\b/i;

/**
 * Baraja las opciones de una pregunta sin romper su sentido.
 *
 * @returns {{texto: string, correcta: boolean}[]}
 */
export function barajarOpciones(pregunta, azar = Math.random) {
  const opciones = pregunta.opciones.map((texto, i) => ({ texto, correcta: i === pregunta.correcta }));

  if (opciones.some(({ texto }) => CITA_LETRAS.test(texto) || CITA_POSICION.test(texto))) return opciones;

  const finales = opciones.filter(({ texto }) => VA_AL_FINAL.test(texto));
  const libres = opciones.filter((opcion) => !finales.includes(opcion));
  return [...barajar(libres, azar), ...finales];
}

/**
 * Sortea `cantidad` preguntas sin repetir y prepara cada una.
 * `elegida` guardará la posición que marque la persona.
 */
export function crearExamen(preguntas, cantidad, azar = Math.random) {
  return barajar(preguntas, azar)
    .slice(0, cantidad)
    .map((pregunta) => ({ pregunta, opciones: barajarOpciones(pregunta, azar), elegida: null }));
}

/** Cuenta aciertos, fallos y preguntas sin contestar. */
export function contar(examen) {
  const contestadas = examen.filter(({ elegida }) => elegida !== null);
  const aciertos = contestadas.filter(({ opciones, elegida }) => opciones[elegida].correcta).length;
  return {
    aciertos,
    fallos: contestadas.length - aciertos,
    blancos: examen.length - contestadas.length,
  };
}

/** Parte de un acierto que se pierde con cada fallo. */
const PENALIZACION = 1 / 3;

/**
 * Calcula la nota sobre 10 como en el examen TAI: cada fallo resta 1/3 de acierto
 * y los blancos ni suman ni restan. Nunca baja de 0.
 *
 * @param {{aciertos: number, fallos: number, blancos: number}} recuento
 * @returns {number} nota entre 0 y 10
 */
export function calcularNota({ aciertos, fallos, blancos }) {
  const total = aciertos + fallos + blancos;
  if (total === 0) return 0;
  return Math.max(0, ((aciertos - fallos * PENALIZACION) / total) * 10);
}
