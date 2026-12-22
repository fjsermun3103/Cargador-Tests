/**
 * Analizador: convierte líneas de texto en preguntas tipo test.
 *
 * Solo contiene funciones puras (sin PDF, sin pantalla, sin base de datos),
 * para poder probarlas con `npm test`.
 *
 * Una pregunta tiene esta forma:
 *   { tema: string, enunciado: string, opciones: string[], correcta: number|null, figuras: string[] }
 * donde `correcta` es la posición (0-3) de la opción válida, o null si se desconoce,
 * y `figuras` son imágenes en formato data:. En el enunciado, el código va entre
 * líneas con ```, como en Markdown.
 */

export const NUM_OPCIONES = 4;

// Se reconoce una quinta opción para poder avisar de que sobra, no para usarla.
const LETRAS = 'abcde';

// Tras la letra o el número puede haber más signos («a.-»), pero hay que respetar
// los que ya son contenido: en «a) -1» y «b) .png» el signo forma parte de la respuesta.
//
// «12.», «12)», «12.-», «Pregunta 12:», «12 ¿Qué…?» (pero no «3.5 metros»)
const INICIO_PREGUNTA = /^(?:pregunta\s+)?(\d{1,4})\s*(?:[.):º°](?!\d)|[-–](?=\s)|(?=\s*¿))(?:(?<=\.)[-–]|[.\-–:)]+(?=\s))?\s*(.*)$/i;

// «a)», «A.», «(a)», «a.-», con una posible marca de acierto delante: «*b)», «✓ b)».
// Tras un punto tiene que haber un espacio: «B.NOMBRE» es una columna de SQL.
const INICIO_OPCION = /^([*✓✔☑]\s*)?\(?([a-e])\s*(?:\)|[.:](?=[\s\-–]|$)|[-–](?=\s))(?:(?<=\.)[-–]|[.\-–:)]+(?=\s))?\s*(.*)$/i;

// «Tema 3», «TEMA 3: La Constitución», «Unidad 2. Verbos», «Bloque IV»
const TITULO_TEMA = /^(?:tema|unidad|bloque|módulo|modulo)\s+(?:\d+|[ivx]+)\b(?!\s*,)/i;

// «Respuesta correcta: b», «Solución: C», «R: a»
const RESPUESTA = /^(?:respuesta(?:\s+correcta)?|soluci[oó]n|correcta|resp|rta|r)\s*[.:\-–]+\s*(?:la\s+)?\(?([a-d])\)?(?=$|[\s.,;:)\-–])/i;

// Título que anuncia la plantilla de respuestas del final
const TITULO_PLANTILLA = /^(?:plantilla(?:\s+de)?(?:\s+(?:respuestas|correcci[oó]n))?|hoja\s+de\s+respuestas|solucionario|soluciones|respuestas(?:\s+correctas)?|clave(?:\s+de\s+respuestas)?)\s*(?::|$|(?=\s(?:del|tema|test)\b))/i;

// «1. B», «2-c», «3) a», «4D»
const PAR = /(\d{1,4})\s*[.\-–:)ºª°]*\s*\(?([a-d])(?![a-záéíóúñ])\)?/gi;

// «45. ANULADA»
const ANULADA = /^(\d{1,4})\s*[.\-–:)]*\s*\(?(?:anulada|nula|impugnada|[-–—*]+)\)?\s*$/i;

const MARCA_FINAL = /\s*(?:\((?:correcta|correcto|verdadera)\)|[✓✔☑])\s*$/i;
const ASTERISCO_FINAL = /\s*\*\s*$/;

const FIGURA = '(?:diagramas?|modelos?|esquemas?|figuras?|im[aá]gen(?:es)?|gr[aá]fic[oa]s?|dibujos?|grafos?|[aá]rbol(?:es)?|tablas?)';
// «Según el modelo E/R anterior», «dado el anterior diagrama»
const FIGURA_ANTERIOR = new RegExp(`\\b${FIGURA}\\b[^.?:;]{0,40}\\banterior(?:es)?\\b|\\banterior(?:es)?\\s+${FIGURA}\\b`, 'i');
// «El diagrama que se muestra a continuación», «la siguiente figura»
const FIGURA_SIGUIENTE = new RegExp(`\\b${FIGURA}\\b[^.?:;]{0,40}\\b(?:a continuaci[oó]n|se muestran?|adjunt[oa]s?)\\b|\\bsiguientes?\\s+(?:diagrama|esquema|figura|imagen|gr[aá]fic[oa]|dibujo|grafo|[aá]rbol)\\b`, 'i');

