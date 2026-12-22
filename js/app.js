/**
 * Arranque y navegación. Cada dirección (#practicar, #anadir, #banco) tiene una
 * vista: una función que rellena el contenedor que recibe.
 */
import { h } from './dom.js';
import { vistaPracticar } from './vistas/practicar.js';
import { vistaAnadir, hayRevisionPendiente } from './vistas/anadir.js';
import { vistaBanco } from './vistas/banco.js';

const VISTAS = {
  '#practicar': { titulo: 'Practicar', pintar: vistaPracticar },
  '#anadir': { titulo: 'Añadir PDF', pintar: vistaAnadir },
  '#banco': { titulo: 'Mi banco', pintar: vistaBanco },
};

const principal = document.getElementById('contenido');
let direccionActual = null;

async function navegar() {
  // El enlace «Saltar al contenido» también cambia la dirección, pero no de vista.
  if (location.hash === '#contenido' && direccionActual) return;

  const esPrimeraCarga = direccionActual === null;
  direccionActual = VISTAS[location.hash] ? location.hash : '#practicar';
  const { titulo, pintar } = VISTAS[direccionActual];

  document.title = `${titulo} · Banco de test`;
  for (const enlace of document.querySelectorAll('.cabecera a')) {
    if (enlace.getAttribute('href') === direccionActual) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }

  // Un contenedor nuevo por visita: si una vista anterior termina tarde, no pisa a esta.
  const contenedor = h('div', { class: 'vista' });
  principal.replaceChildren(contenedor);
  try {
    await pintar(contenedor);
  } catch (error) {
    console.error(error);
    contenedor.replaceChildren(
      h('h1', { tabindex: '-1' }, 'No se puede abrir el banco'),
      h('p', {}, 'El navegador no ha dejado leer las preguntas guardadas. Suele pasar en ventanas privadas: prueba en una ventana normal.'),
    );
  }

  if (!esPrimeraCarga && contenedor.isConnected) {
    window.scrollTo(0, 0);
    contenedor.querySelector('h1')?.focus();
  }
}

window.addEventListener('hashchange', navegar);
window.addEventListener('beforeunload', (evento) => {
  if (hayRevisionPendiente()) evento.preventDefault();
});
navegar();
