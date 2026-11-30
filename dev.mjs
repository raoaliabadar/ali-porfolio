// Dev server with auto-rebuild + live reload: http://localhost:3000
import http from 'node:http';
import fs from 'node:fs';
import { bundle } from './build.mjs';

const PORT = Number(process.env.PORT) || 3000;
const clients = new Set();
const reload = `<script>new EventSource('/__reload').onmessage=()=>location.reload()</script>`;

async function rebuild(reason) {
  const t = Date.now();
  try {
    await bundle({ minify: false, inject: reload });
    console.log(`↻ rebuilt in ${Date.now() - t} ms ${reason ? `(${reason})` : ''}`);
    clients.forEach((res) => res.write('data: reload\n\n'));
  } catch (e) {
    console.error('✖ build failed:', e.message);
  }
}

await rebuild('start');
let timer;
fs.watch('src', { recursive: true }, (_, file) => {
  clearTimeout(timer);
  timer = setTimeout(() => rebuild(file), 80);
});

http.createServer((req, res) => {
  if (req.url === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync('dist/index.html'));
}).listen(PORT, () => console.log(`▶ Dev server: http://localhost:${PORT}  (edit files in src/, page reloads automatically)`));
