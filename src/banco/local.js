// Banco no próprio aparelho (IndexedDB), com a mesma forma de chamada do supabase-js
// que as telas já usam: cliente.from('exames').select('*').eq('id', x)... e cliente.storage.from('laudos')...
// Nada sai do aparelho.
import { TABELAS } from '../dados.js';

const VERSAO = 1;
export const LIMITE_ARQUIVO = 10 * 1024 * 1024;
const MSG_ESPACO = 'Sem espaço no aparelho. Apague laudos que não precisa mais ou libere espaço e tente de novo.';
const MSG_TRANCA = 'A senha foi ligada, trocada ou tirada em outra janela. Feche esta janela ou recarregue o app. Nada foi gravado.';

function mesmoSal(a, b) {
  if (!a || !b) return !a && !b;
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

const CHAVES = { remedio_doenca: ['remedio_id', 'doenca_id'], exame_doenca: ['exame_id', 'doenca_id'] };
const SEM_CRIADO_EM = new Set(['paciente', 'remedio_doenca', 'exame_doenca']);
const PADROES = { doencas: { situacao: 'ativa' }, medicoes: { casas: 0 }, paciente: { quadros_ocultos: [] } };
// O que acontece com as outras tabelas quando uma linha é apagada (igual ao banco antigo).
const CASCATA = {
  exames: [['medicoes', 'exame_id'], ['exame_doenca', 'exame_id']],
  doencas: [['remedio_doenca', 'doenca_id'], ['exame_doenca', 'doenca_id']],
  remedios: [['remedio_doenca', 'remedio_id']],
};
const ANULAR = { especialidades: [['doencas', 'especialidade_id'], ['exames', 'especialidade_id']] };
const ARQUIVO_DA_LINHA = { exames: 'arquivo_path' };

export const LOJAS = [...TABELAS, 'config', 'arquivos'];

export function abrirBanco(nome = 'health-history') {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(nome, VERSAO);
    req.onupgradeneeded = () => {
      for (const loja of LOJAS) if (!req.result.objectStoreNames.contains(loja)) req.result.createObjectStore(loja);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

const prometer = (req) => new Promise((ok, falha) => { req.onsuccess = () => ok(req.result); req.onerror = () => falha(req.error); });

export function chaveDe(tabela, linha) {
  return JSON.stringify((CHAVES[tabela] ?? ['id']).map((c) => linha[c]));
}

function comparar(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return typeof a === 'string' ? a.localeCompare(b) : a < b ? -1 : a > b ? 1 : 0;
}

function erroDe(e) {
  const nome = e?.name ?? e?.inner?.name;
  if (nome === 'QuotaExceededError') return { message: MSG_ESPACO };
  return { message: e?.message ?? String(e) };
}

export function criarCliente(db, cofre = null, opcoes = {}) {
  const fechar = async (v) => (cofre ? cofre.cifrar(v) : v);
  const abrir = async (v) => (cofre ? cofre.decifrar(v) : v);

  // Lê todas as linhas de várias lojas de uma vez: { loja: Map(chave -> valor) }.
  async function lerLojas(lojas) {
    const tx = db.transaction(lojas, 'readonly');
    const saida = {};
    await Promise.all(lojas.map(async (loja) => {
      const s = tx.objectStore(loja);
      const [chaves, valores] = await Promise.all([prometer(s.getAllKeys()), prometer(s.getAll())]);
      const m = new Map();
      for (let i = 0; i < chaves.length; i++) m.set(chaves[i], loja === 'arquivos' ? valores[i] : await abrir(valores[i]));
      saida[loja] = m;
    }));
    return saida;
  }

  // Grava tudo numa transação só: [{ loja, chave, valor }] (valor undefined = apagar).
  async function gravar(mudancas) {
    if (!mudancas.length) return;
    const prontas = [];
    for (const m of mudancas) prontas.push({ ...m, valor: m.valor === undefined || m.loja === 'arquivos' ? m.valor : await fechar(m.valor) });
    opcoes.aoGravar?.(prontas);
    const lojas = [...new Set([...prontas.map((m) => m.loja), 'config'])];
    const tx = db.transaction(lojas, 'readwrite');
    let trancaMudou = false;
    // Antes de gravar, confere se a tranca (senha) ainda é a mesma deste cliente.
    // Se outra janela ligou, trocou ou tirou a senha, nada é gravado.
    const req = tx.objectStore('config').get('cofre');
    req.onsuccess = () => {
      if (!mesmoSal(req.result?.sal, cofre?.sal)) { trancaMudou = true; tx.abort(); return; }
      for (const m of prontas) {
        const s = tx.objectStore(m.loja);
        if (m.valor === undefined) s.delete(m.chave); else s.put(m.valor, m.chave);
      }
    };
    await new Promise((ok, falha) => {
      tx.oncomplete = ok;
      tx.onabort = () => falha(trancaMudou ? new Error(MSG_TRANCA) : tx.error);
    });
  }

  // Laudos: sem senha a chave é o nome; com senha, um código que não revela o nome.
  const chaveArquivo = (caminho) => (cofre ? cofre.nomeOpaco(caminho) : caminho);

  class Consulta {
    constructor(tabela) { this.tabela = tabela; this.acao = 'select'; this.filtros = []; this.devolver = false; }
    // As colunas pedidas são ignoradas: devolve a linha inteira (os dados são poucos).
    select() { this.devolver = true; return this; }
    insert(linhas) { this.acao = 'insert'; this.linhas = [].concat(linhas); return this; }
    upsert(linhas) { this.acao = 'upsert'; this.linhas = [].concat(linhas); return this; }
    update(mudanca) { this.acao = 'update'; this.mudanca = mudanca; return this; }
    delete() { this.acao = 'delete'; return this; }
    eq(coluna, valor) { this.filtros.push([coluna, valor]); return this; }
    order(coluna, { ascending = true } = {}) { this.ordem = [coluna, ascending]; return this; }
    limit(n) { this.maximo = n; return this; }
    single() { this.um = 'single'; return this; }
    maybeSingle() { this.um = 'maybe'; return this; }
    then(ok, falha) { return this.executar().then(ok, falha); }

    passa(linha) { return this.filtros.every(([c, v]) => linha[c] === v); }

    novaLinha(linha) {
      const l = { ...(PADROES[this.tabela] ?? {}), ...linha };
      if (!CHAVES[this.tabela] && l.id === undefined) l.id = crypto.randomUUID();
      if (!SEM_CRIADO_EM.has(this.tabela) && !l.criado_em) l.criado_em = new Date().toISOString();
      return l;
    }

    async executar() {
      try {
        const data = await this.rodar();
        return this.formatar(data);
      } catch (e) {
        return { data: null, error: erroDe(e) };
      }
    }

    formatar(linhas) {
      if (linhas === null) return { data: null, error: null };
      if (this.ordem) {
        const [c, asc] = this.ordem;
        linhas = [...linhas].sort((a, b) => (asc ? 1 : -1) * comparar(a[c], b[c]));
      }
      if (this.maximo != null) linhas = linhas.slice(0, this.maximo);
      if (this.um === 'single') return linhas.length === 1 ? { data: linhas[0], error: null } : { data: null, error: { message: 'Nenhuma linha encontrada' } };
      if (this.um === 'maybe') return { data: linhas[0] ?? null, error: null };
      return { data: linhas, error: null };
    }

    async rodar() {
      const t = this.tabela;
      if (!TABELAS.includes(t)) throw new Error(`Tabela desconhecida: ${t}`);
      if (this.acao === 'select') {
        const { [t]: m } = await lerLojas([t]);
        return [...m.values()].filter((l) => this.passa(l));
      }
      if (this.acao === 'insert' || this.acao === 'upsert') {
        const { [t]: m } = await lerLojas([t]);
        const mudancas = [];
        const feitas = [];
        for (const bruta of this.linhas) {
          let linha = this.novaLinha(bruta);
          const chave = chaveDe(t, linha);
          if (m.has(chave)) {
            if (this.acao === 'insert') throw new Error('Este registro já existe.');
            linha = { ...m.get(chave), ...bruta };
          }
          m.set(chave, linha);
          mudancas.push({ loja: t, chave, valor: linha });
          feitas.push(linha);
        }
        await gravar(mudancas);
        return this.devolver ? feitas : null;
      }
      if (this.acao === 'update') {
        const { [t]: m } = await lerLojas([t]);
        const feitas = [...m.entries()].filter(([, l]) => this.passa(l)).map(([chave, l]) => ({ chave, l: { ...l, ...this.mudanca } }));
        await gravar(feitas.map(({ chave, l }) => ({ loja: t, chave, valor: l })));
        return this.devolver ? feitas.map((f) => f.l) : null;
      }
      if (this.acao === 'delete') {
        const ligadas = [...(CASCATA[t] ?? []), ...(ANULAR[t] ?? [])].map(([outra]) => outra);
        const dados = await lerLojas([...new Set([t, ...ligadas])]);
        const alvo = [...dados[t].entries()].filter(([, l]) => this.passa(l));
        const ids = new Set(alvo.map(([, l]) => l.id));
        const mudancas = alvo.map(([chave]) => ({ loja: t, chave, valor: undefined }));
        for (const [outra, col] of CASCATA[t] ?? []) {
          for (const [chave, l] of dados[outra]) if (ids.has(l[col])) mudancas.push({ loja: outra, chave, valor: undefined });
        }
        for (const [outra, col] of ANULAR[t] ?? []) {
          for (const [chave, l] of dados[outra]) if (ids.has(l[col])) mudancas.push({ loja: outra, chave, valor: { ...l, [col]: null } });
        }
        const col = ARQUIVO_DA_LINHA[t];
        if (col) for (const [, l] of alvo) if (l[col]) mudancas.push({ loja: 'arquivos', chave: await chaveArquivo(l[col]), valor: undefined });
        await gravar(mudancas);
        return this.devolver ? alvo.map(([, l]) => l) : null;
      }
      throw new Error(`Ação desconhecida: ${this.acao}`);
    }
  }

  const laudos = {
    async upload(caminho, arquivo, { upsert = false, contentType } = {}) {
      try {
        const tamanho = arquivo.size ?? arquivo.byteLength;
        if (tamanho > LIMITE_ARQUIVO) return { data: null, error: { message: 'O arquivo é grande demais. Envie arquivos de até 10 MB.' } };
        if (!upsert) {
          const chave = await chaveArquivo(caminho);
          if (await prometer(db.transaction(['arquivos'], 'readonly').objectStore('arquivos').getKey(chave)) !== undefined) return { data: null, error: { message: 'Já existe um arquivo com este nome.' } };
        }
        const bytes = arquivo instanceof Uint8Array ? arquivo : new Uint8Array(await arquivo.arrayBuffer());
        const tipo = contentType ?? arquivo.type ?? 'application/octet-stream';
        const valor = cofre ? { cifrado: await cofre.cifrar({ tipo, bytes, caminho }) } : { tipo, bytes };
        await gravar([{ loja: 'arquivos', chave: await chaveArquivo(caminho), valor }]);
        return { data: { path: caminho }, error: null };
      } catch (e) {
        return { data: null, error: erroDe(e) };
      }
    },
    async download(caminho) {
      try {
        const chave = await chaveArquivo(caminho);
        const bruto = await prometer(db.transaction(['arquivos'], 'readonly').objectStore('arquivos').get(chave));
        if (!bruto) return { data: null, error: { message: 'Arquivo não encontrado' } };
        const { tipo, bytes } = bruto.cifrado ? await cofre.decifrar(bruto.cifrado) : bruto;
        return { data: new Blob([bytes], { type: tipo }), error: null };
      } catch (e) {
        return { data: null, error: erroDe(e) };
      }
    },
    async remove(caminhos) {
      try {
        await gravar(await Promise.all(caminhos.map(async (c) => ({ loja: 'arquivos', chave: await chaveArquivo(c), valor: undefined }))));
        return { data: caminhos, error: null };
      } catch (e) {
        return { data: null, error: erroDe(e) };
      }
    },
    async createSignedUrl(caminho) {
      const { data, error } = await laudos.download(caminho);
      if (error) return { data: null, error };
      return { data: { signedUrl: URL.createObjectURL(data) }, error: null };
    },
  };

  return {
    from: (tabela) => new Consulta(tabela),
    storage: { from: () => laudos },
  };
}
