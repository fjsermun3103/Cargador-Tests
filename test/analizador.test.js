import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analizar, leerPlantilla, quitarEncabezados, estaCompleta, huella, limpiar, buscarSospechas } from '../js/analizador.js';

/** Convierte texto en una página; las líneas que empiezan por «!» van en negrita. */
const pagina = (texto) => texto.trim().split('\n').map((l) => l.trim()).filter(Boolean)
  .map((l) => ({ texto: l.replace(/^!/, ''), negrita: l.startsWith('!') }));

const opciones = (n = '') => `a) uno${n}\nb) dos${n}\nc) tres${n}\nd) cuatro${n}`;

test('lee enunciado, opciones y une las líneas partidas', () => {
  const [p] = analizar([pagina(`
    1. ¿En qué año se aprobó la consti-
    tución española vigente?
    a) En el año
    1978.
    b) 1931
    c) 1812
    d) 1982`)], 'Historia');
  assert.equal(p.enunciado, '¿En qué año se aprobó la constitución española vigente?');
  assert.deepEqual(p.opciones, ['En el año 1978.', '1931', '1812', '1982']);
  assert.equal(p.tema, 'Historia');
  assert.equal(p.correcta, null);
});

test('detecta la respuesta por negrita, símbolo, texto o plantilla final', () => {
  const r = analizar([pagina(`
    1. Negrita
    a) uno
    !b) dos
    c) tres
    d) cuatro
    2. Asterisco
    a) uno
    b) dos
    *c) tres
    d) cuatro
    3. Entre paréntesis
    a) uno
    b) dos
    c) tres
    d) cuatro (correcta)
    4. Línea de respuesta
    ${opciones()}
    Respuesta correcta: A
    Porque lo dice el manual.
    5. Plantilla
    ${opciones()}
    SOLUCIONES
    5. C`)]);
  assert.deepEqual(r.map((p) => p.correcta), [1, 2, 3, 0, 2]);
  assert.equal(r[2].opciones[3], 'cuatro');
  assert.equal(r[3].opciones[3], 'cuatro');
});

test('separa por temas y reparte una plantilla con numeración reiniciada', () => {
  const r = analizar([pagina(`
    TEMA 1. Células
    1. A1
    ${opciones()}
    2. A2
    ${opciones()}
    TEMA 2. Tejidos
    1. B1
    ${opciones()}
    Soluciones
    Tema 1. Células
    1. a  2. b
    Tema 2. Tejidos
    1. d`)]);
  assert.deepEqual(r.map((p) => p.tema), ['TEMA 1. Células', 'TEMA 1. Células', 'TEMA 2. Tejidos']);
  assert.deepEqual(r.map((p) => p.correcta), [0, 1, 3]);
});

test('plantilla en tabla: fila de números y fila de letras', () => {
  const r = analizar([pagina(`1. X\n${opciones()}\n2. Y\n${opciones()}\nPlantilla de respuestas\n1 2\nD B`)]);
  assert.deepEqual(r.map((p) => p.correcta), [3, 1]);
});

test('separa varias opciones en un mismo renglón', () => {
  const [p] = analizar([pagina('1. Capital de Francia\na) Roma b) París\nc) Lyon   d) Niza')]);
  assert.deepEqual(p.opciones, ['Roma', 'París', 'Lyon', 'Niza']);
});

test('una lista numerada dentro del enunciado no crea preguntas nuevas', () => {
  const r = analizar([pagina(`7. Ordena:\n1. Nacer\n2. Crecer\n${opciones()}\n8. Otra\n${opciones()}`)]);
  assert.equal(r.length, 2);
  assert.equal(r[0].enunciado, 'Ordena:\n1. Nacer\n2. Crecer');
});

test('no confunde unidades ni decimales con marcas', () => {
  const [p] = analizar([pagina('1. Magnitud\na) Potencial (V)\nb) Mide\n3.5 metros\nc) Masa\nd) Nada')]);
  assert.deepEqual(p.opciones, ['Potencial (V)', 'Mide 3.5 metros', 'Masa', 'Nada']);
  assert.equal(p.correcta, null);
});

test('quita encabezados repetidos y números de página', () => {
  const paginas = [1, 2, 3].map((n) => pagina(`Academia Norte\n${n}. P\n${opciones(n)}\nPágina ${n} de 3`));
  assert.equal(quitarEncabezados(paginas).flat().length, 15);
  assert.equal(analizar(paginas)[0].opciones[3], 'cuatro1');
});

