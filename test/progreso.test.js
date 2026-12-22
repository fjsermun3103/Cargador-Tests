import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoDe, trasResponder, claveDia, sumarRespuesta, racha, semana, unirDias } from '../js/progreso.js';

const responder = (...aciertos) => ({ progreso: aciertos.reduce(trasResponder, undefined) });
const hoy = new Date(2026, 11, 22, 9);
const dia = (n) => claveDia(new Date(2026, 11, 22 - n));
const con = (...n) => Object.fromEntries(n.map((d) => [dia(d), { hechas: 5, aciertos: 3 }]));

test('el estado sale de las últimas respuestas', () => {
  assert.equal(estadoDe({}), 'nueva');
  assert.equal(estadoDe(responder(true)), 'en-marcha');
  assert.equal(estadoDe(responder(true, true)), 'dominada');
  assert.equal(estadoDe(responder(true, true, false)), 'fallada');
  assert.equal(estadoDe(responder(false, true)), 'en-marcha');
});

test('cuenta vistas y aciertos', () => {
  assert.deepEqual(responder(true, false, true).progreso, { vistas: 3, aciertos: 2, seguidas: 1 });
});

test('la racha aguanta si hoy aún no se ha practicado, y se corta con un día en blanco', () => {
  assert.equal(racha({}, hoy), 0);
  assert.equal(racha(con(0, 1, 2), hoy), 3);
  assert.equal(racha(con(1, 2), hoy), 2);
  assert.equal(racha(con(2, 3), hoy), 0);
  assert.equal(racha(con(0, 2, 3), hoy), 1);
});

test('la racha cruza de mes y de año', () => {
  const enero = new Date(2027, 0, 1, 12);
  assert.equal(racha({ '2027-01-01': { hechas: 1 }, '2026-12-31': { hechas: 1 }, '2026-12-30': { hechas: 1 } }, enero), 3);
});

test('las respuestas de última hora cuentan en su día local', () => {
  const casiMedianoche = new Date(2026, 11, 22, 23, 59);
  assert.deepEqual(sumarRespuesta({}, true, casiMedianoche), { '2026-12-22': { hechas: 1, aciertos: 1 } });
});

test('la semana termina en hoy', () => {
  const dias = semana(con(0, 6, 7), hoy);
  assert.deepEqual(dias.map((d) => d.hechas), [5, 0, 0, 0, 0, 0, 5]);
});

test('recuperar dos veces la misma copia no duplica la actividad', () => {
  const dias = con(0, 1);
  assert.deepEqual(unirDias(dias, dias), dias);
  assert.equal(unirDias({ [dia(0)]: { hechas: 9 } }, dias)[dia(0)].hechas, 9);
});
