import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, temasDePortada } from '../js/temario.js';

const portada = (...textos) => [textos.map((texto) => ({ texto }))];
const temas = temasDePortada(portada('B1T1 CE', 'B1T2 CORTES GENERALES', 'B1T3 GOBIERNO', 'B2T4 SISTEMAS OPERATIVOS', 'B3T1 MODELO ER', 'B3T2 DISEÑO BD', 'B3T4 SQL'));
const temaDe = (enunciado, ...opciones) => clasificar({ enunciado, opciones }, temas)?.tema.split(' ')[0];

test('lee la lista de temas de la portada, también en dos columnas', () => {
  const leidos = temasDePortada(portada('SIMULACRO 1', 'B1T1 CE\tB3T1 ER', 'B2T5 SGBD', 'B1T1 CE'));
  assert.deepEqual(leidos.map((t) => t.id), ['B1T1', 'B3T1', 'B2T5']);
  assert.equal(leidos[0].nombre, 'B1T1 Constitución y Corona');
});

test('sin lista en la portada no hay temas entre los que elegir', () => {
  assert.deepEqual(temasDePortada(portada('Examen de Historia', '1. ¿Qué…?')), []);
  assert.deepEqual(temasDePortada([]), []);
});

test('si la academia numera distinto, manda el título', () => {
  const [tema] = temasDePortada(portada('B3T5 JAVA'));
  assert.equal(tema.id, 'B3T6');
  assert.equal(tema.nombre, 'B3T5 Java EE/Jakarta EE y .NET');
});

test('el artículo de la Constitución decide el tema', () => {
  assert.equal(temaDe('Según el artículo 56 de la Constitución Española:'), 'B1T1');
  assert.equal(temaDe('Según el artículo 82 de la Constitución Española:'), 'B1T2');
  assert.equal(temaDe('Según el art. 113 de la Constitución Española:'), 'B1T3');
});

test('pasar un E/R a tablas es diseño, no modelo E/R', () => {
  assert.equal(temaDe('En el modelo Entidad/Relación, ¿qué es una entidad débil?'), 'B3T1');
  assert.equal(temaDe('¿Cuándo conviene transformar una relación del modelo E/R en una tabla del modelo relacional?'), 'B3T2');
});

test('las tildes y las mayúsculas dan igual', () => {
  assert.equal(temaDe('NORMALIZACIÓN: ¿qué es la 3FN?'), temaDe('normalizacion: ¿que es la 3fn?'));
});

test('solo propone temas de la portada', () => {
  const soloSql = temasDePortada(portada('B3T4 SQL'));
  assert.equal(clasificar({ enunciado: '¿Qué hace chmod en Linux?', opciones: [] }, soloSql), null);
});

test('un empate se marca como dudoso y un caso claro no', () => {
  assert.equal(clasificar({ enunciado: 'Linux y SQL', opciones: [] }, temas).dudoso, true);
  assert.equal(clasificar({ enunciado: '¿Qué muestra el comando top en UNIX?', opciones: ['Los procesos', 'Los usuarios'] }, temas).dudoso, false);
});
