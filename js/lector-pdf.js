/**
 * Lector de PDF: convierte un archivo PDF en líneas de texto y figuras.
 *
 * Aquí termina todo lo que sabe de PDFs la aplicación. analizador.js recibe,
 * por cada página, una lista de objetos sencillos:
 *
 *   línea:  { texto, negrita, codigo, x, xFin, y, anchoLetra }
 *   figura: { figura: 'data:image/…', x, xFin, y }
 *
 * Las medidas están en puntos y la `y` crece hacia arriba, como en el PDF.
 */

const NEGRITA = /bold|black|heavy|negrita/i;
const MONOESPACIADA = /consol|courier|mono|menlo|typewriter|code/i;

/** Marca de subrayado: se escribe detrás de cada letra subrayada. */
const SUBRAYADO = '\u0332';

const SUPERINDICES = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ' };
const SUBINDICES = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎' };

/** Carga pdf.js solo la primera vez que hace falta (pesa casi 2 MB). */
async function cargarPdfjs() {
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    '../vendor/pdfjs/pdf.worker.min.mjs',
    import.meta.url,
  ).href;
  return pdfjs;
}

/** «10» en pequeño y elevado → «¹⁰». Si no hay símbolo para algo, «^(x)» o «_(x)». */
function indice(texto, elevado) {
  const tabla = elevado ? SUPERINDICES : SUBINDICES;
  const letras = [...texto.trim()];
  if (letras.every((letra) => tabla[letra])) return letras.map((letra) => tabla[letra]).join('');
  return `${elevado ? '^' : '_'}(${texto.trim()})`;
}