const letraAPosicion = (letra) => LETRAS.indexOf(letra.toLowerCase());

const PALABRA_CORTADA = /\p{Letter}{2}-$/u;

/**
 * Une dos fragmentos de una frase cortada por el salto de línea.
 *
 * @param {boolean} quitarGuion si el documento parte palabras con guion:
 *   «consti-» + «tución» → «constitución». Si no, el guion es del texto:
 *   «cliente-» + «servidor» → «cliente-servidor».
 */
function unir(antes, despues, quitarGuion) {
  if (!antes) return despues;
  if (/[\p{Letter}\p{Number}]-$/u.test(antes) && /^[\p{Letter}\p{Number}]/u.test(despues)) {
    return (quitarGuion && PALABRA_CORTADA.test(antes) ? antes.slice(0, -1) : antes) + despues;
  }
  return `${antes} ${despues}`;
}

/**
 * Lee una plantilla de respuestas escrita de cualquiera de estas formas:
 *   «1. B  2. C  3. A»  ·  «1b 2c 3a»  ·  «BCA» (en orden)  ·  una fila de números y otra de letras
 *
 * @param {string} texto
 * @returns {{numero: number, correcta: number}[]}
 */
export function leerPlantilla(texto) {
  const pares = [...texto.matchAll(PAR)].map(([, numero, letra]) => ({
    numero: Number(numero),
    correcta: letraAPosicion(letra),
  }));
  if (pares.length > 1 || (pares.length === 1 && esLineaDePlantilla(texto))) return pares;

  // Sin parejas número-letra: letras sueltas, con o sin sus números en otra fila.
  const letras = texto.replace(/[\d\s.,;:\-–)(]/g, '');
  if (!letras || !/^[a-d]+$/i.test(letras)) return [];
  const numeros = texto.match(/\d+/g)?.map(Number) ?? [];
  return [...letras].map((letra, i) => ({
    numero: numeros.length === letras.length ? numeros[i] : i + 1,
    correcta: letraAPosicion(letra),
  }));
}

/** ¿La línea contiene solo parejas número-letra («1. B  2. C»)? */
function esLineaDePlantilla(texto) {
  return /\d/.test(texto) && texto.replace(PAR, '').replace(/[\s.,;|\-–:]/g, '') === '';
}

/**
 * Asigna una plantilla a las preguntas.
 *
 * Cada respuesta va a la primera pregunta con ese número que siga sin resolver.
 * Por eso funciona también si la numeración vuelve a empezar en cada tema:
 * el segundo «1» de la plantilla cae en la segunda pregunta número 1.
 *
 * Una anulada ocupa su sitio (`correcta: null`) para no desplazar a las demás.
 *
 * @returns {number} cuántas preguntas se han resuelto
 */
export function aplicarPlantilla(preguntas, plantilla) {
  const usadas = new Set();
  let resueltas = 0;
  for (const { numero, correcta } of plantilla) {
    const pregunta = preguntas.find((p) => p.numero === numero && p.correcta === null && !usadas.has(p));
    if (!pregunta) continue;
    usadas.add(pregunta);
    pregunta.correcta = correcta;
    if (correcta !== null) resueltas++;
    else pregunta.anulada = true;
  }
  return resueltas;
}

// «7», «- 7 -», «Página 7 de 20», «7/20»
const NUMERO_PAGINA = /^(?:p[áa]g(?:ina|\.)?\s*)?[-–]?\s*\d{1,4}\s*[-–]?(?:\s*(?:de|\/)\s*\d{1,4})?$/i;

// Fecha y dirección que añaden los navegadores al imprimir una web
const PIE_NAVEGADOR = /^\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}|^(?:https?|file):\/\/\S+(?:\s+\d+\/\d+)?$/i;

/**
 * Quita números de página y los encabezados o pies que se repiten en cada hoja.
 *
 * Para no borrar texto de una pregunta, un encabezado tiene que estar en el
 * borde de la hoja, a la misma altura en casi todas y una sola vez en cada una.
 */
