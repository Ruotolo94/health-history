// @vitest-environment jsdom
// Monta a tela do resumo com dados fictícios (sem internet) e confere cartões, laudos e a busca.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const DADOS = {
  alergias: [{ id: 'a1', nome: 'Substância Y', reacao: 'Pele' }],
  especialidades: [{ id: 'esp1', nome: 'Gastroenterologia' }, { id: 'esp2', nome: 'Nefrologia' }],
  doencas: [{ id: 'd1', nome: 'Doença X', situacao: 'ativa', especialidade_id: 'esp2' }],
  remedios: [{ id: 'r1', nome: 'Remédio A', dose: '10 mg', frequencia: '1 vez ao dia', fim: null }],
  remedio_doenca: [],
  exames: [
    { id: 'e1', nome: 'Exame de sangue', data: '2023-01-10', especialidade_id: 'esp2', resumo: 'Função renal', arquivo_path: 'e1/a.pdf' },
    { id: 'e2', nome: 'Exame de sangue', data: '2024-03-05', especialidade_id: 'esp2', resumo: null, arquivo_path: null },
    { id: 'e3', nome: 'Endoscopia digestiva alta', data: '2023-10-11', especialidade_id: 'esp1', resumo: 'Gastrite leve', arquivo_path: null },
  ],
  exame_doenca: [],
  medicoes: [
    { exame_id: 'e1', nome: 'Creatinina', serie: null, valor: 1.37, unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3, casas: 2 },
    { exame_id: 'e2', nome: 'Creatinina', serie: null, valor: 1.5, unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3, casas: 2 },
    { exame_id: 'e1', nome: 'Ácido úrico', serie: null, valor: 9.1, unidade: 'mg/dL', ref_min: 3.8, ref_max: 8.6, casas: 1 },
  ],
  historico: [],
};

let ULTIMO_BACKUP = null;
vi.mock('../src/supabase.js', () => ({ supabase: {}, lerConfig: async () => ULTIMO_BACKUP }));
vi.mock('../src/dados.js', async (orig) => ({ ...(await orig()), carregarTudo: async () => DADOS }));

const { telaPainel } = await import('../src/telas/painel.js');

async function montar(papel = 'medico') {
  document.body.innerHTML = '';
  const raiz = document.createElement('main');
  document.body.append(raiz);
  await telaPainel(raiz, { papel });
  return raiz;
}
const nomesCartoes = (r) => [...r.querySelectorAll('.med .nome')].map((x) => x.textContent);
const laudos = (r) => [...r.querySelectorAll('details summary .nm')].map((x) => x.textContent);
function buscar(r, texto) {
  const i = r.querySelector('input[type=search]');
  i.value = texto;
  i.dispatchEvent(new Event('input'));
}

beforeEach(() => {
  localStorage.clear();
  DADOS.paciente = [];
  Element.prototype.scrollIntoView = () => {};
});