/** Anchura aproximada de una letra. Solo importa la proporción entre unas y otras. */
function anchoAproximado(letra) {
  if (/[\s.,;:'|!iIjl]/.test(letra)) return 0.24;
  if (/[()[\]{}frt\-/"]/.test(letra)) return 0.32;
  if (/[mwMW@%]/.test(letra)) return 0.8;
  if (/[A-ZÁÉÍÓÚÑ]/.test(letra)) return 0.58;
  return 0.49;
}

/**
 * Marca las palabras que tienen una raya justo debajo. El subrayado de un PDF
 * no es una propiedad del texto: es un rectángulo muy fino dibujado aparte.
 */
function marcarSubrayado(trozo, rayas) {
  const [, , , , x, y] = trozo.transform;
  const debajo = rayas.filter((r) => r.y <= y + 0.5 && r.y >= y - trozo.height * 0.3 && r.xFin > x && r.x < x + trozo.width);
  if (!debajo.length) return trozo.str;

  const total = [...trozo.str].reduce((suma, letra) => suma + anchoAproximado(letra), 0);
  const escala = trozo.width / total;
  let posicion = x;
  return trozo.str.split(/([\p{Letter}\p{Number}_]+)/u).map((parte, i) => {
    const inicio = posicion;
    posicion += [...parte].reduce((suma, letra) => suma + anchoAproximado(letra), 0) * escala;
    const centro = (inicio + posicion) / 2;
    const esPalabra = i % 2 === 1;
    return esPalabra && debajo.some((r) => r.x <= centro && r.xFin >= centro)
      ? [...parte].map((letra) => letra + SUBRAYADO).join('')
      : parte;
  }).join('');
}

/**
 * Agrupa los trozos de texto de una página en líneas.
 *
 * Se respeta el orden en que el PDF guarda los trozos, en lugar de ordenarlos
 * por altura: así, en un PDF a dos columnas no se mezcla la izquierda con la
 * derecha.
 *
 * Un hueco grande dentro de una línea se conserva como tabulador (\t). Permite
 * saber que «a) Uno      b) Dos» son dos opciones, y que «a) (a XOR b) AND c»
 * es una sola.
 *
 * @param {Array} trozos elementos de getTextContent(): { str, transform, width, height, fontName, hasEOL }
 * @param {(id: string) => {negrita: boolean, codigo: boolean}} estiloDe
 * @param {{x: number, xFin: number, y: number}[]} rayas posibles subrayados
 */
export function agruparEnLineas(trozos, estiloDe, rayas = []) {
  const lineas = [];
  let actual = null;

  const cerrar = () => {
    if (actual?.texto.trim()) {
      const { x, finX, letras } = actual;
      // Un título subrayado entero no aporta nada; solo interesa el contraste.
      const palabras = actual.texto.match(/[\p{Letter}\p{Number}]\u0332?/gu) ?? [];
      const todoSubrayado = palabras.length > 0 && palabras.every((p) => p.endsWith(SUBRAYADO));
      const texto = todoSubrayado ? actual.texto.replaceAll(SUBRAYADO, '') : actual.texto;
      lineas.push({
        // NFC: algunos PDFs guardan «ó» como «o» + tilde suelta.
        texto: texto.normalize('NFC').replace(/[^\S\t]+/g, ' ').replace(/ *\t[ \t]*/g, '\t').trim(),
        // «a)» puede ir en redonda y el resto en negrita: basta con la mayoría.
        negrita: actual.letrasNegrita / letras > 0.6,
        codigo: actual.letrasCodigo / letras > 0.6,
        x,
        xFin: finX,
        y: Math.round(actual.y),
        anchoLetra: actual.anchoLetra,
      });
    }
    actual = null;
  };

  for (const trozo of trozos) {
    if (typeof trozo.str !== 'string') continue;

    const [, , , , x, y] = trozo.transform;
    const alto = trozo.height || actual?.alto || 10;

    // Un índice (m², log₂) sube o baja poco; una línea nueva, casi una altura entera.
    if (actual && Math.abs(y - actual.y) > Math.max(alto, actual.alto) * 0.6) cerrar();

    if (trozo.str.trim()) {
      actual ??= { texto: '', x, y, alto, finX: x, letras: 0, letrasNegrita: 0, letrasCodigo: 0, anchoLetra: trozo.width / trozo.str.length };

      // Muchos PDFs no guardan los espacios: solo dejan un hueco entre trozos.
      const hueco = x - actual.finX;
      if (actual.texto && hueco > alto * 1.2) actual.texto += '\t';
      else if (actual.texto && (hueco > alto * 0.15 || hueco < -alto)) actual.texto += ' ';

      const desnivel = (y - actual.y) / actual.alto;
      const esIndice = actual.texto && alto < actual.alto * 0.8 && (desnivel > 0.15 || desnivel < -0.05);
      actual.texto += esIndice ? indice(trozo.str, desnivel > 0) : marcarSubrayado(trozo, rayas);

      const letras = trozo.str.replace(/\s/g, '').length;
      const estilo = estiloDe(trozo.fontName);
      actual.finX = x + trozo.width;
      actual.letras += letras;
      if (estilo.negrita) actual.letrasNegrita += letras;
      if (estilo.codigo) actual.letrasCodigo += letras;
    } else if (actual && trozo.str) {
      actual.texto += ' ';
    }

    if (trozo.hasEOL) cerrar();
  }
  cerrar();
  return lineas;
}

/**
 * Espera a que llegue una fuente (pdf.js las prepara en otro hilo).
 * Si no llega en 2 segundos se sigue sin ella: solo se pierde su estilo.
 */
function esperarFuente(pagina, id) {
  return new Promise((resolver) => {
    const limite = setTimeout(() => resolver(null), 2000);
    pagina.commonObjs.get(id, (fuente) => {
      clearTimeout(limite);
      resolver(fuente);
    });
  });
}

/** Busca en las órdenes de dibujo de una página dónde hay imágenes y rayas horizontales. */
function localizarDibujos({ OPS, Util }, { fnArray, argsArray }) {
  const imagenes = [];
  const rayas = [];
  const guardadas = [];
  let matriz = [1, 0, 0, 1, 0, 0]; // cómo se traducen las coordenadas en este momento

  const caja = (x1, y1, x2, y2) => {
    const [a, b, c, d, e, f] = matriz;
    const xs = [a * x1 + c * y1 + e, a * x2 + c * y2 + e, a * x1 + c * y2 + e, a * x2 + c * y1 + e];
    const ys = [b * x1 + d * y1 + f, b * x2 + d * y2 + f, b * x1 + d * y2 + f, b * x2 + d * y1 + f];
    return { x: Math.min(...xs), xFin: Math.max(...xs), y: Math.min(...ys), yFin: Math.max(...ys) };
  };

  fnArray.forEach((orden, i) => {
    const args = argsArray[i];
    switch (orden) {
      case OPS.save: guardadas.push(matriz); break;
      case OPS.restore: matriz = guardadas.pop() ?? matriz; break;
      case OPS.transform: matriz = Util.transform(matriz, args); break;
      case OPS.paintFormXObjectBegin:
        guardadas.push(matriz);
        if (args[0]) matriz = Util.transform(matriz, args[0]);
        break;
      case OPS.paintFormXObjectEnd: matriz = guardadas.pop() ?? matriz; break;
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject:
      case OPS.paintImageMaskXObject:
        imagenes.push(caja(0, 0, 1, 1)); // toda imagen se dibuja en un cuadrado de 1×1 deformado
        break;
      case OPS.constructPath: {
        const limites = args[2];
        if (!limites) break;
        const raya = caja(...limites);
        if (args[0] !== OPS.endPath && raya.yFin - raya.y < 1.5 && raya.xFin - raya.x > 2) rayas.push(raya);
        break;
      }
      default:
    }
  });
  return { imagenes, rayas };
}

/** Une en una sola figura las imágenes que se tocan. */
function juntarCajas(cajas) {
  const juntas = [];
  for (let caja of cajas) {
    for (let i = juntas.length - 1; i >= 0; i--) {
      const otra = juntas[i];
      const margen = 5;
      if (caja.x > otra.xFin + margen || otra.x > caja.xFin + margen || caja.y > otra.yFin + margen || otra.y > caja.yFin + margen) continue;
      caja = {
        x: Math.min(caja.x, otra.x), xFin: Math.max(caja.xFin, otra.xFin), y: Math.min(caja.y, otra.y), yFin: Math.max(caja.yFin, otra.yFin),
      };
      juntas.splice(i, 1);
    }
    juntas.push(caja);
  }
  return juntas;
}

/** Descarta logotipos y marcas de agua (se repiten en varias páginas) y los iconos pequeños. */
function elegirFiguras(imagenesPorPagina) {
  const clave = (c) => [c.x, c.xFin, c.y, c.yFin].map(Math.round).join();
  const veces = new Map();
  for (const imagenes of imagenesPorPagina) {
    for (const c of new Set(imagenes.map(clave))) veces.set(c, (veces.get(c) ?? 0) + 1);
  }
  return imagenesPorPagina.map((imagenes) => juntarCajas(
    imagenes.filter((c) => veces.get(clave(c)) === 1 && c.xFin - c.x > 50 && c.yFin - c.y > 35),
  ));
}

/** Dibuja un trozo de página y lo devuelve como imagen. */
async function recortar(pdfjs, pagina, caja) {
  const escala = 2; // el doble de resolución, para que se lea bien ampliada
  // La matriz de la página pasa de puntos del PDF a píxeles (e invierte la altura).
  const [a, b, c, d, e, f] = pagina.getViewport({ scale: escala }).transform;
  const aPixeles = (x, y) => [a * x + c * y + e, b * x + d * y + f];
  const [x1, y1] = aPixeles(caja.x, caja.y);
  const [x2, y2] = aPixeles(caja.xFin, caja.yFin);
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.ceil(Math.abs(x2 - x1));
  lienzo.height = Math.ceil(Math.abs(y2 - y1));
  await pagina.render({
    canvas: lienzo,
    viewport: pagina.getViewport({ scale: escala, offsetX: -Math.min(x1, x2), offsetY: -Math.min(y1, y2) }),
    annotationMode: pdfjs.AnnotationMode.DISABLE, // sin los subrayados ni notas que añadiera el lector
  }).promise;
  return lienzo.toDataURL('image/webp', 0.92);
}

/**
 * Lee un PDF completo.
 *
 * @param {File} archivo
 * @param {(pagina: number, total: number) => void} [alAvanzar]
 * @returns {Promise<object[][]>} las líneas y figuras de cada página
 */
export async function leerPdf(archivo, alAvanzar = () => {}) {
  const pdfjs = await cargarPdfjs();
  const tarea = pdfjs.getDocument({
    data: new Uint8Array(await archivo.arrayBuffer()),
    fontExtraProperties: true, // sin esto, pdf.js no dice el nombre de las fuentes
  });

  try {
    const pdf = await tarea.promise;
    const paginas = [];
    const imagenesPorPagina = [];

    for (let n = 1; n <= pdf.numPages; n++) {
      alAvanzar(n, pdf.numPages);
      const pagina = await pdf.getPage(n);

      // Las fuentes solo se envían al procesar las órdenes de dibujo.
      const ordenes = await pagina.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE });
      const { items } = await pagina.getTextContent();

      const estilos = new Map();
      for (const id of new Set(items.map((trozo) => trozo.fontName).filter(Boolean))) {
        const fuente = await esperarFuente(pagina, id);
        const nombre = fuente?.name ?? '';
        estilos.set(id, {
          negrita: Boolean(fuente?.bold || fuente?.black || NEGRITA.test(nombre)),
          codigo: Boolean(fuente?.isMonospace || MONOESPACIADA.test(nombre)),
        });
      }

      const { imagenes, rayas } = localizarDibujos(pdfjs, ordenes);
      paginas.push(agruparEnLineas(items, (id) => estilos.get(id), rayas));
      imagenesPorPagina.push(imagenes);
    }

    const figurasPorPagina = elegirFiguras(imagenesPorPagina);
    for (const [i, cajas] of figurasPorPagina.entries()) {
      for (const caja of cajas) {
        try {
          const figura = await recortar(pdfjs, await pdf.getPage(i + 1), caja);
          paginas[i].push({ figura, x: caja.x, xFin: caja.xFin, y: (caja.y + caja.yFin) / 2 });
        } catch (error) {
          // Una figura ilegible no debe impedir leer las preguntas.
          console.warn(`No se ha podido extraer una figura de la página ${i + 1}`, error);
        }
      }
    }
    return paginas;
  } finally {
    await tarea.destroy();
  }
}
