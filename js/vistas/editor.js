/** Formulario para corregir una pregunta. Lo usan «Añadir PDF» y «Mi banco». */
import { h, nuevoId, LETRAS } from '../dom.js';
import { NUM_OPCIONES, estaCompleta, limpiar } from '../analizador.js';

/** Explica qué le falta a una pregunta, o devuelve '' si está lista. */
export function queFalta(pregunta) {
  const limpia = limpiar(pregunta);
  if (estaCompleta(limpia)) return '';
  if (!limpia.enunciado) return 'Falta el enunciado.';
  const { length } = limpia.opciones;
  if (length < NUM_OPCIONES) return `Tiene ${length} de ${NUM_OPCIONES} opciones.`;
  if (length > NUM_OPCIONES) return `Tiene ${length} opciones: vacía la que sobre.`;
  return 'Marca cuál es la opción correcta.';
}

/**
 * @param {object} pregunta se modifica directamente mientras se escribe
 * @param {{titulo: string, temas: string[], alCambiar?: () => void, acciones?: Node[]}} ajustes
 *   `temas` son los que se pueden elegir, además de escribir uno nuevo
 */
export function crearEditor(pregunta, { titulo, temas, alCambiar = () => {}, acciones = [] }) {
  while (pregunta.opciones.length < NUM_OPCIONES) pregunta.opciones.push('');

  const estado = h('p', { class: 'estado' });
  const actualizar = () => {
    const falta = queFalta(pregunta);
    const dudoso = pregunta.temaDudoso ? 'Tema dudoso: comprueba si es el suyo.' : '';
    estado.textContent = falta || dudoso ? `⚠ ${[falta, dudoso].filter(Boolean).join(' ')}` : '✓ Lista';
    estado.classList.toggle('estado-mal', Boolean(falta || dudoso));
    alCambiar();
  };

  const campo = (nombre, control) => {
    control.id = nuevoId('campo');
    control.addEventListener('input', actualizar);
    return h('div', { class: 'campo' }, h('label', { for: control.id }, nombre), control);
  };

  // Una lista para elegir y, si hace falta uno nuevo, un campo para escribirlo.
  const OTRO = '\0otro';
  const cambiarTema = (tema) => {
    pregunta.tema = tema;
    delete pregunta.temaDudoso; // lo ha decidido una persona
  };
  const otroTema = h('input', { type: 'text', oninput: (e) => cambiarTema(e.target.value) });
  const campoOtro = campo('Nombre del tema nuevo', otroTema);
  campoOtro.hidden = true;
  const elegirTema = h('select', {
    oninput: () => {
      campoOtro.hidden = elegirTema.value !== OTRO;
      cambiarTema(campoOtro.hidden ? elegirTema.value : otroTema.value);
      if (!campoOtro.hidden) otroTema.focus();
    },
  },
  [...new Set([pregunta.tema, ...temas])].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
    .map((tema) => h('option', { value: tema }, tema || 'Sin tema')),
  h('option', { value: OTRO }, 'Otro tema…'));
  elegirTema.value = pregunta.tema;

  const zonaFiguras = h('div', { class: 'pila' });
  function pintarFiguras() {
    zonaFiguras.replaceChildren(...(pregunta.figuras ?? []).map((figura) => h('div', { class: 'editor-figura' },
      h('img', { class: 'figura', src: figura, alt: 'Figura de la pregunta' }),
      h('button', {
        class: 'boton-suave',
        type: 'button',
        onclick: () => {
          pregunta.figuras = pregunta.figuras.filter((f) => f !== figura);
          pintarFiguras();
          editor.querySelector('textarea').focus();
        },
      }, 'Quitar figura'))));
    zonaFiguras.hidden = !pregunta.figuras?.length;
  }

  const grupo = nuevoId('correcta');
  const opciones = pregunta.opciones.map((texto, i) => h('li', { class: 'editor-opcion' },
    h('label', { class: 'tecla-radio' },
      h('input', {
        type: 'radio',
        name: grupo,
        checked: pregunta.correcta === i,
        onchange: () => { pregunta.correcta = i; actualizar(); },
      }),
      h('span', { 'aria-hidden': 'true' }, LETRAS[i]),
      h('span', { class: 'solo-lectores' }, `La correcta es la ${LETRAS[i]}`)),
    h('textarea', {
      rows: 1,
      value: texto,
      'aria-label': `Opción ${LETRAS[i]}`,
      oninput: (e) => { pregunta.opciones[i] = e.target.value; actualizar(); },
    })));

  const editor = h('fieldset', { class: 'editor' },
    h('legend', {}, titulo),
    estado,
    campo('Enunciado', h('textarea', {
      rows: 2, value: pregunta.enunciado, oninput: (e) => { pregunta.enunciado = e.target.value; },
    })),
    zonaFiguras,
    h('p', { class: 'ayuda' }, 'Opciones. Marca la letra de la correcta.'),
    h('ul', { class: 'editor-opciones' }, opciones),
    campo('Tema', elegirTema),
    campoOtro,
    acciones.length ? h('div', { class: 'acciones' }, acciones) : null);

  pintarFiguras();
  actualizar();
  return editor;
}