export function quitarEncabezados(paginas) {
  const enElBorde = (lineas, i) => i < 3 || i >= lineas.length - 3;
  const generalizar = (texto) => texto.replace(/\d+/g, '#').toLowerCase();
  const lugar = ({ texto, y }) => `${y}|${generalizar(texto)}`;
  const esContenido = (texto) =>
    INICIO_OPCION.test(texto) || INICIO_PREGUNTA.test(texto) || TITULO_TEMA.test(texto)
    || RESPUESTA.test(texto) || esLineaDePlantilla(texto);

  const contar = (claves) => {
    const veces = new Map();
    for (const clave of claves) veces.set(clave, (veces.get(clave) ?? 0) + 1);
    return veces;
  };
  const todas = paginas.flat().filter((linea) => !linea.figura);
  const porLugar = contar(todas.map(lugar));
  const porTexto = contar(todas.map((linea) => generalizar(linea.texto)));
  const minimo = Math.max(2, Math.ceil(paginas.length * 0.5));

  const esEncabezado = (linea) => porLugar.get(lugar(linea)) >= minimo
    && porTexto.get(generalizar(linea.texto)) <= paginas.length;

  return paginas.map((lineas) => lineas.filter((linea, i) => {
    if (linea.figura) return true;
    if (!enElBorde(lineas, i)) return true;
    if (NUMERO_PAGINA.test(linea.texto) || PIE_NAVEGADOR.test(linea.texto)) return false;
    return esContenido(linea.texto) || !esEncabezado(linea);
  }));
}

/**
 * Separa opciones escritas en el mismo renglón: «a) Uno    b) Dos».
 *
 * Primero busca la letra siguiente después de un hueco grande (\t). Si no hay,
 * se conforma con un espacio, pero solo fuera de paréntesis: en
 * «a) (a XOR b) AND c» ese «b)» no empieza ninguna opción.
 */
function separarOpciones(linea) {
  if (linea.figura) return [linea];
  const conTexto = (texto) => ({ ...linea, texto: texto.replaceAll('\t', ' ').trim() });
  const marca = linea.texto.match(/^[*✓✔☑]?\s*(\(?)([a-e])\s*([).:])/i);
  if (!marca) return [conTexto(linea.texto)];

  const [, abre, primera, cierra] = marca;
  const letras = primera === primera.toUpperCase() ? LETRAS.toUpperCase() : LETRAS;
  const partes = [];
  let resto = linea.texto;

  for (let n = letraAPosicion(primera) + 1; n < NUM_OPCIONES; n++) {
    const siguiente = new RegExp(`[\\s\\t](?=[*✓✔☑]?\\s*${abre ? '\\(' : ''}${letras[n]}\\${cierra}${cierra === '.' ? '\\s' : ''})`, 'g');
    const cortes = [...resto.matchAll(siguiente)].map((m) => m.index).filter((corte) => corte > 0);
    const fueraDeParentesis = (corte) => {
      const antes = resto.slice(0, corte).replace(/^[*✓✔☑]?\s*\(?[a-e]\s*[).:]/i, '');
      return antes.split('(').length === antes.split(')').length;
    };
    const corte = cortes.find((c) => resto[c] === '\t') ?? cortes.find(fueraDeParentesis);
    if (corte === undefined) break;
    partes.push(resto.slice(0, corte));
    resto = resto.slice(corte).trim();
  }
  return [...partes, resto].map(conTexto);
}

/**
 * Coloca cada figura entre las líneas que tiene encima y debajo.
 *
 * Una página puede tener varias columnas: cada vez que la altura vuelve a subir
 * empieza una. La figura va a la columna que ocupa su mismo ancho.
 */
function colocarFiguras(lineas) {
  const figuras = lineas.filter((l) => l.figura).sort((a, b) => b.y - a.y);
  if (!figuras.length) return lineas;

  const columnas = [[]];
  for (const linea of lineas.filter((l) => !l.figura)) {
    const anterior = columnas.at(-1).at(-1);
    if (anterior && linea.y > anterior.y + 20) columnas.push([]);
    columnas.at(-1).push(linea);
  }
  for (const figura of figuras) {
    const centro = (figura.x + figura.xFin) / 2;
    const columna = columnas.find((c) => c.length
      && Math.min(...c.map((l) => l.x)) <= centro && Math.max(...c.map((l) => l.xFin)) >= centro) ?? columnas[0];
    const debajo = columna.findIndex((l) => l.y < figura.y);
    columna.splice(debajo === -1 ? columna.length : debajo, 0, figura);
  }
  return columnas.flat();
}