test('leerPlantilla acepta los formatos habituales', () => {
  const esperado = [{ numero: 1, correcta: 1 }, { numero: 2, correcta: 2 }, { numero: 3, correcta: 0 }];
  for (const texto of ['1. B 2. C 3. A', '1b 2c 3a', '1-B, 2-C, 3-A', 'BCA', 'b c a', '1 2 3\nB C A', '1) b\n2) c\n3) a']) {
    assert.deepEqual(leerPlantilla(texto), esperado, texto);
  }
  assert.deepEqual(leerPlantilla('hola'), []);
});

test('estaCompleta y huella', () => {
  const p = { enunciado: 'Suma', opciones: ['-3', '3', '1', '2'], correcta: 0 };
  assert.ok(estaCompleta(p));
  assert.ok(!estaCompleta({ ...p, correcta: null }));
  assert.ok(!estaCompleta({ ...p, opciones: ['1', '2', '3'] }));
  assert.equal(huella(p), huella({ enunciado: ' SUMA ', opciones: ['3', '-3', '2', '1'] }));
  assert.notEqual(huella(p), huella({ ...p, opciones: ['4', '3', '1', '2'] }));
});

test('una quinta opción se conserva aparte y limpiar() recoloca la correcta', () => {
  const [p] = analizar([pagina(`1. X\n${opciones()}\ne) cinco\nRespuesta: d`)]);
  assert.equal(p.opciones.length, 5);
  assert.ok(!estaCompleta(p));
  p.opciones[1] = ' ';
  const limpia = limpiar(p);
  assert.deepEqual(limpia.opciones, ['uno', 'tres', 'cuatro', 'cinco']);
  assert.equal(limpia.correcta, 2);
});

test('un renglón que se repite dentro de las preguntas no es un encabezado', () => {
  const paginas = [1, 2, 3].map((n) => pagina(`${n}. Señala la opción\nque sea correcta:\n${opciones(n)}`)
    .concat(pagina(`${n + 3}. Señala la opción\nque sea correcta:\n${opciones(n)}`)));
  assert.ok(analizar(paginas).every((p) => p.enunciado === 'Señala la opción que sea correcta:'));
});

test('quita la fecha y la dirección que añade el navegador al imprimir', () => {
  const [p] = analizar([pagina(`1. X\n${opciones()}\n22/12/26, 15:44\nfile:///C:/examen.html 1/1`)]);
  assert.equal(p.opciones[3], 'cuatro');
});

/* ---------- Casos encontrados en exámenes reales ---------- */

/** Como `pagina`, pero sin tocar los espacios y con altura, para probar columnas y figuras. */
const hoja = (...lineas) => lineas.map((l, i) => ({
  texto: '', negrita: false, codigo: false, x: 64, xFin: 500, y: 700 - i * 14, anchoLetra: 5.5, ...(typeof l === 'string' ? { texto: l } : l),
}));

test('las instrucciones numeradas de la portada no se pegan a la primera pregunta', () => {
  const r = analizar([hoja('1. No abra el cuestionario.', '2. Tiene cien preguntas.', '3. Use bolígrafo.'),
    hoja('ÚNICA', '1. Primera', 'a) w', 'b) x', 'c) y', 'd) z')]);
  assert.deepEqual(r.map((p) => p.enunciado), ['Primera']);
});

test('dos opciones por renglón: el hueco manda sobre las letras entre paréntesis', () => {
  const [p] = analizar([hoja('1. X', 'a) (a XOR b) AND c = 1.\tb) (b NAND c) OR a = 0.', 'c) A, C, B y D.\td) C, B, D y A.')]);
  assert.deepEqual(p.opciones, ['(a XOR b) AND c = 1.', '(b NAND c) OR a = 0.', 'A, C, B y D.', 'C, B, D y A.']);
});

test('los signos iniciales de una opción se conservan', () => {
  const [p] = analizar([hoja('1. X', 'a) -1.\tb) .png', 'c) :NEW\td) --y')]);
  assert.deepEqual(p.opciones, ['-1.', '.png', ':NEW', '--y']);
});

test('una columna de SQL al principio de un renglón no es una opción', () => {
  const [p] = analizar([hoja('1. X', 'a) SELECT B.NOMBRE FROM A, B WHERE', 'B.ID = A.ID', 'b) dos', 'c) tres', 'd) cuatro')]);
  assert.equal(p.opciones[0], 'SELECT B.NOMBRE FROM A, B WHERE B.ID = A.ID');
});

