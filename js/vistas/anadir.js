/** Vista «Añadir PDF»: elegir archivo → revisar lo leído → guardar en el banco. */
import { h, rellenar, anunciar, plural, nuevoId } from '../dom.js';
import { leerPdf } from '../lector-pdf.js';
import { analizar, aplicarPlantilla, leerPlantilla, buscarSospechas } from '../analizador.js';
import { clasificar, temasDePortada } from '../temario.js';
import { anadir, todas, temasDe } from '../banco.js';
import { crearEditor, queFalta } from './editor.js';
import { titulo } from './contenido.js';

// Vive fuera de la vista para no perder la revisión al visitar otra pestaña.
let revision = null; // { archivo: string, preguntas: object[], temario: string[] }

export const hayRevisionPendiente = () => revision !== null;

export async function vistaAnadir(contenedor) {
  if (revision) await pintarRevision(contenedor);
  else await pintarFormulario(contenedor);
}

/* ---------- Paso 1: elegir el archivo ---------- */

async function pintarFormulario(contenedor, mensaje = '') {
  const temas = temasDe(await todas());
  const lista = nuevoId('temas');

  const archivo = h('input', { type: 'file', id: 'pdf', accept: 'application/pdf,.pdf', required: true });
  const tema = h('input', { type: 'text', id: 'tema', list: lista, 'aria-describedby': 'ayuda-tema', autocomplete: 'off' });
  const boton = h('button', { class: 'boton', type: 'submit' }, 'Leer preguntas');
  const aviso = h('p', { class: 'aviso aviso-mal', role: 'alert' }, mensaje);
  const progreso = h('p', { class: 'ayuda' });

  async function enviar(evento) {
    evento.preventDefault();
    aviso.textContent = '';
    boton.disabled = true;
    try {
      const { preguntas, temario } = await extraer(archivo.files[0], tema.value.trim(), (n, total) => {
        progreso.textContent = `Leyendo página ${n} de ${total}…`;
      });
      revision = { archivo: archivo.files[0].name, preguntas, temario };
      if (!contenedor.isConnected) return;
      await pintarRevision(contenedor);
      contenedor.querySelector('h1').focus();
      window.scrollTo(0, 0);
    } catch (error) {
      aviso.textContent = explicarError(error);
    } finally {
      boton.disabled = false;
      progreso.textContent = '';
    }
  }

  rellenar(contenedor,
    h('h1', { tabindex: '-1' }, 'Añadir preguntas desde un PDF'),
    h('p', { class: 'entradilla' }, 'El PDF se lee en tu ordenador, no se envía a ningún sitio. Antes de guardar podrás revisar cada pregunta.'),
    h('form', { class: 'hoja', onsubmit: enviar },
      h('div', { class: 'campo' }, h('label', { for: 'pdf' }, 'Archivo PDF. Elígelo o arrástralo aquí'), archivo),
      h('div', { class: 'campo' },
        h('label', { for: 'tema' }, 'Tema (opcional)'),
        h('p', { class: 'ayuda', id: 'ayuda-tema' }, 'Si lo dejas vacío y la portada trae la lista de temas («B1T1 CE»…), cada pregunta se clasifica sola. Si no, se usan los títulos del PDF («Tema 1», «Unidad 2»…) o el nombre del archivo.'),
        tema,
        h('datalist', { id: lista }, temas.map((t) => h('option', { value: t })))),
      aviso,
      h('div', { class: 'acciones' }, boton, progreso)),
    h('details', { class: 'plegable' },
      h('summary', {}, 'Qué formato debe tener el PDF'),
      h('ul', {},
        h('li', {}, 'Preguntas numeradas: «1.», «1)» o «Pregunta 1:».'),
        h('li', {}, 'Cuatro opciones con letra: «a)», «A.» o «(a)».'),
        h('li', {}, 'La respuesta se detecta si está en negrita, con «*» o «✓», con «(correcta)», en una línea «Respuesta: b» o en una lista de soluciones al final.'),
        h('li', {}, 'El texto tiene que poder seleccionarse. Un PDF escaneado es una foto y no se puede leer.'))),
  );
}

async function extraer(archivo, temaEscrito, alAvanzar) {
  const paginas = await leerPdf(archivo, alAvanzar);
  if (!paginas.some((lineas) => lineas.length)) throw new Error('SIN_TEXTO');

  const origen = archivo.name.replace(/\.pdf$/i, '').replace(/_+/g, ' ');
  const preguntas = analizar(paginas, origen);
  if (!preguntas.length) throw new Error('SIN_PREGUNTAS');

  const temario = temaEscrito ? [] : temasDePortada(paginas);
  for (const pregunta of preguntas) {
    pregunta.origen = origen;
    if (temaEscrito) pregunta.tema = temaEscrito;
    if (!temario.length) continue;
    const propuesta = clasificar(pregunta, temario);
    pregunta.tema = propuesta?.tema ?? 'Sin clasificar';
    pregunta.temaDudoso = propuesta?.dudoso ?? true;
  }
  return { preguntas, temario: temario.map((t) => t.nombre) };
}

