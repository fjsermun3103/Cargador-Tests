/**
 * Banco de preguntas, guardado en IndexedDB (la base de datos del navegador).
 *
 * Los datos pertenecen a la dirección de la web: lo guardado en
 * http://localhost:4321 no se ve desde otra dirección ni desde otro navegador.
 * Para trasladarlo está la copia de seguridad (exportar / importar).
 */
import { huella, limpiar } from './analizador.js';
import { trasResponder, leerDias, guardarDias, unirDias } from './progreso.js';

const NOMBRE = 'banco-test';
const ALMACEN = 'preguntas';

let conexion;

function abrir() {
  conexion ??= new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(NOMBRE, 1);
    peticion.onupgradeneeded = () => peticion.result.createObjectStore(ALMACEN, { keyPath: 'id' });
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
  return conexion;
}

/**
 * Ejecuta `accion` dentro de una transacción: o se guarda todo, o nada.
 * La promesa se cumple cuando los datos están escritos.
 */
async function transaccion(modo, accion) {
  const bd = await abrir();
  return new Promise((resolver, rechazar) => {
    const tx = bd.transaction(ALMACEN, modo);
    const peticion = accion(tx.objectStore(ALMACEN));
    tx.oncomplete = () => resolver(peticion?.result);
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error);
  });
}

/** Todas las preguntas, de la más antigua a la más reciente. */
export async function todas() {
  const preguntas = await transaccion('readonly', (almacen) => almacen.getAll());
  return preguntas.sort((a, b) => a.creada - b.creada);
}

/** Crea o actualiza una pregunta que ya tiene id. */
export function guardar(pregunta) {
  return transaccion('readwrite', (almacen) => almacen.put(pregunta));
}

/**
 * Apunta una respuesta en el progreso de la pregunta.
 * La lee de nuevo antes de escribir: puede haberse editado o borrado durante el test.
 */
export function anotarRespuesta(id, acertada) {
  return transaccion('readwrite', (almacen) => {
    const lectura = almacen.get(id);
    lectura.onsuccess = () => {
      const pregunta = lectura.result;
      if (pregunta) almacen.put({ ...pregunta, progreso: trasResponder(pregunta.progreso, acertada) });
    };
    return lectura;
  });
}

export function borrar(id) {
  return transaccion('readwrite', (almacen) => almacen.delete(id));
}

/** Cambia el nombre de un tema en todas sus preguntas (si el nuevo ya existe, se juntan). */
export async function renombrarTema(antes, despues) {
  const afectadas = (await todas()).filter((p) => p.tema === antes);
  await transaccion('readwrite', (almacen) => {
    for (const pregunta of afectadas) almacen.put({ ...pregunta, tema: despues });
  });
}

/**
 * Añade preguntas nuevas sin duplicar las que ya están.
 * Si una ya estaba guardada sin respuesta y ahora la trae, se completa. Y si
 * seguía bajo el nombre de su PDF, pasa al tema que trae ahora.
 *
 * @returns {Promise<{anadidas: number, completadas: number, reclasificadas: number, repetidas: number}>}
 */
export async function anadir(nuevas) {
  const conocidas = new Map((await todas()).map((p) => [huella(p), p]));
  const cambios = [];
  const recuento = { anadidas: 0, completadas: 0, reclasificadas: 0, repetidas: 0 };
  let creada = Date.now();

  for (const nueva of nuevas) {
    const { tema, enunciado, opciones, correcta, figuras = [], origen = '', progreso } = limpiar(nueva);
    const clave = huella({ enunciado, opciones });
    const existente = conocidas.get(clave);

    if (!existente) {
      const pregunta = { id: crypto.randomUUID(), creada: creada++, tema: tema || 'Sin tema', enunciado, opciones, correcta, figuras, origen, progreso };
      conocidas.set(clave, pregunta);
      cambios.push(pregunta);
      recuento.anadidas++;
      continue;
    }

    const completar = existente.correcta === null && correcta !== null;
    const reclasificar = origen && tema && tema !== existente.tema && existente.tema.replaceAll('_', ' ') === origen;
    // Mismas opciones, pero quizá en otro orden: van juntas con la respuesta.
    if (completar) Object.assign(existente, { opciones, correcta });
    if (reclasificar) Object.assign(existente, { tema, origen });
    const recuperar = progreso && !existente.progreso; // viene de una copia de seguridad
    if (recuperar) existente.progreso = progreso;
    if ((completar || reclasificar || recuperar) && !cambios.includes(existente)) cambios.push(existente);

    if (completar) recuento.completadas++;
    else if (reclasificar) recuento.reclasificadas++;
    else recuento.repetidas++;
  }

  await transaccion('readwrite', (almacen) => {
    for (const pregunta of cambios) almacen.put(pregunta);
  });
  // Pide al navegador que no borre el banco si anda justo de espacio.
  navigator.storage?.persist?.().catch(() => {});
  return recuento;
}

/** Nombres de los temas, en orden natural: «Tema 2» antes que «Tema 10». */
export function temasDe(preguntas) {
  return [...new Set(preguntas.map((p) => p.tema))]
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }));
}

/** Copia de seguridad en texto JSON. */
export async function exportar() {
  const preguntas = (await todas()).map(({ tema, enunciado, opciones, correcta, figuras = [], origen = '', progreso }) => (
    { tema, enunciado, opciones, correcta, figuras, origen, progreso }));
  return JSON.stringify({ formato: 'banco-test', version: 1, preguntas, dias: leerDias() }, null, 2);
}

/** Lee una copia de seguridad y la suma al banco. Lanza un error si el archivo no sirve. */
export async function importarCopia(texto) {
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    datos = null;
  }
  const esValida = (p) => typeof p?.tema === 'string' && typeof p.enunciado === 'string'
    && Array.isArray(p.opciones) && p.opciones.every((o) => typeof o === 'string')
    && (p.progreso === undefined || ['vistas', 'aciertos', 'seguidas'].every((dato) => Number.isInteger(p.progreso?.[dato])))
    && (p.origen === undefined || typeof p.origen === 'string')
    && (p.figuras === undefined || (Array.isArray(p.figuras) && p.figuras.every((f) => /^data:image\/(?:webp|png|jpeg);base64,/.test(f))))
    && (p.correcta === null || (Number.isInteger(p.correcta) && p.correcta >= 0 && p.correcta < p.opciones.length));

  if (datos?.formato !== 'banco-test' || !Array.isArray(datos.preguntas) || !datos.preguntas.every(esValida)) {
    throw new Error('Ese archivo no es una copia de seguridad de esta web.');
  }
  const recuento = await anadir(datos.preguntas);
  const dias = Object.entries(datos.dias ?? {}).filter(([dia, d]) => /^\d{4}-\d\d-\d\d$/.test(dia) && Number.isInteger(d?.hechas));
  guardarDias(unirDias(leerDias(), Object.fromEntries(dias)));
  return recuento;
}