/** Añade una línea a un texto, respetando los renglones y la sangría si es código. */
function continuar(pregunta, antes, linea, quitarGuion) {
  const CIERRE = '\n```';
  if (linea.codigo) {
    const abierto = antes.endsWith(CIERRE);
    if (!abierto) pregunta.margenCodigo = linea.x;
    const sangria = Math.max(0, Math.round((linea.x - pregunta.margenCodigo) / linea.anchoLetra)) || 0;
    const renglon = ' '.repeat(sangria) + linea.texto;
    return abierto
      ? `${antes.slice(0, -CIERRE.length)}\n${renglon}${CIERRE}`
      : `${antes}\n\`\`\`\n${renglon}${CIERRE}`.trimStart();
  }
  return antes.endsWith(CIERRE) ? `${antes}\n${linea.texto}` : unir(antes, linea.texto, quitarGuion);
}

/**
 * Convierte las páginas leídas de un PDF en preguntas.
 *
 * Recorre las líneas recordando «dónde está» (en un enunciado, en una opción o
 * en la plantilla final). Una línea que no empieza nada nuevo es la
 * continuación de lo anterior.
 *
 * @param {object[][]} paginas líneas y figuras de cada página (ver lector-pdf.js)
 * @param {string} temaInicial tema para las preguntas anteriores al primer título «Tema N»
 * @returns {{numero: number, tema: string, enunciado: string, opciones: string[], correcta: number|null, figuras: string[]}[]}
 */
