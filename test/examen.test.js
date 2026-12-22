import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barajar, barajarOpciones, crearExamen, contar, calcularNota } from '../js/examen.js';

const pregunta = (opciones, correcta = 0) => ({ enunciado: 'P', opciones, correcta });

test('barajar reparte por igual cada elemento en cada posición', () => {
  const primeras = { a: 0, b: 0, c: 0, d: 0 };
  for (let i = 0; i < 20000; i++) primeras[barajar(['a', 'b', 'c', 'd'])[0]]++;
  for (const veces of Object.values(primeras)) assert.ok(Math.abs(veces - 5000) < 400, JSON.stringify(primeras));
});

test('la opción correcta sigue siendo la misma después de barajar', () => {
  for (let i = 0; i < 100; i++) {
    const opciones = barajarOpciones(pregunta(['w', 'x', 'y', 'z'], 2));
    assert.deepEqual(opciones.filter((o) => o.correcta).map((o) => o.texto), ['y']);
    assert.equal(opciones.length, 4);
  }
});

test('«Todas las anteriores» se queda al final', () => {
  for (const final of ['Todas las anteriores', 'Ninguna de las anteriores es correcta', 'Todas son correctas.']) {
    for (let i = 0; i < 50; i++) {
      assert.equal(barajarOpciones(pregunta(['x', 'y', 'z', final], 3)).at(-1).texto, final);
    }
  }
});

test('no se baraja si una opción cita a otras', () => {
  for (const cita of ['a y b son correctas', 'Las respuestas a) y c)', 'A, B y C', 'Las dos primeras son correctas']) {
    for (let i = 0; i < 30; i++) {
      assert.deepEqual(barajarOpciones(pregunta(['x', 'y', 'z', cita])).map((o) => o.texto), ['x', 'y', 'z', cita]);
    }
  }
});

test('opciones normales que se parecen a una cita sí se barajan', () => {
  for (const texto of ['A la izquierda', 'Todas las células', 'Ambas cámaras', 'c', 'Barcelona y Cádiz']) {
    const primeras = new Set();
    for (let i = 0; i < 100; i++) primeras.add(barajarOpciones(pregunta(['x', 'y', 'z', texto]))[0].texto);
    assert.equal(primeras.size, 4, texto);
  }
});

test('crearExamen no repite y respeta la cantidad', () => {
  const banco = Array.from({ length: 30 }, (_, i) => ({ ...pregunta(['1', '2', '3', '4']), id: i }));
  const examen = crearExamen(banco, 10);
  assert.equal(new Set(examen.map((e) => e.pregunta.id)).size, 10);
  assert.equal(crearExamen(banco, 99).length, 30);
});

test('contar distingue aciertos, fallos y blancos', () => {
  const opciones = [{ texto: 'x', correcta: true }, { texto: 'y', correcta: false }];
  const recuento = contar([{ opciones, elegida: 0 }, { opciones, elegida: 1 }, { opciones, elegida: null }]);
  assert.deepEqual(recuento, { aciertos: 1, fallos: 1, blancos: 1 });
});

test('calcularNota: cada fallo resta 1/3 de acierto y los blancos no restan', () => {
  assert.equal(calcularNota({ aciertos: 7, fallos: 3, blancos: 0 }), 6);
  assert.equal(calcularNota({ aciertos: 7, fallos: 0, blancos: 3 }), 7);
  assert.equal(calcularNota({ aciertos: 1, fallos: 9, blancos: 0 }), 0, 'no baja de 0');
});

test('calcularNota: extremos', () => {
  assert.equal(calcularNota({ aciertos: 10, fallos: 0, blancos: 0 }), 10);
  assert.equal(calcularNota({ aciertos: 0, fallos: 10, blancos: 0 }), 0);
  assert.equal(calcularNota({ aciertos: 0, fallos: 0, blancos: 0 }), 0);
});
