/** Utilidades pequeñas para construir la interfaz. */

/**
 * Crea un elemento HTML.
 *
 *   h('button', { class: 'boton', onclick: guardar }, 'Guardar')
 *
 * Los textos se insertan como nodos de texto, nunca como HTML: lo que venga
 * en un PDF se muestra, pero no se ejecuta.
 */
export function h(etiqueta, props = {}, ...hijos) {
  const elemento = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(props)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (nombre.startsWith('on')) elemento.addEventListener(nombre.slice(2), valor);
    else if (nombre === 'value' || nombre === 'checked') elemento[nombre] = valor;
    else elemento.setAttribute(nombre, valor === true ? '' : valor);
  }
  elemento.append(...sinVacios(hijos));
  return elemento;
}

/** Sustituye todo el contenido de un elemento. */
export function rellenar(elemento, ...hijos) {
  elemento.replaceChildren(...sinVacios(hijos));
}

/** Permite escribir `condicion ? h(...) : null` sin que aparezca «null» en la página. */
function sinVacios(hijos) {
  return hijos.flat().filter((hijo) => hijo !== null && hijo !== undefined && hijo !== false);
}

/** Hace que el lector de pantalla lea un mensaje. */
export function anunciar(mensaje) {
  const region = document.getElementById('anuncio');
  region.textContent = '';
  // Vaciar y rellenar en momentos distintos: así se lee aunque el texto se repita.
  setTimeout(() => { region.textContent = mensaje; }, 50);
}

/** plural(1, 'pregunta') → «1 pregunta»; plural(3, 'pregunta') → «3 preguntas» */
export function plural(cantidad, singular, plural_ = `${singular}s`) {
  return `${cantidad} ${cantidad === 1 ? singular : plural_}`;
}

let contador = 0;
/** Identificador único, para enlazar cada <label> con su campo. */
export const nuevoId = (prefijo) => `${prefijo}-${++contador}`;

export const LETRAS = ['A', 'B', 'C', 'D', 'E'];