function explicarError(error) {
  if (error.message === 'SIN_TEXTO') return 'Este PDF no contiene texto: probablemente es un escaneado. Pásalo antes por un programa de reconocimiento de texto (OCR) y vuelve a intentarlo.';
  if (error.message === 'SIN_PREGUNTAS') return 'He leído el PDF, pero no encuentro preguntas numeradas con opciones a), b), c) y d). Mira abajo qué formato debe tener.';
  if (error.name === 'PasswordException') return 'Este PDF está protegido con contraseña. Guarda una copia sin contraseña y vuelve a intentarlo.';
  if (error.name === 'InvalidPDFException') return 'Este archivo está dañado o no es un PDF. Prueba a abrirlo y guardarlo de nuevo.';
  console.error(error);
  return 'No se ha podido leer el PDF. Prueba a abrirlo y guardarlo de nuevo como PDF.';
}

/* ---------- Paso 2: revisar ---------- */

async function pintarRevision(contenedor) {
  const { preguntas, archivo, temario } = revision;
  const temas = temasDe([...(await todas()), ...preguntas, ...temario.map((tema) => ({ tema }))]);

  const resumen = h('p', { class: 'entradilla' });
  const FILTROS = {
    todas: ['Todas', () => true],
    incompletas: ['Incompletas', queFalta],
    dudosas: ['Con tema dudoso', (p) => p.temaDudoso],
  };
  const mostrar = h('select', { id: 'mostrar', onchange: pintarEditores },
    Object.entries(FILTROS).map(([clave, [nombre]]) => h('option', { value: clave }, nombre)));
  const reparto = h('p', { class: 'ayuda' });
  const editores = h('div', { class: 'filas' });
  const abrir = new Map(); // pregunta → función que despliega su fila
  const guardar = h('button', { class: 'boton', type: 'button', onclick: guardarTodo });

  function actualizarResumen() {
    const pendientes = preguntas.filter(queFalta).length;
    resumen.textContent = pendientes
      ? `${plural(preguntas.length, 'pregunta')} en «${archivo}». Por completar: ${pendientes}. Puedes hacerlo ahora o después de guardar, pero lo incompleto no sale en los test.`
      : `${plural(preguntas.length, 'pregunta')} en «${archivo}». Todas tienen enunciado, cuatro opciones y respuesta.`;
    const dudosas = preguntas.filter((p) => p.temaDudoso).length;
    reparto.textContent = !temario.length ? '' : `Clasificadas en ${plural(temasDe(preguntas).length, 'tema')} de los ${temario.length} de la portada. ${dudosas
      ? `En ${plural(dudosas, 'pregunta')} el tema es dudoso: puedes verlas con «Mostrar».`
      : 'No queda ningún tema dudoso.'} La clasificación es automática y puede fallar.`;
    guardar.textContent = `Guardar ${plural(preguntas.length, 'pregunta')}`;
    guardar.disabled = preguntas.length === 0;
  }

  /** Una pregunta plegada. El editor se crea al abrirla: con 105 a la vez, la página iría lenta. */
  function crearFila(pregunta) {
    const resumenFila = h('summary');
    const fila = h('details', { class: 'fila', ontoggle: () => { if (fila.open) crearSuEditor(); } }, resumenFila);

    function pintarResumenFila() {
      const falta = queFalta(pregunta);
      rellenar(resumenFila,
        h('span', { class: 'fila-numero' }, pregunta.numero),
        h('span', { class: 'fila-titulo' }, titulo(pregunta) || 'Sin enunciado'),
        h('span', { class: `estado ${falta || pregunta.temaDudoso ? 'estado-mal' : ''}` }, falta ? `⚠ ${falta}` : pregunta.temaDudoso ? '⚠ Tema dudoso' : '✓ Lista'),
        h('span', { class: 'fila-tema' }, pregunta.tema));
    }

    function crearSuEditor() {
      if (fila.querySelector('.editor')) return;
      fila.append(crearEditor(pregunta, {
        titulo: `Pregunta ${pregunta.numero}`,
        temas,
        alCambiar: () => { pintarResumenFila(); actualizarResumen(); },
        acciones: [h('button', { class: 'boton-suave', type: 'button', onclick: descartar }, 'Descartar pregunta')],
      }));
    }

    function descartar() {
      preguntas.splice(preguntas.indexOf(pregunta), 1);
      const vecina = fila.nextElementSibling ?? fila.previousElementSibling;
      fila.remove();
      (vecina?.querySelector('summary') ?? guardar).focus();
      actualizarResumen();
      anunciar(`Pregunta ${pregunta.numero} descartada.`);
    }

    abrir.set(pregunta, () => {
      if (!fila.isConnected) return;
      fila.open = true;
      crearSuEditor();
      fila.scrollIntoView({ block: 'start' });
      resumenFila.focus({ preventScroll: true });
    });
    pintarResumenFila();
    return fila;
  }

  function pintarEditores() {
    const visibles = preguntas.filter(FILTROS[mostrar.value][1]);
    editores.replaceChildren(...visibles.map(crearFila));
    if (!visibles.length) editores.replaceChildren(h('p', {}, 'No hay ninguna pregunta así.'));
    actualizarResumen();
  }

  // Se calcula una vez, con lo leído del PDF: descartar preguntas a mano no es una sospecha.
  revision.sospechas ??= buscarSospechas(preguntas);
  const { sospechas } = revision;
  function irA(pregunta) {
    if (mostrar.value !== 'todas') {
      mostrar.value = 'todas';
      pintarEditores();
    }
    abrir.get(pregunta)?.();
  }

  const plantilla = h('textarea', { id: 'plantilla', rows: 3, 'aria-describedby': 'ayuda-plantilla' });
  const resultadoPlantilla = h('p', { class: 'ayuda' });
  function usarPlantilla() {
    const respuestas = leerPlantilla(plantilla.value);
    const resueltas = aplicarPlantilla(preguntas, respuestas);
    if (resueltas) pintarEditores();
    if (resueltas) resultadoPlantilla.textContent = `Respuestas aplicadas a ${plural(resueltas, 'pregunta')}.`;
    else if (respuestas.length) resultadoPlantilla.textContent = 'Esos números no coinciden con ninguna pregunta sin respuesta.';
    else resultadoPlantilla.textContent = 'No reconozco ese formato. Escríbelo así: 1b 2c 3a';
    anunciar(resultadoPlantilla.textContent);
  }

  async function guardarTodo() {
    guardar.disabled = true;
    try {
      const recuento = await anadir(preguntas);
      revision = null;
      pintarGuardado(contenedor, recuento);
    } catch (error) {
      console.error(error);
      guardar.disabled = false;
      fallo.textContent = 'No se han podido guardar las preguntas. Puede que el navegador esté sin espacio o en modo privado.';
    }
  }
  const fallo = h('p', { class: 'aviso aviso-mal', role: 'alert' });

  function cancelar() {
    revision = null;
    pintarFormulario(contenedor).then(() => contenedor.querySelector('h1').focus());
  }

  rellenar(contenedor,
    h('h1', { tabindex: '-1' }, 'Revisa las preguntas'),
    resumen,
    temario.length ? reparto : null,
    sospechas.length
      ? h('section', { class: 'hoja' },
        h('h2', {}, 'Conviene revisar'),
        h('ul', { class: 'sospechas' }, sospechas.map(({ pregunta, motivo }) => h('li', {},
          h('button', { class: 'enlace', type: 'button', onclick: () => irA(pregunta) }, `Pregunta ${pregunta.numero}`), `: ${motivo}`))))
      : null,
    preguntas.some((p) => p.correcta === null)
      ? h('details', { class: 'plegable', open: true },
        h('summary', {}, 'Tengo las respuestas aparte'),
        h('div', { class: 'campo' },
          h('label', { for: 'plantilla' }, 'Pega aquí la lista de respuestas'),
          h('p', { class: 'ayuda', id: 'ayuda-plantilla' }, 'Por ejemplo «1b 2c 3a» o «BCA». Solo rellena las preguntas que aún no tienen respuesta.'),
          plantilla),
        h('div', { class: 'acciones' },
          h('button', { class: 'boton-suave', type: 'button', onclick: usarPlantilla }, 'Aplicar respuestas'),
          resultadoPlantilla))
      : null,
    h('div', { class: 'campo' }, h('label', { for: 'mostrar' }, 'Mostrar'), mostrar),
    editores,
    fallo,
    h('div', { class: 'acciones acciones-fijas' },
      guardar,
      h('button', { class: 'boton-suave', type: 'button', onclick: cancelar }, 'Cancelar')),
  );
  pintarEditores();
}

