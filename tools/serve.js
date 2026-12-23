/* Local preview: node tools/serve.js [port] */
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), port = +process.argv[2] || 8000;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
  fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type[path.extname(p)] || 'application/octet-stream' }); r.end(e ? 'Not found' : b); });
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