describe('tela do resumo', () => {
  it('mostra cartões em ordem alfabética (padrão) e todos os laudos', async () => {
    const r = await montar();
    expect(nomesCartoes(r)).toEqual(['Ácido úrico', 'Creatinina']);
    expect(laudos(r)).toEqual(['Exame de sangue', 'Endoscopia digestiva alta', 'Exame de sangue']);
  });

  it('busca pelo nome do valor filtra os cartões', async () => {
    const r = await montar();
    buscar(r, 'acido');
    expect(nomesCartoes(r)).toEqual(['Ácido úrico']);
    expect(laudos(r)).toEqual(['Exame de sangue']);
  });

  it('busca pelo nome do exame filtra os laudos', async () => {
    const r = await montar();
    buscar(r, 'endoscopia');
    expect(laudos(r)).toEqual(['Endoscopia digestiva alta']);
    expect(nomesCartoes(r)).toEqual([]);
    expect(r.querySelector('.grade').textContent).toContain('Nenhum resultado para "endoscopia"');
  });

  it('busca pela especialidade', async () => {
    const r = await montar();
    buscar(r, 'gastro');
    expect(laudos(r)).toEqual(['Endoscopia digestiva alta']);
  });

  it('cada quadro tem as linhas de referência mínima e máxima', async () => {
    const r = await montar();
    const quadro = [...r.querySelectorAll('.med')].find((b) => b.querySelector('.nome').textContent === 'Creatinina');
    expect(quadro.querySelectorAll('.spark line.ref-max')).toHaveLength(1);
    expect(quadro.querySelectorAll('.spark line.ref-min')).toHaveLength(1);
  });

  it('limite superior em vermelho e inferior em verde, também na legenda', async () => {
    const r = await montar();
    expect(r.querySelector('.spark line.ref-max').getAttribute('stroke')).toBe('var(--ref-max)');
    expect(r.querySelector('.spark line.ref-min').getAttribute('stroke')).toBe('var(--ref-min)');
    expect(r.querySelectorAll('.legenda-ref .amostra.ref-max')).toHaveLength(1);
    expect(r.querySelectorAll('.legenda-ref .amostra.ref-min')).toHaveLength(1);
  });

  it('o quadro pinta a faixa normal entre as duas linhas', async () => {
    const r = await montar();
    const quadro = [...r.querySelectorAll('.med')].find((b) => b.querySelector('.nome').textContent === 'Creatinina');
    expect(quadro.querySelectorAll('.spark rect.faixa-normal')).toHaveLength(1);
  });

  it('bolinha azul em cada medição e preta na mais recente, no quadro e no gráfico grande', async () => {
    const r = await montar();
    const quadro = [...r.querySelectorAll('.med')].find((b) => b.querySelector('.nome').textContent === 'Creatinina');
    quadro.click();
    for (const svg of [quadro.querySelector('.spark svg'), r.querySelector('.plot svg')]) {
      const fills = [...svg.querySelectorAll('circle')].map((c) => c.getAttribute('fill'));
      expect(fills).toEqual(['var(--ponto)', 'var(--ponto-ultimo)']);
    }
    expect(r.querySelectorAll('.legenda-ref .amostra.ponto-ultimo')).toHaveLength(1);
  });

  it('quadro sem faixa não desenha linha de referência', async () => {
    DADOS.medicoes.push({ exame_id: 'e3', nome: 'Peso', serie: null, valor: 80, unidade: 'kg', ref_min: null, ref_max: null, casas: 0 });
    const r = await montar();
    DADOS.medicoes.pop();
    const quadro = [...r.querySelectorAll('.med')].find((b) => b.querySelector('.nome').textContent === 'Peso');
    expect(quadro.querySelectorAll('.spark line.ref-max, .spark line.ref-min')).toHaveLength(0);
  });

  it('o gráfico grande também tem as duas linhas', async () => {
    const r = await montar();
    expect(r.querySelectorAll('.plot line.ref-max')).toHaveLength(1);
    expect(r.querySelectorAll('.plot line.ref-min')).toHaveLength(1);
  });

  it('mostra a legenda explicando as linhas', async () => {
    const r = await montar();
    const leg = r.querySelector('.legenda-ref');
    expect(leg.textContent).toContain('limite máximo');
    expect(leg.textContent).toContain('limite mínimo');
  });

  it('filtro de situação mostra só os quadros acima da referência', async () => {
    const r = await montar();
    const sel = r.querySelector('select[name=situacao]');
    sel.value = 'acima';
    sel.dispatchEvent(new Event('change'));
    // Creatinina 1,5 (acima de 1,3) e Ácido úrico 9,1 (acima de 8,6)
    expect(nomesCartoes(r).sort()).toEqual(['Creatinina', 'Ácido úrico'].sort());
    expect(laudos(r)).toEqual(['Exame de sangue', 'Exame de sangue']);
  });

  it('filtro de situação "dentro" sem resultados avisa', async () => {
    const r = await montar();
    const sel = r.querySelector('select[name=situacao]');
    sel.value = 'dentro';
    sel.dispatchEvent(new Event('change'));
    expect(nomesCartoes(r)).toEqual([]);
    expect(r.querySelector('.grade').textContent).toContain('Nenhum resultado');
  });

  it('apagar a busca volta tudo', async () => {
    const r = await montar();
    buscar(r, 'endoscopia');
    buscar(r, '');
    expect(laudos(r)).toHaveLength(3);
    expect(nomesCartoes(r)).toHaveLength(2);
  });
});

