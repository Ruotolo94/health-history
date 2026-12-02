import { agrupar } from './logica.js';

export const TABELAS = ['alergias', 'especialidades', 'doencas', 'remedios', 'remedio_doenca',
  'exames', 'exame_doenca', 'medicoes', 'historico', 'paciente'];

export async function carregarTudo(cliente) {
  const partes = await Promise.all(TABELAS.map((t) => cliente.from(t).select('*')));
  const dados = {};
  partes.forEach((r, i) => {
    if (r.error) throw new Error(`Não foi possível ler ${TABELAS[i]}`);
    dados[TABELAS[i]] = r.data;
  });
  return dados;
}

export async function abrirLaudo(cliente, caminho) {
  const { data, error } = await cliente.storage.from('laudos').createSignedUrl(caminho, 60);
  if (error) throw new Error('Não foi possível abrir o laudo');
  return data.signedUrl;
}

export function montarPainel(d) {
  const porId = (lista) => new Map(lista.map((x) => [x.id, x]));
  const esp = porId(d.especialidades);
  const exames = porId(d.exames);
  const remedios = porId(d.remedios);

  const medicoes = d.medicoes
    .filter((m) => exames.has(m.exame_id))
    .map((m) => ({ ...m, data: exames.get(m.exame_id).data }));

  const examesOrdenados = [...d.exames]
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((e) => ({
      ...e,
      especialidade: esp.get(e.especialidade_id)?.nome ?? null,
      medicoes: d.medicoes.filter((m) => m.exame_id === e.id),
    }));

  const doencas = d.doencas.map((x) => ({
    ...x,
    especialidade: esp.get(x.especialidade_id) ?? null,
    remedios: d.remedio_doenca.filter((l) => l.doenca_id === x.id).map((l) => remedios.get(l.remedio_id)).filter(Boolean),
    exames: d.exame_doenca.filter((l) => l.doenca_id === x.id).map((l) => exames.get(l.exame_id)).filter(Boolean),
  }));

  return {
    paciente: d.paciente?.[0] ?? null,
    alergias: d.alergias,
    doencas,
    remedios: d.remedios,
    historico: [...d.historico].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '')),
    especialidades: d.especialidades,
    exames: examesOrdenados,
    grupos: agrupar(medicoes),
  };
}