export function analizar(paginas, temaInicial = '') {
  const lineas = quitarEncabezados(paginas.map((pagina) => pagina.flatMap(separarOpciones)))
    .flatMap((pagina, n) => colocarFiguras(pagina).map((linea) => ({ ...linea, pagina: n })));
  // Quien parte palabras a final de renglón lo hace a menudo; un guion suelto es del texto.
  const partePalabras = lineas.filter((l) => PALABRA_CORTADA.test(l.texto ?? '')).length > lineas.length * 0.03;
  const preguntas = [];
  const plantilla = [];
  let tema = temaInicial;
  let actual = null;
  let enPlantilla = false;
  let filaNumeros = '';
  let figurasSueltas = []; // las que aparecen antes de su pregunta

  const completa = () => !actual || actual.opciones.length >= NUM_OPCIONES;

  // ¿Este número abre una pregunta nueva, o es una lista dentro del texto
  // («1. … 2. …») o un año al principio de un renglón («1978. …»)?
  const abrePregunta = (numero, negrita) => {
    if (!actual) return true;
    const esLaSiguiente = numero === actual.numero + 1;
    // Sin opciones todavía es una lista… salvo que la numeración vuelva a 1:
    // entonces lo anterior eran las instrucciones de la portada.
    if (actual.opciones.length === 0) return numero === 1 && actual.ultimoDeLista > 1;
    if (!completa()) return actual.opciones.length > 1 && esLaSiguiente;
    if (actual.enNegrita && !negrita) return esLaSiguiente;
    return numero === 1 || (numero > actual.numero && numero <= actual.numero + 5);
  };

  for (const linea of lineas) {
    if (linea.figura) {
      // En la portada solo hay logotipos: una figura cuenta si hay preguntas en su página o antes.
      if (completa()) figurasSueltas.push({ ...linea, antesDeTodo: preguntas.length === 0 });
      else actual.figuras.push(linea);
      continue;
    }
    const { texto, negrita } = linea;

    if (TITULO_TEMA.test(texto) && texto.length < 120) {
      // Un título repetido como encabezado de página no interrumpe la pregunta.
      if (texto !== tema && completa()) {
        tema = texto.replace(/[.:]$/, '');
        actual = null;
      }
      if (texto.replace(/[.:]$/, '') === tema) continue;
    }

    if (completa()) {
      const titulo = texto.match(TITULO_PLANTILLA);
      const resto = titulo ? texto.slice(titulo[0].length) : texto;
      if (titulo && (!resto.trim() || esLineaDePlantilla(resto) || texto.length < 60)) {
        enPlantilla = true;
        actual = null;
        if (esLineaDePlantilla(resto)) plantilla.push(...leerPlantilla(resto));
        continue;
      }
      if (preguntas.length && esLineaDePlantilla(texto)) {
        plantilla.push(...leerPlantilla(texto));
        actual = null;
        continue;
      }
    }

    if (enPlantilla) {
      const anulada = texto.match(ANULADA);
      if (anulada) {
        plantilla.push({ numero: Number(anulada[1]), correcta: null });
        continue;
      }
      // Tabla con una fila de números y, debajo, otra de letras.
      if (/^\d+(?:\s+\d+)+$/.test(texto)) {
        filaNumeros = texto;
        continue;
      }
      if (filaNumeros && /^[a-d](?:\s+[a-d])+$/i.test(texto)) {
        plantilla.push(...leerPlantilla(`${filaNumeros} \n ${texto}`));
        filaNumeros = '';
        continue;
      }
      // «12. b) Porque el artículo…»: respuesta con su justificación.
      const justificada = texto.match(/^(\d{1,4})\s*[.\-–:)]*\s*\(?([a-d])[).:]/i);
      if (justificada) {
        plantilla.push({ numero: Number(justificada[1]), correcta: letraAPosicion(justificada[2]) });
        continue;
      }
    }

    const respuesta = actual && texto.match(RESPUESTA);
    if (respuesta && actual.opciones.length >= 2) {
      actual.marcada = letraAPosicion(respuesta[1]);
      actual.cerrada = true; // lo que siga es la justificación
      continue;
    }

    const opcion = actual && !actual.cerrada && texto.match(INICIO_OPCION);
    if (opcion && letraAPosicion(opcion[2]) === actual.opciones.length) {
      actual.opciones.push(opcion[3]);
      actual.negritas.push(negrita);
      actual.opcionEsCodigo = linea.codigo;
      if (opcion[1]) actual.marcada = actual.opciones.length - 1;
      continue;
    }

    const inicio = !linea.codigo && texto.match(INICIO_PREGUNTA);
    const numero = inicio ? Number(inicio[1]) : null;
    if (inicio && abrePregunta(numero, negrita)) {
      enPlantilla = false;
      // Si lo anterior eran instrucciones, la figura de encima es de esta pregunta.
      if (actual?.opciones.length === 0) figurasSueltas = actual.figuras.map((f) => ({ ...f, antesDeTodo: true }));
      actual = {
        numero,
        tema,
        enunciado: inicio[2],
        opciones: [],
        correcta: null,
        figuras: figurasSueltas.filter((f) => !f.antesDeTodo || f.pagina === linea.pagina),
        marcada: null,
        negritas: [],
        enNegrita: negrita,
        cerrada: false,
        ultimoDeLista: 0,
      };
      figurasSueltas = [];
      preguntas.push(actual);
      continue;
    }

    if (!actual || actual.cerrada) continue; // portada, instrucciones o justificación
    const ultima = actual.opciones.length - 1;
    if (ultima < 0) {
      const esDeLista = numero !== null && numero === (actual.ultimoDeLista || (numero === 1 ? 0 : actual.numero)) + 1;
      if (esDeLista) actual.ultimoDeLista = numero;
      actual.enunciado = esDeLista ? `${actual.enunciado}\n${texto}` : continuar(actual, actual.enunciado, linea, partePalabras);
    } else if (completa() && negrita && !actual.negritas[ultima]) {
      actual.cerrada = true; // un título entre preguntas: «Preguntas de reserva»
    } else if (linea.codigo && actual.opcionEsCodigo) {
      actual.opciones[ultima] += `\n${texto}`;
    } else {
      actual.opciones[ultima] = unir(actual.opciones[ultima], texto, partePalabras);
    }
  }

  const validas = preguntas.filter((p) => p.opciones.length > 0); // sin opciones no es un test

  // La hoja de soluciones manda sobre cualquier marca que haya en el texto.
  aplicarPlantilla(validas, plantilla);
  resolverPorMarcas(validas);
  for (const pregunta of validas) pregunta.figuras = pregunta.figuras.map((f) => f.figura);
  heredarFiguras(validas);

  return validas.map(({ numero, tema: suTema, enunciado, opciones, correcta, figuras }) => (
    { numero, tema: suTema, enunciado, opciones, correcta, figuras }));
}

/**
 * Busca la respuesta en marcas del propio texto: «Respuesta: b», «(correcta)»,
 * «✓», un asterisco o la única opción en negrita.
 */
