/** Muestra el contenido de una pregunta: texto, código, subrayados y figuras. */
import { h } from '../dom.js';

/** Convierte las letras seguidas de la marca U+0332 en <u>…</u>. */
export function conSubrayado(texto) {
  return texto.split(/((?:[^\s\u0332]\u0332)+)/u).filter(Boolean).map((parte) => (
    parte.includes('\u0332') ? h('u', {}, parte.replaceAll('\u0332', '')) : parte));
}

/** Separa un enunciado en partes de texto y de código (lo que va entre ```). */
export function partesDe(enunciado) {
  return enunciado.split(/\n?```\n?/).map((texto, i) => ({ texto, esCodigo: i % 2 === 1 })).filter(({ texto }) => texto.trim());
}

/** El principio del enunciado, sin código: sirve de título. */
export const titulo = (pregunta) => partesDe(pregunta.enunciado).find((p) => !p.esCodigo)?.texto ?? '';

/** Lo que va debajo del título: código, el resto del texto y las figuras. */
export function cuerpo(pregunta) {
  const partes = partesDe(pregunta.enunciado);
  const primera = partes.findIndex((p) => !p.esCodigo);
  return [
    ...partes.filter((_, i) => i !== primera).map(({ texto, esCodigo }) => (esCodigo
      // tabindex: si el código es más ancho que la pantalla, se puede desplazar con el teclado
      ? h('pre', { class: 'codigo', tabindex: '0', role: 'region', 'aria-label': 'Código' }, h('code', {}, texto))
      : h('p', { class: 'enunciado-resto' }, ...conSubrayado(texto)))),
    ...(pregunta.figuras ?? []).map((figura) => h('img', { class: 'figura', src: figura, alt: 'Figura de la pregunta (sin descripción en el PDF)' })),
  ];
}
