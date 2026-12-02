import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { carregarTudo } from './dados.js';
import { gravarConfig } from './supabase.js';

export function listaDoBackup(dados) {
  const foto = dados.paciente?.[0]?.foto_path;
  return ['dados.json', ...dados.exames.filter((e) => e.arquivo_path).map((e) => `laudos/${e.arquivo_path}`), ...(foto ? [`laudos/${foto}`] : [])];
}

export function nomeDoBackup(data = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `health-history-backup-${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}.zip`;
}

export const DIAS_LEMBRETE = 30;

// Lembra de fazer cópia quando nunca houve uma ou a última passou do prazo.
export function precisaLembrete(ultimoBackupIso, agora = new Date(), dias = DIAS_LEMBRETE) {
  if (!ultimoBackupIso) return true;
  return agora - new Date(ultimoBackupIso) > dias * 86_400_000;
}

// Baixa tudo (dados e laudos) num .zip SEM senha: assim a cópia serve mesmo se a senha for esquecida.
// Por isso a tela pede para guardar o arquivo em lugar seguro.
export async function baixarTudo(cliente) {
  const { zip, faltando } = await montarZip(cliente);
  const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeDoBackup();
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await gravarConfig('ultimo_backup', new Date().toISOString());
  return faltando;
}

// Texto para avisar, depois da cópia, o que não entrou nela.
export const textoFaltando = (faltando) => (faltando.length ? ` Atenção: não entrou na cópia (arquivo não encontrado neste aparelho): ${faltando.join('; ')}.` : '');

export async function montarZip(cliente) {
  const dados = await carregarTudo(cliente);
  const arquivos = { 'dados.json': strToU8(JSON.stringify(dados, null, 2)) };
  const faltando = [];
  for (const e of dados.exames.filter((x) => x.arquivo_path)) {
    const { data, error } = await cliente.storage.from('laudos').download(e.arquivo_path);
    // Um laudo sumido não pode travar a cópia inteira: copia o resto e avisa.
    if (error) { faltando.push(`Laudo do exame ${e.nome} de ${e.data.split('-').reverse().join('/')}`); continue; }
    arquivos[`laudos/${e.arquivo_path}`] = new Uint8Array(await data.arrayBuffer());
  }
  const foto = dados.paciente?.[0]?.foto_path;
  if (foto) {
    const { data, error } = await cliente.storage.from('laudos').download(foto);
    if (!error) arquivos[`laudos/${foto}`] = new Uint8Array(await data.arrayBuffer());
  }
  return { zip: zipSync(arquivos, { level: 6 }), faltando };
}

// ===== Restaurar uma cópia (.zip baixado por "Baixar cópia de tudo") =====
// Soma ao que já existe: grava por cima o que tem o mesmo código e não apaga nada que não esteja na cópia.
export const ORDEM_RESTAURO = [
  ['especialidades', 'id'], ['alergias', 'id'], ['doencas', 'id'], ['remedios', 'id'], ['exames', 'id'],
  ['remedio_doenca', 'remedio_id,doenca_id'], ['exame_doenca', 'exame_id,doenca_id'], ['medicoes', 'id'], ['historico', 'id'], ['paciente', 'id'],
];
const TIPO = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

// Confere o conteúdo do zip e devolve o que será gravado, ou { erro }.
export function planoDeRestauro(arquivos) {
  const bruto = arquivos['dados.json'];
  if (!bruto) return { erro: 'Este arquivo não é uma cópia do prontuário (falta dados.json).' };
  let dados;
  try { dados = JSON.parse(strFromU8(bruto)); } catch { return { erro: 'A cópia está danificada (dados.json ilegível).' }; }
  const tabelas = ORDEM_RESTAURO.filter(([t]) => Array.isArray(dados[t]) && dados[t].length).map(([t, chave]) => ({ tabela: t, chave, linhas: dados[t] }));
  if (!tabelas.length) return { erro: 'A cópia está vazia.' };
  const laudos = Object.keys(arquivos)
    .filter((n) => n.startsWith('laudos/') && !n.endsWith('/') && !n.includes('..'))
    .map((n) => ({ caminho: n.slice(7), tipo: TIPO[n.split('.').pop().toLowerCase()] }))
    .filter((l) => l.tipo);
  return { tabelas, laudos, total: tabelas.reduce((s, t) => s + t.linhas.length, 0) };
}

export async function restaurar(cliente, arquivoZip, aoAvancar = () => {}) {
  const arquivos = unzipSync(new Uint8Array(await arquivoZip.arrayBuffer()));
  const plano = planoDeRestauro(arquivos);
  if (plano.erro) throw new Error(plano.erro);
  for (const t of plano.tabelas) {
    aoAvancar(`Gravando ${t.tabela}…`);
    const { error } = await cliente.from(t.tabela).upsert(t.linhas, { onConflict: t.chave });
    if (error) throw new Error(`Não foi possível gravar ${t.tabela}: ${error.message}`);
  }
  for (const [i, l] of plano.laudos.entries()) {
    aoAvancar(`Enviando laudos (${i + 1} de ${plano.laudos.length})…`);
    const { error } = await cliente.storage.from('laudos').upload(l.caminho, arquivos['laudos/' + l.caminho], { contentType: l.tipo, upsert: true });
    if (error) throw new Error(`Não foi possível gravar o arquivo ${l.caminho}: ${error.message}`);
  }
  return plano;
}
