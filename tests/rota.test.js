import { describe, it, expect } from 'vitest';
import { destino } from '../src/rota.js';

describe('destino', () => {
  const aberto = { aberto: true };
  it('primeira abertura vai para o começo', () => expect(destino({ novo: true }, '#/painel')).toBe('#/comecar'));
  it('com senha e trancado vai para o desbloqueio', () => expect(destino({ bloqueado: true }, '#/cadastro')).toBe('#/desbloquear'));
  it('aberto abre o cadastro', () => expect(destino(aberto, '#/cadastro')).toBe('#/cadastro'));
  it('aberto abre a impressão', () => expect(destino(aberto, '#/imprimir')).toBe('#/imprimir'));
  it('aberto abre as configurações', () => expect(destino(aberto, '#/configuracoes')).toBe('#/configuracoes'));
  it('acessos de médicos não existe mais', () => expect(destino(aberto, '#/acessos')).toBe('#/painel'));
  it('aberto no desbloqueio vai para o painel', () => expect(destino(aberto, '#/desbloquear')).toBe('#/painel'));
  it('endereço desconhecido vai para o painel', () => expect(destino(aberto, '#/xyz')).toBe('#/painel'));
  it('estado vazio trata como trancado', () => expect(destino(null, '#/painel')).toBe('#/desbloquear'));
});
