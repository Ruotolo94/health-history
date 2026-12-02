// Procura dados pessoais nos arquivos do repositório antes de publicar.
// Termos pessoais (nomes, empresas, domínios) ficam em .privacidade-local.txt, que NÃO vai para o GitHub:
// uma linha por termo; linhas começando com "!" são trechos permitidos (ex.: o endereço público do app).
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PADROES = [
  ['e-mail', /[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (m) => !/@(exemplo\.|example\.|users\.noreply\.github\.com|[\w.-]*\.invalid$|anthropic\.com$)/i.test(m)],
  ['pasta de usuário', /[a-z]:[\\/]+users[\\/]+(?!public|default)[\w.-]+/gi, () => true],
  ['projeto supabase', /[a-z0-9]{20}\.supabase\.co/gi, () => true],
  ['token', /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*/g, () => true],
];

export function procurar(linhas, termos = [], permitidos = []) {
  const achados = [];
  linhas.forEach((original, i) => {
    let linha = original;
    for (const p of permitidos) {
      let k;
      while ((k = linha.toLowerCase().indexOf(p.toLowerCase())) >= 0) linha = linha.slice(0, k) + linha.slice(k + p.length);
    }
    const baixa = linha.toLowerCase();
    for (const t of termos) if (t && baixa.includes(t.toLowerCase())) achados.push({ linha: i + 1, termo: t });
    for (const [nome, re, vale] of PADROES) for (const m of linha.match(re) ?? []) if (vale(m)) achados.push({ linha: i + 1, termo: nome });
  });
  return achados;
}

function lerLista() {
  if (!existsSync('.privacidade-local.txt')) return { termos: [], permitidos: [] };
  const ls = readFileSync('.privacidade-local.txt', 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return { termos: ls.filter((l) => !l.startsWith('!')), permitidos: ls.filter((l) => l.startsWith('!')).map((l) => l.slice(1)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { termos, permitidos } = lerLista();
  if (!termos.length) console.log('Aviso: sem .privacidade-local.txt, só os padrões genéricos foram conferidos.');
  const arquivos = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n')
    .filter((f) => f && !/\.(png|jpg|jpeg|ico|pdf|zip|woff2?)$/i.test(f) && !['package-lock.json', 'tests/privacidade.test.js'].includes(f));
  let total = 0;
  for (const f of arquivos) {
    if (!existsSync(f)) continue;
    for (const a of procurar(readFileSync(f, 'utf8').split('\n'), termos, permitidos)) { console.log(`${f}:${a.linha}  ${a.termo}`); total++; }
  }
  if (total) { console.log(`\n${total} possível(is) dado(s) pessoal(is). Corrija antes de publicar.`); process.exit(1); }
  console.log('Privacidade: nada encontrado.');
}