function resolverPorMarcas(preguntas) {
  // «SELECT *» termina en asterisco sin ser una marca: solo se acepta si es
  // costumbre del documento, es decir, si lo lleva una opción en muchas preguntas.
  const conAsterisco = preguntas.filter((p) => p.opciones.filter((o) => ASTERISCO_FINAL.test(o)).length === 1);
  const asteriscoMarca = conAsterisco.length >= preguntas.length / 2;

  for (const pregunta of preguntas.filter((p) => p.correcta === null && !p.anulada)) {
    const marcadas = [];
    pregunta.opciones = pregunta.opciones.map((opcion, i) => {
      const marca = [MARCA_FINAL, ...(asteriscoMarca ? [ASTERISCO_FINAL] : [])].find((m) => m.test(opcion));
      if (!marca) return opcion;
      marcadas.push(i);
      return opcion.replace(marca, '');
    });
    const negritas = pregunta.negritas.flatMap((esNegrita, i) => (esNegrita ? [i] : []));

    if (pregunta.marcada !== null) pregunta.correcta = pregunta.marcada;
    else if (marcadas.length === 1) [pregunta.correcta] = marcadas;
    else if (negritas.length === 1) [pregunta.correcta] = negritas;
  }
}

/**
 * «Según el diagrama anterior…» puede referirse a la figura de la pregunta de
 * antes. Como en el test salen desordenadas, cada una necesita su copia.
 */
function heredarFiguras(preguntas) {
  preguntas.forEach((pregunta, i) => {
    const previa = preguntas[i - 1];
    if (!pregunta.figuras.length && previa?.figuras.length && FIGURA_ANTERIOR.test(pregunta.enunciado)) {
      pregunta.figuras = [...previa.figuras];
    }
  });
}

/**
 * Busca indicios de que algo se haya leído mal, para revisarlo a mano.
 *
 * @returns {{pregunta: object, motivo: string}[]}
 */
export function buscarSospechas(preguntas) {
  const sospechas = [];
  preguntas.forEach((pregunta, i) => {
    const { numero, enunciado, opciones, correcta, figuras } = pregunta;
    const avisar = (motivo) => sospechas.push({ pregunta, motivo });

    const previo = preguntas[i - 1]?.numero ?? 0;
    if (numero > previo + 1) {
      avisar(numero === previo + 2 ? `Falta la pregunta ${previo + 1}.` : `Faltan las preguntas de la ${previo + 1} a la ${numero - 1}.`);
    }
    if (correcta !== null && opciones.some((o, k) => k !== correcta && o.trim() === opciones[correcta]?.trim())) {
      avisar('La respuesta correcta está repetida en otra opción.');
    }
    if (!figuras.length && !enunciado.includes('```') && (FIGURA_ANTERIOR.test(enunciado) || FIGURA_SIGUIENTE.test(enunciado))) {
      avisar('Parece referirse a una figura que no se ha encontrado.');
    }
  });
  return sospechas;
}

/**
 * Quita espacios sobrantes y opciones vacías. Como al quitar opciones cambian
 * las posiciones, recalcula cuál es la correcta.
 */
export function limpiar(pregunta) {
  const llenas = pregunta.opciones
    .map((texto, i) => ({ texto: texto.trim(), correcta: i === pregunta.correcta }))
    .filter(({ texto }) => texto);
  const correcta = llenas.findIndex((opcion) => opcion.correcta);
  return {
    ...pregunta,
    tema: pregunta.tema.trim(),
    enunciado: pregunta.enunciado.trim(),
    opciones: llenas.map(({ texto }) => texto),
    correcta: correcta === -1 ? null : correcta,
  };
}

/** Una pregunta solo puede salir en un test si tiene enunciado, 4 opciones y respuesta. */
export function estaCompleta(pregunta) {
  return Boolean(pregunta.enunciado.trim())
    && pregunta.opciones.length === NUM_OPCIONES
    && pregunta.opciones.every((opcion) => opcion.trim())
    && pregunta.correcta !== null
    && pregunta.correcta < NUM_OPCIONES;
}

/**
 * Huella de una pregunta, para reconocerla si se importa dos veces.
 * Ignora mayúsculas, espacios y el orden de las opciones, pero no los signos:
 * «-3» y «+3» son respuestas distintas.
 */
export function huella(pregunta) {
  const normalizar = (texto) => texto.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  return [normalizar(pregunta.enunciado), ...pregunta.opciones.map(normalizar).sort()].join('|');
}
