// Gera os ícones do app (PNG) sem dependências: linha de pulso dourada sobre fundo escuro.
// Uso: node scripts/gerar-icones.mjs  → public/icones/*.png
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const FUNDO = [17, 17, 17], OURO = [212, 175, 55];
// Mesma linha do ícone "pulso" (grade de 24): M3 12h4l2-5 4 10 2-5h6
const LINHA = [[3, 12], [7, 12], [9, 7], [13, 17], [15, 12], [21, 12]];

function distSeg(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function desenhar(tam, margem) {
  const px = Buffer.alloc(tam * tam * 4);
  const escala = (tam * (1 - 2 * margem)) / 24, desloc = tam * margem;
  const espessura = 1.1; // na grade de 24
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const gx = (x + 0.5 - desloc) / escala, gy = (y + 0.5 - desloc) / escala;
      let d = Infinity;
      for (let i = 0; i < LINHA.length - 1; i++) d = Math.min(d, distSeg(gx, gy, LINHA[i], LINHA[i + 1]));
      const a = Math.max(0, Math.min(1, (espessura - d) * escala + 0.5)); // borda suave
      const i = (y * tam + x) * 4;
      for (let c = 0; c < 3; c++) px[i + c] = Math.round(FUNDO[c] * (1 - a) + OURO[c] * a);
      px[i + 3] = 255;
    }
  }
  return px;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii');
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
  return Buffer.concat([tam, t, dados, crc]);
}

function png(tam, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tam, 0); ihdr.writeUInt32BE(tam, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const cru = Buffer.alloc(tam * (tam * 4 + 1));
  for (let y = 0; y < tam; y++) { cru[y * (tam * 4 + 1)] = 0; rgba.copy(cru, y * (tam * 4 + 1) + 1, y * tam * 4, (y + 1) * tam * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(cru)), bloco('IEND', Buffer.alloc(0))]);
}

mkdirSync('public/icones', { recursive: true });
for (const [nome, tam, margem] of [['icone-192.png', 192, 0.12], ['icone-512.png', 512, 0.12], ['icone-mascara-512.png', 512, 0.22], ['apple-touch-icon.png', 180, 0.14]]) {
  writeFileSync(`public/icones/${nome}`, png(tam, desenhar(tam, margem)));
  console.log(`public/icones/${nome}`);
}
