// Senha opcional: tranca os dados no aparelho com AES-GCM (chave tirada da senha com PBKDF2).
// A senha nunca é gravada. Esqueceu a senha, os dados não podem ser abertos: por isso o backup.
import { TABELAS } from '../dados.js';

const ITERACOES = 310_000;
const texto = new TextEncoder();
const leitor = new TextDecoder();

async function chaveDa(senha, sal) {
  const base = await crypto.subtle.importKey('raw', texto.encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITERACOES },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Valor -> bytes. Arquivos ({ tipo, bytes }) guardam os bytes sem passar por JSON.
function emBytes(v) {
  if (v?.bytes instanceof Uint8Array) {
    const meta = texto.encode(JSON.stringify({ ...v, bytes: undefined }));
    const saida = new Uint8Array(4 + meta.length + v.bytes.length);
    new DataView(saida.buffer).setUint32(0, meta.length);
    saida.set(meta, 4);
    saida.set(v.bytes, 4 + meta.length);
    return { bytes: saida, bin: true };
  }
  return { bytes: texto.encode(JSON.stringify(v)), bin: false };
}

function deBytes(bytes, bin) {
  if (!bin) return JSON.parse(leitor.decode(bytes));
  const tam = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  return { ...JSON.parse(leitor.decode(bytes.subarray(4, 4 + tam))), bytes: bytes.slice(4 + tam) };
}

export async function criarCofre(senha, sal = crypto.getRandomValues(new Uint8Array(16))) {
  if (!senha) throw new Error('Informe uma senha.');
  const chave = await chaveDa(senha, sal);
  return {
    sal,
    async cifrar(valor) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const { bytes, bin } = emBytes(valor);
      return { iv, dados: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, bytes)), bin };
    },
    async decifrar(p) {
      const aberto = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.iv }, chave, p.dados));
      return deBytes(aberto, p.bin);
    },
  };
}

const prometer = (req) => new Promise((ok, falha) => { req.onsuccess = () => ok(req.result); req.onerror = () => falha(req.error); });

export async function lerConfigCofre(db) {
  return (await prometer(db.transaction(['config']).objectStore('config').get('cofre'))) ?? null;
}

// Devolve o cofre aberto, ou null se a senha estiver errada. Não grava nada.
export async function conferirSenha(senha, config) {
  if (!config || !senha) return null;
  const cofre = await criarCofre(senha, config.sal);
  try {
    return (await cofre.decifrar(config.teste)) === 'ok' ? cofre : null;
  } catch {
    return null;
  }
}

// Reescreve tudo trocando a tranca: de (cofre ou null) -> para (cofre ou null). Uma transação só.
async function recifrar(db, de, para) {
  const lojas = [...TABELAS, 'arquivos'];
  const leitura = db.transaction(lojas);
  const conteudo = await Promise.all(lojas.map(async (loja) => {
    const s = leitura.objectStore(loja);
    const [chaves, valores] = await Promise.all([prometer(s.getAllKeys()), prometer(s.getAll())]);
    return { loja, chaves, valores };
  }));
  const novos = [];
  for (const { loja, chaves, valores } of conteudo) {
    for (let i = 0; i < chaves.length; i++) {
      let v = valores[i];
      if (loja === 'arquivos') {
        const aberto = v.cifrado ? await de.decifrar(v.cifrado) : v;
        v = para ? { cifrado: await para.cifrar(aberto) } : aberto;
      } else {
        const aberto = de ? await de.decifrar(v) : v;
        v = para ? await para.cifrar(aberto) : aberto;
      }
      novos.push([loja, chaves[i], v]);
    }
  }
  const config = para ? { sal: para.sal, teste: await para.cifrar('ok') } : undefined;
  const tx = db.transaction([...lojas, 'config'], 'readwrite');
  for (const [loja, chave, v] of novos) tx.objectStore(loja).put(v, chave);
  if (config) tx.objectStore('config').put(config, 'cofre'); else tx.objectStore('config').delete('cofre');
  await new Promise((ok, falha) => { tx.oncomplete = ok; tx.onerror = () => falha(tx.error); tx.onabort = () => falha(tx.error); });
}

export async function ligarSenha(db, senha) {
  const cofre = await criarCofre(senha);
  await recifrar(db, null, cofre);
  return cofre;
}

export async function trocarSenha(db, atual, novaSenha) {
  const novo = await criarCofre(novaSenha);
  await recifrar(db, atual, novo);
  return novo;
}

export async function tirarSenha(db, atual) {
  await recifrar(db, atual, null);
}
