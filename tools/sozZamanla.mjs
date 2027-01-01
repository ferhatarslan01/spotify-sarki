// Soz zamanlama sayfasi (yalnizca bu bilgisayarda): node --env-file=.env tools/sozZamanla.mjs -> http://127.0.0.1:8790
// Sozleri kullanici yapistirir; sarki calarken her satirda BOSLUK tusuna basar. Sonuc sozler/<Sanatci - Sarki>.lrc + .audio
import { createServer } from 'node:http';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { findPreview } from '../src/tiktokVideo.js';
import { songFileName } from '../src/lyricsSong.js';

const PORT = Number(process.env.SOZ_PORT ?? 8790);
const DIR = 'sozler';
const clips = new Map(); // ad -> Buffer (zamanlama hangi sesle yapildiysa o kaydedilir)

const page = `<!doctype html><html lang="tr"><meta charset="utf-8"><title>Söz zamanlama</title>
<style>body{font:16px system-ui;background:#111;color:#eee;max-width:640px;margin:24px auto;padding:0 16px}input,textarea,button{font:inherit;padding:8px;border-radius:8px;border:1px solid #444;background:#1c1c1c;color:#eee}textarea{width:100%;height:180px;box-sizing:border-box}button{cursor:pointer;background:#2a2a2a}li{padding:4px 0;color:#888}li.done{color:#7ddc8a}li.next{color:#fff;font-weight:700}#msg{margin-top:12px;color:#f5b66b}</style>
<h2>Söz zamanlama</h2>
<p><input id="artist" placeholder="Sanatçı"> <input id="title" placeholder="Şarkı"> <button id="load">Sesi yükle</button></p>
<audio id="a" controls style="width:100%"></audio>
<p>Sözleri buraya yapıştır (her satır ayrı):</p><textarea id="text"></textarea>
<p><button id="start">Başla</button> <button id="undo">Geri al</button> <button id="save">Kaydet</button></p>
<p>Şarkı çalarken her satır başladığında <b>Boşluk</b> tuşuna bas. Kesit yaklaşık 30 saniyedir; yalnızca duyduğun satırları bırak.</p>
<ol id="list"></ol><div id="msg"></div>
<script>
const $ = (id) => document.getElementById(id);
let lines = [], times = [];
const say = (m) => { $('msg').textContent = m; };
function draw() {
  $('list').innerHTML = '';
  lines.forEach((l, i) => { const li = document.createElement('li'); li.textContent = (i < times.length ? times[i].toFixed(1) + ' sn  ' : '') + l; li.className = i < times.length ? 'done' : i === times.length ? 'next' : ''; $('list').appendChild(li); });
}
$('load').onclick = () => { say('Ses aranıyor...'); $('a').src = '/audio?artist=' + encodeURIComponent($('artist').value) + '&title=' + encodeURIComponent($('title').value); $('a').oncanplay = () => say('Ses hazır.'); $('a').onerror = () => say('Bu şarkı için ses bulunamadı.'); };
$('start').onclick = () => { lines = $('text').value.split('\\n').map((s) => s.trim()).filter(Boolean); times = []; draw(); $('a').currentTime = 0; $('a').play(); $('start').blur(); };
$('undo').onclick = () => { times.pop(); draw(); };
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || !lines.length) return;
  e.preventDefault();
  if (times.length < lines.length) { times.push($('a').currentTime); draw(); }
});
$('save').onclick = async () => {
  if (!times.length) return say('Önce satırları zamanla.');
  const stamp = (t) => '[' + String(Math.floor(t / 60)).padStart(2, '0') + ':' + (t % 60).toFixed(2).padStart(5, '0') + ']';
  const lrc = times.map((t, i) => stamp(t) + ' ' + lines[i]).join('\\n') + '\\n';
  const r = await fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ artist: $('artist').value, title: $('title').value, lrc }) });
  say(await r.text());
};
</script></html>`;

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    // yalnizca bu makinedeki sayfadan gelen istekler
    if (req.headers.host !== `127.0.0.1:${PORT}` && req.headers.host !== `localhost:${PORT}`) return res.writeHead(403).end();
    if (url.pathname === '/audio') {
      const artist = url.searchParams.get('artist')?.trim();
      const title = url.searchParams.get('title')?.trim();
      if (!artist || !title) return res.writeHead(400).end();
      const name = songFileName(artist, title);
      let buf = clips.get(name) ?? (await readFile(join(DIR, `${name}.audio`)).catch(() => null));
      if (!buf) {
        const preview = await findPreview(artist, title);
        if (!preview) return res.writeHead(404).end();
        buf = Buffer.from(await (await fetch(preview.url)).arrayBuffer());
      }
      clips.set(name, buf);
      const mp4 = buf.subarray(4, 8).toString() === 'ftyp';
      res.writeHead(200, { 'Content-Type': mp4 ? 'audio/mp4' : 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
      return res.end(buf);
    }
    if (url.pathname === '/save' && req.method === 'POST') {
      if (!String(req.headers['content-type']).startsWith('application/json')) return res.writeHead(415).end();
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 50_000) return res.writeHead(413).end();
      }
      const { artist, title, lrc } = JSON.parse(body);
      const name = songFileName(String(artist).trim(), String(title).trim());
      const clip = clips.get(name);
      if (!clip) return res.writeHead(400).end('Önce sesi yükleyin.');
      await mkdir(DIR, { recursive: true });
      await writeFile(join(DIR, `${name}.lrc`), String(lrc));
      await writeFile(join(DIR, `${name}.audio`), clip);
      return res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`Kaydedildi: ${DIR}/${name}.lrc`);
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(page);
  } catch (err) {
    console.error(err.message);
    res.writeHead(500).end('Hata');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Söz zamanlama sayfası: http://127.0.0.1:${PORT}`));
