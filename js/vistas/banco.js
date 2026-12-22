/** Vista «Mi banco»: consultar, corregir y borrar preguntas, y hacer copias de seguridad. */
import { h, rellenar, anunciar, plural, nuevoId, LETRAS } from '../dom.js';
import { todas, guardar, borrar, renombrarTema, temasDe, exportar, importarCopia } from '../banco.js';
import { estaCompleta, limpiar } from '../analizador.js';
import { titulo, cuerpo, conSubrayado } from './contenido.js';
import { crearEditor, queFalta } from './editor.js';

const POR_TANDA = 50;

export async function vistaBanco(contenedor, temaElegido = '') {
  const preguntas = await todas();
  const temas = temasDe(preguntas);
  const listaTemas = nuevoId('temas');
  let visibles = POR_TANDA;

  const resumen = h('p', { class: 'entradilla' });
  const lista = h('ul', { class: 'pila lista-limpia' });
  const mas = h('button', { class: 'boton-suave', type: 'button', onclick: () => { visibles += POR_TANDA; pintarLista(); } }, 'Ver más preguntas');

  const filtroTema = h('select', { id: 'filtro-tema', onchange: filtrar },
    h('option', { value: '' }, 'Todos los temas'),
    temas.map((tema) => h('option', { value: tema }, tema)));
  filtroTema.value = temas.includes(temaElegido) ? temaElegido : '';
  const filtroIncompletas = h('input', { type: 'checkbox', onchange: filtrar });

  /* ---------- Lista ---------- */

  function filtrar() {
    visibles = POR_TANDA;
    pintarLista();
    renombrar.hidden = !filtroTema.value;
    nuevoNombre.value = filtroTema.value;
  }

  function pintarResumen() {
    const incompletas = preguntas.filter((p) => !estaCompleta(p)).length;
    resumen.textContent = plural(preguntas.length, 'pregunta guardada', 'preguntas guardadas')
      + (incompletas ? `, ${plural(incompletas, 'incompleta')}.` : '.');
  }

  function pintarLista() {
    const filtradas = preguntas.filter((p) => (!filtroTema.value || p.tema === filtroTema.value)
      && (!filtroIncompletas.checked || !estaCompleta(p)));
    lista.replaceChildren(...filtradas.slice(0, visibles).map(ficha));
    if (!filtradas.length) lista.replaceChildren(h('li', {}, 'No hay preguntas con ese filtro.'));
    mas.hidden = filtradas.length <= visibles;
    pintarResumen();
  }

  function ficha(pregunta) {
    const elemento = h('li', { class: 'hoja ficha' });

    function pintarLectura() {
      const falta = queFalta(pregunta);
      const editar = h('button', { class: 'boton-suave', type: 'button', onclick: pintarEdicion }, 'Editar', h('span', { class: 'solo-lectores' }, `: ${titulo(pregunta)}`));
      rellenar(elemento,
        h('p', { class: 'examen-tema' }, [pregunta.tema, pregunta.origen].filter(Boolean).join(' · ')),
        h('h2', {}, ...conSubrayado(titulo(pregunta) || 'Sin enunciado')),
        cuerpo(pregunta),
        falta ? h('p', { class: 'estado estado-mal' }, `⚠ ${falta}`) : null,
        h('ul', { class: 'ficha-opciones' }, pregunta.opciones.map((opcion, i) => h('li', { class: i === pregunta.correcta ? 'texto-bien' : '' },
          `${LETRAS[i]}. `, ...conSubrayado(opcion), i === pregunta.correcta ? ' ✓' : '', i === pregunta.correcta ? h('span', { class: 'solo-lectores' }, ' (correcta)') : null))),
        h('div', { class: 'acciones' },
          editar,
          h('button', { class: 'boton-suave', type: 'button', onclick: eliminar }, 'Borrar', h('span', { class: 'solo-lectores' }, `: ${titulo(pregunta)}`))),
      );
      return editar;
    }

    function pintarEdicion() {
      const copia = { ...pregunta, opciones: [...pregunta.opciones], figuras: [...(pregunta.figuras ?? [])] };
      const confirmar = async () => {
        const limpia = limpiar(copia);
        Object.assign(pregunta, limpia, { tema: limpia.tema || 'Sin tema' });
        await guardar(pregunta);
        pintarLectura().focus();
        pintarResumen();
        anunciar('Cambios guardados.');
      };
      rellenar(elemento, crearEditor(copia, {
        titulo: 'Editar pregunta',
        temas,
        acciones: [
          h('button', { class: 'boton', type: 'button', onclick: confirmar }, 'Guardar cambios'),
          h('button', { class: 'boton-suave', type: 'button', onclick: () => pintarLectura().focus() }, 'Cancelar'),
        ],
      }));
      elemento.querySelector('textarea').focus();
    }

    // Se borra al momento, pero se puede deshacer: molesta menos que confirmar cada vez.
    async function eliminar() {
      await borrar(pregunta.id);
      const indice = preguntas.indexOf(pregunta);
      preguntas.splice(indice, 1);
      pintarResumen();
      const deshacer = h('button', {
        class: 'boton-suave',
        type: 'button',
        onclick: async () => {
          await guardar(pregunta);
          preguntas.splice(indice, 0, pregunta);
          pintarResumen();
          pintarLectura().focus();
          anunciar('Pregunta recuperada.');
        },
      }, 'Deshacer');
      rellenar(elemento, h('div', { class: 'acciones' }, h('p', {}, 'Pregunta borrada.'), deshacer));
      deshacer.focus();
      anunciar('Pregunta borrada.');
    }

    pintarLectura();
    return elemento;
  }

  /* ---------- Cambiar el nombre de un tema ---------- */

  const nuevoNombre = h('input', { type: 'text', id: 'nuevo-nombre', required: true, list: listaTemas });
  const renombrar = h('form', {
    class: 'campo-en-linea',
    onsubmit: async (evento) => {
      evento.preventDefault();
      const nombre = nuevoNombre.value.trim();
      if (!nombre || nombre === filtroTema.value) return;
      await renombrarTema(filtroTema.value, nombre);
      await vistaBanco(contenedor, nombre);
      contenedor.querySelector('#filtro-tema').focus();
      anunciar(`El tema ahora se llama ${nombre}.`);
    },
  },
  h('div', { class: 'campo' }, h('label', { for: 'nuevo-nombre' }, 'Nombre del tema'), nuevoNombre),
  h('button', { class: 'boton-suave', type: 'submit' }, 'Cambiar nombre'));

  /* ---------- Copia de seguridad ---------- */

  async function descargar() {
    const url = URL.createObjectURL(new Blob([await exportar()], { type: 'application/json' }));
    h('a', { href: url, download: `banco-test-${new Date().toLocaleDateString('sv')}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const resultadoCopia = h('p', { class: 'aviso', role: 'status' });
  const archivoCopia = h('input', {
    type: 'file',
    id: 'copia',
    accept: 'application/json,.json',
    onchange: async () => {
      const [archivo] = archivoCopia.files;
      if (!archivo) return;
      try {
        const { anadidas, repetidas } = await importarCopia(await archivo.text());
        await vistaBanco(contenedor);
        contenedor.querySelector('h1').focus();
        anunciar(`${plural(anadidas, 'pregunta recuperada', 'preguntas recuperadas')}. ${plural(repetidas, 'repetida')}.`);
      } catch (error) {
        resultadoCopia.textContent = error.message;
      }
    },
  });

  const copia = h('section', { class: 'hoja' },
    h('h2', {}, 'Copia de seguridad'),
    h('p', {}, 'Las preguntas se guardan en este navegador. Si borras sus datos o cambias de ordenador, las perderás: descarga una copia de vez en cuando.'),
    preguntas.length ? h('div', { class: 'acciones' }, h('button', { class: 'boton-suave', type: 'button', onclick: descargar }, 'Descargar copia')) : null,
    h('div', { class: 'campo' }, h('label', { for: 'copia' }, 'Recuperar una copia'), archivoCopia),
    resultadoCopia);

  /* ---------- Composición ---------- */

  rellenar(contenedor,
    h('h1', { tabindex: '-1' }, 'Mi banco'),
    ...(preguntas.length
      ? [
        resumen,
        h('datalist', { id: listaTemas }, temas.map((tema) => h('option', { value: tema }))),
        h('div', { class: 'filtros' },
          h('div', { class: 'campo' }, h('label', { for: 'filtro-tema' }, 'Tema'), filtroTema),
          h('label', { class: 'casilla' }, filtroIncompletas, h('span', {}, 'Solo incompletas')),
          renombrar),
        lista,
        mas,
      ]
      : [h('div', { class: 'hoja' },
        h('p', {}, 'Todavía no hay preguntas. Añade un PDF o recupera una copia de seguridad.'),
        h('div', { class: 'acciones' }, h('a', { class: 'boton', href: '#anadir' }, 'Añadir PDF')))]),
    copia,
  );
  filtrar();
}
