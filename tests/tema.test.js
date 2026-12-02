// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { temaEfetivo, escolha, aplicarPreferencias, salvarEscolha } from '../src/tema.js';
import { destino } from '../src/rota.js';

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1">';
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
});

describe('tema claro/escuro', () => {
  it('automático segue o aparelho', () => {
    expect(temaEfetivo('auto', true)).toBe('escuro');
    expect(temaEfetivo('auto', false)).toBe('claro');
  });
  it('a escolha vale mais que o aparelho', () => {
    expect(temaEfetivo('claro', true)).toBe('claro');
    expect(temaEfetivo('escuro', false)).toBe('escuro');
  });
  it('valor salvo estranho vira automático', () => {
    localStorage.setItem('tema', 'azul');
    expect(escolha('tema')).toBe('auto');
  });
  it('salvar aplica na página', () => {
    salvarEscolha('tema', 'escuro');
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(escolha('tema')).toBe('escuro');
  });
});

describe('tela celular/computador', () => {
  const vp = () => document.querySelector('meta[name=viewport]').content;
  it('automático usa a largura do aparelho', () => {
    aplicarPreferencias();
    expect(document.documentElement.dataset.tela).toBe('auto');
    expect(vp()).toBe('width=device-width, initial-scale=1');
  });
  it('computador mostra a versão larga mesmo no celular', () => {
    salvarEscolha('tela', 'computador');
    expect(vp()).toBe('width=1200');
  });
  it('celular estreita a página', () => {
    salvarEscolha('tela', 'celular');
    expect(document.documentElement.dataset.tela).toBe('celular');
    expect(vp()).toBe('width=device-width, initial-scale=1');
  });
});

describe('rota de configurações', () => {
  it('médico e dono abrem', () => {
    expect(destino({ papel: 'medico' }, '#/configuracoes')).toBe('#/configuracoes');
    expect(destino({ papel: 'dono', aal: 'aal2' }, '#/configuracoes')).toBe('#/configuracoes');
  });
});
