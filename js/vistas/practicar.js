/** Vista «Practicar»: el mapa del banco → responder → resultado. */
import { h, rellenar, anunciar, plural, LETRAS } from '../dom.js';
import { todas, temasDe, anotarRespuesta } from '../banco.js';
import { estaCompleta } from '../analizador.js';
import { ESTADOS, estadoDe, trasResponder, leerDias, guardarDias, sumarRespuesta, racha, semana } from '../progreso.js';
import { titulo, cuerpo, conSubrayado } from './contenido.js';
import { crearExamen, contar, calcularNota } from '../examen.js';

// Viven fuera de la vista: el test sigue donde estaba si se visita otra pestaña.
let examen = null;
let posicion = 0;

// Al repetir las falladas, el test del que salen. El repaso no guarda nada y,
// al acabar, se vuelve al resultado de ese test tal como estaba.
let repasoDe = null;

// Lo elegido para el test, para no repetirlo en el siguiente.
const ajustes = { sinMarcar: new Set(), estado: 'todas', origen: 'todos', cantidad: 20 };

// Preguntas recién respondidas: al volver al mapa, sus celdas se iluminan.
let recientes = new Set();

export async function vistaPracticar(contenedor) {
  if (examen) pintarPregunta(contenedor);
  else await pintarInicio(contenedor);
}

/** Cambia de pantalla dentro de la vista y lleva el foco al título. */
function enfocarTitulo(contenedor) {
  window.scrollTo(0, 0);
  contenedor.querySelector('h1').focus();
}

const celda = (estado, extra = '') => h('i', { class: `celda celda-${estado} ${extra}` });

const origenDe = (pregunta) => pregunta.origen ?? '';
const elegidasDe = (listas) => listas.filter((p) => !ajustes.sinMarcar.has(p.tema)
  && (ajustes.origen === 'todos' || origenDe(p) === ajustes.origen)
  && (ajustes.estado === 'todas' || estadoDe(p) === ajustes.estado));

/* ---------- Inicio: el mapa ---------- */

