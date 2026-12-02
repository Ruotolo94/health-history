import { describe, it, expect } from 'vitest';
import { destino } from '../src/rota.js';

describe('destino', () => {
  it('sem sessão vai para a entrada', () => expect(destino({ sessao: null }, '#/painel')).toBe('#/entrar'));
  it('médico não abre o cadastro', () => expect(destino({ papel: 'medico' }, '#/cadastro')).toBe('#/painel'));
  it('médico não abre os acessos', () => expect(destino({ papel: 'medico' }, '#/acessos')).toBe('#/painel'));
  it('dono sem segunda etapa volta para a entrada', () => expect(destino({ papel: 'dono', aal: 'aal1' }, '#/cadastro')).toBe('#/entrar'));
  it('dono sem segunda etapa não vê o painel', () => expect(destino({ papel: 'dono', aal: 'aal1' }, '#/painel')).toBe('#/entrar'));
  it('dono completo abre o cadastro', () => expect(destino({ papel: 'dono', aal: 'aal2' }, '#/cadastro')).toBe('#/cadastro'));
  it('logado na entrada vai para o painel', () => expect(destino({ papel: 'medico' }, '#/entrar')).toBe('#/painel'));
  it('endereço desconhecido vai para o painel', () => expect(destino({ papel: 'medico' }, '#/xyz')).toBe('#/painel'));
});