/* ---------- Paso 3: hecho ---------- */

function pintarGuardado(contenedor, { anadidas, completadas, reclasificadas, repetidas }) {
  const frases = [
    `${plural(anadidas, 'pregunta nueva', 'preguntas nuevas')} en el banco.`,
    completadas ? `${plural(completadas, 'pregunta')} que ya tenías sin respuesta, ahora ${completadas === 1 ? 'completada' : 'completadas'}.` : '',
    reclasificadas ? `${plural(reclasificadas, 'pregunta')} que ya tenías, ahora con su tema.` : '',
    repetidas ? `${plural(repetidas, 'pregunta repetida', 'preguntas repetidas')} que no se ${repetidas === 1 ? 'ha' : 'han'} vuelto a guardar.` : '',
  ].filter(Boolean);

  rellenar(contenedor,
    h('h1', { tabindex: '-1' }, 'Preguntas guardadas'),
    h('div', { class: 'hoja' },
      frases.map((frase) => h('p', {}, frase)),
      h('div', { class: 'acciones' },
        h('a', { class: 'boton', href: '#practicar' }, 'Practicar'),
        h('button', {
          class: 'boton-suave',
          type: 'button',
          onclick: () => pintarFormulario(contenedor).then(() => contenedor.querySelector('h1').focus()),
        }, 'Añadir otro PDF'))),
  );
  window.scrollTo(0, 0);
  contenedor.querySelector('h1').focus();
  anunciar(frases.join(' '));
}
