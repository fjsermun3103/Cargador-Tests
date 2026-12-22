import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparEnLineas } from '../js/lector-pdf.js';

const trozo = (str, x, width, extra = {}) => ({ str, width, height: 11, fontName: 'f', hasEOL: false, transform: [11, 0, 0, 11, x, extra.y ?? 500], ...extra });
const leer = (trozos, rayas) => agruparEnLineas(trozos, () => ({ negrita: false, codigo: false }), rayas).map((l) => l.texto);

test('exponentes y subíndices', () => {
  assert.deepEqual(leer([trozo('O(n', 64, 27), trozo('3', 91, 3.5, { height: 7, y: 504 }), trozo(')', 95, 3)]), ['O(n³)']);
  assert.deepEqual(leer([trozo('log', 64, 14), trozo('2', 78, 3.5, { height: 7, y: 499 }), trozo('(N)', 82, 15)]), ['log₂(N)']);
});

test('un hueco grande se conserva como tabulador y uno normal como espacio', () => {
  assert.deepEqual(leer([trozo('a) Uno', 64, 30), trozo(' ', 94, 17), trozo('b) Dos', 305, 30)]), ['a) Uno\tb) Dos']);
  assert.deepEqual(leer([trozo('hola', 64, 20), trozo('mundo', 87, 30)]), ['hola mundo']);
});

test('subrayado parcial: marca solo las palabras con raya debajo', () => {
  const raya = { x: 95.3, xFin: 110.9, y: 499 };
  assert.deepEqual(leer([trozo('a) R(a, b, c).', 64.4, 52.7)], [raya]), ['a) R(a, b\u0332, c\u0332).']);
  assert.deepEqual(leer([trozo('SOLUCIONES', 64, 60)], [{ x: 64, xFin: 124, y: 499 }]), ['SOLUCIONES']);
});
