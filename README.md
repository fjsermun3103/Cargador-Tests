# Banco de test

Web para crear un banco de preguntas tipo test a partir de PDFs y practicar con ellas.
Todo ocurre en tu navegador: ni los PDFs ni las preguntas salen de tu ordenador.

## Usarla

```powershell
npm start
```

Abre <http://localhost:4321>. Solo necesita Node; no hay que instalar dependencias.
Para probarla tienes `ejemplos/ejemplo.pdf`.

> El banco va unido a la dirección y al navegador. Si cambias el puerto, el navegador
> o borras sus datos, no lo verás: usa **Mi banco → Descargar copia**.

## El mapa

La pantalla de inicio dibuja un cuadro por pregunta, agrupados por tema:

| Estado | Cuándo |
|---|---|
| Nueva | Aún no la has contestado |
| Fallada | La última vez la fallaste |
| En marcha | La última vez la acertaste |
| Dominada | Llevas 2 aciertos seguidos (`PARA_DOMINAR` en `js/progreso.js`) |

La nota va sobre 10: cada fallo resta 1/3 de acierto y las preguntas sin contestar no
restan (`PENALIZACION` en `js/examen.js`).

«Repetir las falladas» es un repaso: no cambia la nota, el mapa ni los días practicados.

Pulsa un estado para practicar solo esas preguntas. Durante el test puedes contestar con
las teclas A–D o 1–4 y pasar a la siguiente con Intro. El progreso y los días practicados
van incluidos en la copia de seguridad.

## Qué PDFs entiende

- Preguntas numeradas (`1.`, `1)`, `Pregunta 1:`) con cuatro opciones (`a)`, `A.`, `(a)`).
- Respuesta marcada en **negrita**, con `*` o `✓`, con `(correcta)`, en una línea
  `Respuesta: b` o en una lista de soluciones al final. También se puede pegar aparte.
- Títulos `Tema 1`, `Unidad 2` o `Bloque III` para separar por temas.

- Una o dos opciones por renglón, y páginas a dos columnas.
- Conserva las imágenes, el código (renglones y sangría), los exponentes, los subíndices
  y las palabras subrayadas.

La lista de soluciones manda sobre cualquier marca del texto. Los resaltados y notas que
añadas tú al PDF se ignoran.

### Clasificación por temas

Si la portada trae la lista de temas («B1T1 CE», «B3T4 SQL»…), cada pregunta se asigna al que
más términos comparte con ella, solo entre los de esa lista. Si dos temas quedan casi
empatados, la revisión lo marca como «Tema dudoso». Funciona sin conexión.

Contrastado con 420 preguntas etiquetadas a mano (Simulacros 1, 3, 4 y 5): 96,7 % de aciertos
antes de ajustar los términos y 98,8 % después. Los temas que aún no han salido en ningún
simulacro no se han podido medir. Para mejorar uno, edita sus términos en `js/temario.js`.

### Límites

No lee PDFs escaneados (son fotos) ni diagramas dibujados con líneas en lugar de imágenes.
Las justificaciones de las respuestas se descartan. Si algo no cuadra (falta un número, una
figura…), la pantalla de revisión lo avisa en «Conviene revisar».

## Cómo está hecho

| Archivo | Función |
|---|---|
| `js/lector-pdf.js` | PDF → líneas de texto y figuras (usa pdf.js) |
| `js/analizador.js` | Líneas → preguntas. Funciones puras |
| `js/banco.js` | Guardar y leer en IndexedDB, copias de seguridad |
| `js/temario.js` | Lista de términos de cada tema y clasificador. Funciones puras |
| `js/progreso.js` | Estado de cada pregunta, racha y días practicados |
| `js/examen.js` | Sorteo, barajado de opciones y nota. Funciones puras |
| `js/vistas/` | Una pantalla por archivo, más el editor de preguntas |
| `js/app.js` | Navegación entre pantallas |
| `servidor.mjs` | Servidor local de archivos |

Pruebas: `npm test`

## Licencias de terceros (`vendor/`)

- [pdf.js](https://mozilla.github.io/pdf.js/) 6.5.438 — Apache 2.0
- Atkinson Hyperlegible, del Braille Institute — SIL OFL 1.1