describe('filtro de período', () => {
  it('opções: 3, 6 e 12 meses e todo o período (padrão)', async () => {
    const r = await montar();
    const sel = [...r.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === '3'));
    expect([...sel.options].map((o) => o.textContent)).toEqual(['Últimos 3 meses', 'Últimos 6 meses', 'Últimos 12 meses', 'Todo o período']);
    expect(sel.value).toBe('0');
  });
});

describe('novidades do resumo', () => {
  it('quadro clicado continua com as bolinhas certas depois de redesenhar', async () => {
    const r = await montar();
    const q = () => [...r.querySelectorAll('.med')].find((b) => b.querySelector('.nome').textContent === 'Creatinina');
    q().click();
    expect([...q().querySelectorAll('circle')].map((c) => c.getAttribute('fill'))).toEqual(['var(--ponto)', 'var(--ponto-ultimo)']);
  });

  it('ordem "mais medições primeiro" pelo seletor', async () => {
    const r = await montar();
    const o = r.querySelector('select[name=ordem]');
    o.value = 'medicoes'; o.dispatchEvent(new Event('change'));
    expect(nomesCartoes(r)).toEqual(['Creatinina', 'Ácido úrico']);
    expect(localStorage.getItem('ordem')).toBe('medicoes');
  });

  it('dados do paciente aparecem no topo, com o aviso', async () => {
    DADOS.paciente = [{ nome: 'Fulano', tipo_sanguineo: 'O+', observacao: 'Aviso fictício' }];
    const r = await montar();
    const c = r.querySelector('.card.paciente');
    expect(c.textContent).toContain('Tipo sanguíneo');
    expect(c.textContent).toContain('O+');
    expect(c.querySelector('.obs').textContent).toBe('Aviso fictício');
  });

  it('médico não vê a caixa de esconder; paciente vê uma por quadro', async () => {
    expect((await montar('medico')).querySelectorAll('.esconder input')).toHaveLength(0);
    expect((await montar('dono')).querySelectorAll('.esconder input')).toHaveLength(2);
  });

  it('quadro escondido some e pode ser mostrado de novo', async () => {
    DADOS.paciente = [{ nome: 'Fulano', quadros_ocultos: ['Creatinina|mg/dL'] }];
    const r = await montar();
    expect(nomesCartoes(r)).toEqual(['Ácido úrico']);
    const ver = r.querySelector('.ver-ocultos');
    expect(ver.textContent).toBe('Mostrar 1 quadro escondido');
    ver.click();
    expect(nomesCartoes(r)).toEqual(['Ácido úrico', 'Creatinina']);
  });
});

describe('lembrete de cópia de segurança', () => {
  it('sem cópia: aparece o aviso com botão', async () => {
    ULTIMO_BACKUP = null;
    const r = await montar('dono');
    expect(r.querySelector('.lembrete-backup').textContent).toMatch(/Você ainda não fez uma cópia de segurança/);
    expect(r.querySelector('.lembrete-backup button')).not.toBeNull();
  });
  it('cópia recente: sem aviso', async () => {
    ULTIMO_BACKUP = new Date().toISOString();
    const r = await montar('dono');
    expect(r.querySelector('.lembrete-backup')).toBeNull();
    ULTIMO_BACKUP = null;
  });
  it('cópia antiga: diz há quantos dias', async () => {
    ULTIMO_BACKUP = new Date(Date.now() - 40 * 86_400_000).toISOString();
    const r = await montar('dono');
    expect(r.querySelector('.lembrete-backup').textContent).toMatch(/há 40 dias/);
    ULTIMO_BACKUP = null;
  });
});