async function pintarInicio(contenedor) {
  const banco = await todas();
  const listas = banco.filter(estaCompleta);
  if (!listas.length) {
    pintarVacio(contenedor, banco.length > 0);
    return;
  }

  const origenes = [...new Set(listas.map(origenDe))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  if (!origenes.includes(ajustes.origen)) ajustes.origen = 'todos';
  const delOrigen = () => listas.filter((p) => ajustes.origen === 'todos' || origenDe(p) === ajustes.origen);

  /* Temas: cada uno es una casilla con sus preguntas dibujadas dentro. */

  const temas = temasDe(listas).map((tema) => {
    const [, codigo = '', nombre = tema] = tema.match(/^(B\d+T\d+)\s+(.+)$/) ?? [];
    const mapa = h('span', { class: 'mapa', 'aria-hidden': 'true' });
    const cuenta = h('span', { class: 'tema-cuenta' });
    const control = h('input', {
      type: 'checkbox',
      checked: !ajustes.sinMarcar.has(tema),
      onchange: () => { marcar([tema], control.checked); },
    });
    const ficha = h('label', { class: 'tema' },
      h('span', { class: 'tema-cabecera' }, control,
        h('span', { class: 'tema-nombre' }, codigo ? h('b', {}, `${codigo} `) : null, nombre)),
      mapa,
      cuenta);
    return { tema, bloque: codigo.match(/^B\d+/)?.[0] ?? '', control, mapa, cuenta, ficha };
  });

  /** Casilla que marca o desmarca varios temas a la vez. */
  function casillaMultiple(texto, grupo) {
    const control = h('input', { type: 'checkbox', onchange: () => marcar(grupo.map((t) => t.tema), control.checked) });
    return { grupo, control, etiqueta: h('label', { class: 'casilla' }, control, h('span', {}, texto)) };
  }
  const bloques = [...new Set(temas.map((t) => t.bloque))].sort((a, b) => (a || 'Z').localeCompare(b || 'Z'));
  const secciones = bloques.length > 1
    ? bloques.map((bloque) => casillaMultiple(bloque ? `Bloque ${bloque.slice(1)}` : 'Otros temas', temas.filter((t) => t.bloque === bloque)))
    : [];
  const multiples = [casillaMultiple('Todos los temas', temas), ...secciones];

  function marcar(nombres, marcado) {
    for (const nombre of nombres) {
      if (marcado) ajustes.sinMarcar.delete(nombre);
      else ajustes.sinMarcar.add(nombre);
    }
    actualizar();
  }

  function pintarMapas() {
    const orden = Object.keys(ESTADOS);
    const visibles = delOrigen();
    for (const { tema, mapa, cuenta, ficha } of temas) {
      const suyas = visibles.filter((p) => p.tema === tema)
        .map((p) => ({ id: p.id, estado: estadoDe(p) }))
        .sort((a, b) => orden.indexOf(a.estado) - orden.indexOf(b.estado));
      mapa.replaceChildren(...suyas.map(({ id, estado }) => celda(estado,
        `${recientes.has(id) ? 'celda-reciente' : ''} ${ajustes.estado !== 'todas' && ajustes.estado !== estado ? 'celda-apagada' : ''}`)));
      const dominadas = suyas.filter((p) => p.estado === 'dominada').length;
      cuenta.textContent = `${plural(suyas.length, 'pregunta')}${dominadas ? `, ${plural(dominadas, 'dominada')}` : ''}`;
      ficha.classList.toggle('tema-vacio', !suyas.length);
    }
    for (const { valor, total } of filtros) {
      total.textContent = visibles.filter((p) => valor === 'todas' || estadoDe(p) === valor).length;
    }
  }

  /* Filtro por estado. Sirve también de leyenda del mapa. */

  const filtros = Object.entries({ todas: 'Todas', ...ESTADOS }).map(([valor, nombre]) => {
    const total = h('span', { class: 'filtro-total' });
    const control = h('input', {
      type: 'radio',
      name: 'estado',
      checked: ajustes.estado === valor,
      onchange: () => { ajustes.estado = valor; pintarMapas(); actualizar(); },
    });
    return {
      valor,
      total,
      etiqueta: h('label', { class: 'filtro' }, control,
        valor === 'todas' ? null : h('span', { 'aria-hidden': 'true' }, celda(valor)),
        h('span', {}, nombre), total),
    };
  });

  /* Lanzador */

  const cantidad = h('input', {
    type: 'number', id: 'cantidad', min: 1, step: 1, required: true, inputmode: 'numeric', 'aria-describedby': 'disponibles',
    value: ajustes.cantidad,
    oninput: () => { ajustes.cantidad = Number(cantidad.value); actualizar(); },
  });
  const atajos = [10, 20, 50, 100].map((n) => h('button', {
    class: 'atajo',
    type: 'button',
    onclick: () => { cantidad.value = n; ajustes.cantidad = n; actualizar(); },
  }, n));
  const disponibles = h('p', { class: 'ayuda', id: 'disponibles', role: 'status' });
  const empezar = h('button', { class: 'boton boton-grande', type: 'submit' });
  const elegirOrigen = h('select', {
    id: 'origen',
    onchange: () => {
      ajustes.origen = elegirOrigen.selectedIndex === 0 ? 'todos' : origenes[elegirOrigen.selectedIndex - 1];
      pintarMapas();
      actualizar();
    },
  },
  h('option', {}, 'Todos'),
  origenes.map((origen) => h('option', {}, origen || 'Sin PDF de origen')));
  elegirOrigen.selectedIndex = ajustes.origen === 'todos' ? 0 : origenes.indexOf(ajustes.origen) + 1;

  function actualizar() {
    for (const { tema, control } of temas) control.checked = !ajustes.sinMarcar.has(tema);
    for (const { grupo, control } of multiples) {
      const marcados = grupo.filter((t) => t.control.checked).length;
      control.checked = marcados === grupo.length;
      control.indeterminate = marcados > 0 && marcados < grupo.length;
    }
    for (const atajo of atajos) atajo.setAttribute('aria-pressed', String(Number(atajo.textContent) === ajustes.cantidad));

    const { length } = elegidasDe(listas);
    const saldran = Math.min(length, Math.max(1, ajustes.cantidad || 1));
    disponibles.textContent = !length
      ? 'No hay preguntas con esa elección. Marca más temas o cambia el filtro.'
      : length < ajustes.cantidad ? `Con esa elección solo hay ${length}.` : `Elegidas al azar entre ${length}.`;
    empezar.textContent = length ? `Empezar ${plural(saldran, 'pregunta')}` : 'Empezar';
    empezar.disabled = !length;
  }

  const dominadas = listas.filter((p) => estadoDe(p) === 'dominada').length;

  rellenar(contenedor,
    h('div', { class: 'inicio' },
      h('header', { class: 'inicio-cabecera' },
        h('h1', { tabindex: '-1' }, h('span', { class: 'cifra' }, dominadas), ` de ${plural(listas.length, 'pregunta')} ${dominadas === 1 ? 'dominada' : 'dominadas'}`),
        actividad()),
      h('form', {
        class: 'lanzador',
        onsubmit: (evento) => {
          evento.preventDefault();
          empezarExamen(contenedor, elegidasDe(listas), ajustes.cantidad);
        },
      },
      h('div', { class: 'campo' },
        h('label', { for: 'cantidad' }, 'Preguntas del test'),
        cantidad,
        h('div', { class: 'atajos', role: 'group', 'aria-label': 'Cantidades rápidas' }, atajos)),
      origenes.length > 1 ? h('div', { class: 'campo' }, h('label', { for: 'origen' }, 'PDF de origen'), elegirOrigen) : null,
      empezar,
      disponibles,
      banco.length > listas.length
        ? h('p', { class: 'ayuda' }, `${plural(banco.length - listas.length, 'pregunta incompleta', 'preguntas incompletas')} sin usar. `, h('a', { href: '#banco' }, 'Completar'))
        : null),
      h('div', { class: 'tablero' },
        h('fieldset', { class: 'filtro-estado' }, h('legend', { class: 'solo-lectores' }, 'Qué preguntas entran'), filtros.map((f) => f.etiqueta)),
        h('fieldset', { class: 'temas' },
          h('legend', { class: 'solo-lectores' }, 'Temas'),
          temas.length > 1 ? multiples[0].etiqueta : null,
          secciones.length
            ? secciones.map(({ etiqueta, grupo }) => h('div', { class: 'bloque' }, etiqueta, h('div', { class: 'temas-lista' }, grupo.map((t) => t.ficha))))
            : h('div', { class: 'temas-lista' }, temas.map((t) => t.ficha))))),
  );
  pintarMapas();
  actualizar();
  recientes = new Set();
}

/** Los últimos siete días y la racha. */
function actividad() {
  const dias = leerDias();
  const ultimos = semana(dias);
  const seguidos = racha(dias);
  const hoy = ultimos.at(-1).hechas;
  const maximo = Math.max(1, ...ultimos.map((d) => d.hechas));

  return h('div', { class: 'actividad' },
    h('div', { class: 'actividad-dias', 'aria-hidden': 'true' }, ultimos.map(({ fecha, hechas }) => h('span', { class: 'dia' },
      h('span', { class: 'dia-barra', style: `--alto: ${hechas ? 0.15 + 0.85 * (hechas / maximo) : 0}` }),
      fecha.toLocaleDateString('es', { weekday: 'narrow' })))),
    h('p', {},
      h('strong', {}, seguidos ? `${plural(seguidos, 'día')} ${seguidos === 1 ? 'de racha' : 'seguidos'}` : 'Empieza hoy tu racha'),
      h('br'),
      hoy ? `Hoy llevas ${plural(hoy, 'pregunta')}` : 'Hoy aún no has practicado'));
}

function pintarVacio(contenedor, hayIncompletas) {
  rellenar(contenedor,
    h('div', { class: 'vacio' },
      h('div', { class: 'mapa mapa-vacio', 'aria-hidden': 'true' }, Array.from({ length: 240 }, () => celda('nueva'))),
      h('h1', { tabindex: '-1' }, hayIncompletas ? 'Falta marcar las respuestas' : 'Aquí irá tu banco de preguntas'),
      h('p', { class: 'entradilla' }, hayIncompletas
        ? 'Tus preguntas guardadas están incompletas. Marca la opción correcta de cada una para poder practicar.'
        : 'Sube un simulacro en PDF. Cada pregunta será un cuadro de este mapa, y se irá llenando según las domines.'),
      hayIncompletas
        ? h('a', { class: 'boton boton-grande', href: '#banco' }, 'Completar preguntas')
        : h('a', { class: 'boton boton-grande', href: '#anadir' }, 'Añadir mi primer PDF')));
}

function empezarExamen(contenedor, preguntas, cantidad, original = null) {
  repasoDe = original;
  examen = crearExamen(preguntas, cantidad);
  posicion = 0;
  pintarPregunta(contenedor);
  enfocarTitulo(contenedor);
}

/* ---------- Responder ---------- */

const acertada = ({ opciones, elegida }) => elegida !== null && opciones[elegida].correcta;

/** Una celda por pregunta del test, con el mismo código de colores que el mapa. */
function tira(preguntas, actual = -1) {
  return h('div', { class: `tira ${preguntas.length > 60 ? 'tira-densa' : ''}`, 'aria-hidden': 'true' }, preguntas.map((p, i) => celda(
    p.elegida === null ? 'nueva' : acertada(p) ? 'dominada' : 'fallada', i === actual ? 'celda-actual' : '')));
}

/** Aciertos seguidos hasta la pregunta actual. */
function seguidas() {
  let n = 0;
  while (n <= posicion && acertada(examen[posicion - n])) n++;
  return n;
}

function pintarPregunta(contenedor) {
  const actual = examen[posicion];
  const esUltima = posicion === examen.length - 1;

  const botones = actual.opciones.map((opcion, i) => h('button', {
    class: 'opcion', type: 'button', onclick: () => responder(i),
  },
  h('span', { class: 'tecla' }, LETRAS[i]),
  h('span', { class: 'opcion-texto' }, ...conSubrayado(opcion.texto)),
  h('span', { class: 'opcion-nota' })));

  const veredicto = h('p', { class: 'veredicto' }, h('span', { class: 'pista' }, 'Responde con las teclas A, B, C y D'));
  const siguiente = h('button', { class: 'boton', type: 'button', hidden: true, onclick: avanzar }, !esUltima ? 'Siguiente' : repasoDe ? 'Volver al resultado' : 'Ver resultado');
  const terminar = h('button', {
    class: 'enlace terminar',
    type: 'button',
    onclick: () => { pintarResultado(contenedor); enfocarTitulo(contenedor); },
  }, 'Terminar');
  const pie = h('div', { class: 'pie-examen' }, veredicto, siguiente);
  const zonaTira = h('div', {}, tira(examen, posicion));

  function mostrarCorreccion() {
    const bien = acertada(actual);
    botones.forEach((boton, i) => {
      // aria-disabled en vez de disabled: se puede seguir leyendo con el teclado.
      boton.setAttribute('aria-disabled', 'true');
      const nota = boton.querySelector('.opcion-nota');
      if (actual.opciones[i].correcta) {
        boton.classList.add('opcion-bien');
        nota.textContent = '✓ Correcta';
      } else if (i === actual.elegida) {
        boton.classList.add('opcion-mal');
        nota.textContent = '✗ Tu respuesta';
      }
    });
    const correcta = actual.opciones.findIndex((o) => o.correcta);
    const enRacha = seguidas();
    veredicto.textContent = !bien ? `Era la ${LETRAS[correcta]}` : enRacha >= 3 ? `¡Correcta! Van ${enRacha} seguidas` : '¡Correcta!';
    pie.classList.add(bien ? 'pie-bien' : 'pie-mal');
    siguiente.hidden = false;
    terminar.hidden = esUltima;
    zonaTira.replaceChildren(tira(examen, posicion));
    return bien ? veredicto.textContent : `Incorrecta. La respuesta correcta es la ${LETRAS[correcta]}: ${actual.opciones[correcta].texto}`;
  }

  function responder(i) {
    if (actual.elegida !== null) return;
    actual.elegida = i;
    if (!repasoDe) apuntar(actual);
    anunciar(mostrarCorreccion());
    siguiente.focus({ preventScroll: true });
  }

  function avanzar() {
    if (esUltima) {
      pintarResultado(contenedor);
    } else {
      posicion++;
      pintarPregunta(contenedor);
    }
    enfocarTitulo(contenedor);
  }

  // Los atajos solo funcionan con el foco dentro del test, para no chocar con
  // los de los lectores de pantalla ni con quien escribe en otro sitio.
  function alPulsar(evento) {
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
    const i = Math.max('abcd'.indexOf(evento.key.toLowerCase()), '1234'.indexOf(evento.key));
    if (evento.key.length === 1 && i >= 0 && i < botones.length) responder(i);
  }

  rellenar(contenedor,
    h('div', { class: 'examen', tabindex: '-1', onkeydown: alPulsar },
      h('div', { class: 'examen-cabecera' },
        h('p', { class: 'examen-numero' }, h('span', { class: 'solo-lectores' }, 'Pregunta '), h('b', {}, posicion + 1), ` de ${examen.length}`),
        h('p', { class: 'examen-tema' }, repasoDe ? h('strong', {}, 'Repaso, no cuenta. ') : null, actual.pregunta.tema),
        terminar),
      zonaTira,
      h('h1', { class: 'enunciado', tabindex: '-1' }, ...conSubrayado(titulo(actual.pregunta))),
      cuerpo(actual.pregunta),
      h('div', { class: 'opciones', role: 'group', 'aria-label': 'Opciones' }, botones),
      pie),
  );
  if (actual.elegida !== null) mostrarCorreccion();
}

/** Guarda la respuesta en el progreso. Si falla, el test sigue igual. */
function apuntar(respondida) {
  const { pregunta } = respondida;
  const bien = acertada(respondida);
  respondida.antes = estadoDe(pregunta);
  pregunta.progreso = trasResponder(pregunta.progreso, bien);
  recientes.add(pregunta.id);
  guardarDias(sumarRespuesta(leerDias(), bien));
  anotarRespuesta(pregunta.id, bien).catch((error) => console.error('No se ha guardado el progreso', error));
}

/* ---------- Resultado ---------- */

function pintarResultado(contenedor) {
  const repaso = repasoDe && contar(examen);
  const terminado = repasoDe ?? examen;
  // El test ha acabado: al volver a esta vista sale el mapa.
  examen = null;
  repasoDe = null;

  const recuento = contar(terminado);
  const nota = calcularNota(recuento).toLocaleString('es', { maximumFractionDigits: 2 });
  const falladas = terminado.filter((p) => p.elegida !== null && !acertada(p));
  const nuevasDominadas = terminado.filter((p) => p.elegida !== null && p.antes !== 'dominada' && estadoDe(p.pregunta) === 'dominada').length;

  const porTema = temasDe(terminado.map((p) => p.pregunta)).map((tema) => {
    const suyas = terminado.filter((p) => p.pregunta.tema === tema);
    return { tema, suyas, bien: suyas.filter(acertada).length };
  });

  const volver = () => pintarInicio(contenedor).then(() => enfocarTitulo(contenedor));
  async function repetirAjustes() {
    const preguntas = elegidasDe((await todas()).filter(estaCompleta));
    // Con el filtro «Falladas» puede que ya no quede ninguna.
    if (preguntas.length) empezarExamen(contenedor, preguntas, ajustes.cantidad);
    else await volver();
  }

  rellenar(contenedor,
    h('div', { class: 'resultado' },
      h('div', { class: 'marcador' },
        h('h1', { tabindex: '-1' }, h('span', { class: 'solo-lectores' }, 'Tu nota: '), h('span', { class: 'cifra' }, nota), h('small', {}, ' sobre 10')),
        h('dl', { class: 'recuento' },
          h('div', {}, h('dt', {}, 'Aciertos'), h('dd', {}, recuento.aciertos)),
          h('div', {}, h('dt', {}, 'Fallos (restan 1/3)'), h('dd', {}, recuento.fallos)),
          h('div', {}, h('dt', {}, 'Sin contestar'), h('dd', {}, recuento.blancos)))),
      tira(terminado),
      repaso ? h('p', {}, h('strong', {}, `Repaso: has acertado ${repaso.aciertos} de ${falladas.length}.`), ' No cambia tu nota, y siguen como falladas en el mapa.') : null,
      nuevasDominadas ? h('p', { class: 'logro' }, `${plural(nuevasDominadas, 'pregunta')} más ${nuevasDominadas === 1 ? 'dominada' : 'dominadas'} en tu mapa.`) : null,
      h('div', { class: 'acciones' },
        h('button', { class: 'boton boton-grande', type: 'button', onclick: repetirAjustes }, 'Otro test igual'),
        falladas.length
          ? h('button', {
            class: 'boton-suave',
            type: 'button',
            onclick: () => empezarExamen(contenedor, falladas.map((f) => f.pregunta), falladas.length, terminado),
          }, `Repetir ${falladas.length === 1 ? 'la fallada' : `las ${falladas.length} falladas`}`)
          : null,
        h('button', { class: 'boton-suave', type: 'button', onclick: volver }, 'Volver al mapa')),
      porTema.length > 1
        ? h('section', {},
          h('h2', {}, 'Por tema'),
          h('ul', { class: 'por-tema lista-limpia' }, porTema.map(({ tema, suyas, bien }) => h('li', {},
            h('span', {}, tema), tira(suyas), h('b', {}, `${bien} de ${suyas.length}`)))))
        : null,
      falladas.length
        ? h('section', {},
          h('h2', {}, 'Para repasar'),
          h('ol', { class: 'pila lista-limpia' }, falladas.map(({ pregunta, opciones, elegida }) => h('li', { class: 'hoja repaso' },
            h('h3', {}, ...conSubrayado(titulo(pregunta))),
            cuerpo(pregunta),
            h('p', { class: 'texto-mal' }, '✗ Tu respuesta: ', ...conSubrayado(opciones[elegida].texto)),
            h('p', { class: 'texto-bien' }, '✓ Correcta: ', ...conSubrayado(opciones.find((o) => o.correcta).texto))))))
        : null),
  );
}