test('el código conserva renglones y sangría', () => {
  const cod = (texto, x) => ({ texto, x, codigo: true });
  const [p] = analizar([hoja('1. ¿Qué imprime?', cod('for (;;) {', 64), cod('i--;', 86), cod('}', 64), 'Elija una:', 'a) 1', 'b) 2', 'c) 3', 'd) 4')]);
  assert.equal(p.enunciado, '¿Qué imprime?\n```\nfor (;;) {\n    i--;\n}\n```\nElija una:');
});

test('un título en negrita entre preguntas no se pega a la última opción', () => {
  const r = analizar([hoja({ texto: '100. Q', negrita: true }, 'a) 1', 'b) 2', 'c) 3', 'd) 4', { texto: 'Preguntas de reserva', negrita: true },
    { texto: '1. R', negrita: true }, 'a) 1', 'b) 2', 'c) 3', 'd) 4')]);
  assert.equal(r[0].opciones[3], '4');
  assert.deepEqual(r.map((p) => p.numero), [100, 1]);
});

test('las soluciones mandan sobre las marcas, y una anulada no desplaza a la reserva', () => {
  const o = ['a) SELECT *', 'b) x', 'c) y', 'd) z'];
  const r = analizar([hoja('1. P', ...o, '2. Q', ...o, '3. S', ...o, '1. Reserva', ...o, 'SOLUCIONES', '1. ANULADA', '2. B', '3. C', 'RESERVA', '1. D')]);
  assert.deepEqual(r.map((p) => p.correcta), [null, 1, 2, 3]);
  assert.equal(r[1].opciones[0], 'SELECT *');
});

test('las figuras van con su pregunta y se heredan si dice «anterior»', () => {
  const o = ['a) 1', 'b) 2', 'c) 3', 'd) 4'];
  const fig = (y) => ({ figura: `data:${y}`, x: 100, xFin: 300, y });
  const r = analizar([
    [...hoja({ texto: '1. Según el diagrama E/R anterior:', y: 600 }, '2. x').slice(0, 1), ...hoja(...o).map((l, i) => ({ ...l, y: 580 - i * 14 })),
      ...hoja('2. Sobre el diagrama anterior:', ...o).map((l, i) => ({ ...l, y: 500 - i * 14 })),
      ...hoja('3. Otra cosa', ...o).map((l, i) => ({ ...l, y: 400 - i * (i ? 14 : 0) - (i ? 100 : 0) })), fig(680), fig(340)],
  ]);
  assert.deepEqual(r.map((p) => p.figuras), [['data:680'], ['data:680'], ['data:340']]);
});

test('un guion a final de renglón se conserva si el documento no parte palabras', () => {
  const relleno = Array.from({ length: 12 }, (_, i) => [`${i + 2}. P`, 'a) 1', 'b) 2', 'c) 3', 'd) 4']).flat();
  const [p] = analizar([hoja('1. Arquitectura cliente-', 'servidor', 'a) 1', 'b) 2', 'c) 3', 'd) 4', ...relleno)]);
  assert.equal(p.enunciado, 'Arquitectura cliente-servidor');
});

test('buscarSospechas avisa de huecos, repetidas y figuras perdidas', () => {
  const base = { enunciado: 'X', opciones: ['a', 'b', 'c', 'd'], correcta: 0, figuras: [] };
  const motivos = buscarSospechas([{ ...base, numero: 1 }, { ...base, numero: 4 }, { ...base, numero: 5, opciones: ['a', 'a', 'c', 'd'] },
    { ...base, numero: 6, enunciado: 'Según el modelo E/R anterior' }, { ...base, numero: 1 }]).map((s) => s.motivo);
  assert.equal(motivos.length, 3);
  assert.match(motivos[0], /de la 2 a la 3/);
});

test('una figura entre las instrucciones y la pregunta 1 es de la pregunta 1', () => {
  const o = ['a) 1', 'b) 2', 'c) 3', 'd) 4'];
  const r = analizar([[...hoja('1. No abra.', '2. Lea.'), { figura: 'data:logo', x: 100, xFin: 300, y: 300 }],
    [...hoja('ÚNICA'), ...hoja('1. Según el modelo E/R anterior:', ...o, '2. Sobre el modelo E/R anterior:', ...o).map((l, i) => ({ ...l, y: 500 - i * 14 })),
      { figura: 'data:er', x: 100, xFin: 300, y: 600 }]]);
  assert.deepEqual(r.map((p) => p.figuras), [['data:er'], ['data:er']]);
});
