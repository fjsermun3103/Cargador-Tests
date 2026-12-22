/**
 * Servidor local mínimo: entrega los archivos de esta carpeta al navegador.
 *
 * Hace falta porque los navegadores no cargan módulos de JavaScript abriendo
 * index.html con doble clic (file://).
 *
 * No cambies el puerto a la ligera: el banco de preguntas va unido a la
 * dirección, y en otro puerto aparecería vacío.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUERTO = 4321;
const RAIZ = fileURLToPath(new URL('.', import.meta.url));
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
};

const servidor = createServer(async (peticion, respuesta) => {
  try {
    const { pathname } = new URL(peticion.url, 'http://localhost');
    const ruta = normalize(join(RAIZ, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    if (!ruta.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep)) throw new Error('Fuera de la carpeta');
    const contenido = await readFile(ruta);
    respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(ruta)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    respuesta.end(contenido);
  } catch {
    respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    respuesta.end('No encontrado');
  }
});

servidor.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? `El puerto ${PUERTO} ya está en uso. Quizá la web ya está abierta en http://localhost:${PUERTO}`
    : error);
  process.exit(1);
});

// 'localhost' limita el acceso a este ordenador: nadie más de la red puede entrar.
servidor.listen(PUERTO, 'localhost', () => console.log(`Banco de test en http://localhost:${PUERTO}  (Ctrl+C para cerrar)`));
