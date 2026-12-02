import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import * as app from '../src/supabase.js';

let n = 0;
beforeEach(async () => { await app.iniciar(`sessao-${++n}`); });

describe('ciclo do app', () => {
  it('primeira abertura é "novo"', async () => {
    expect(await app.sessaoAtual()).toEqual({ novo: true });
  });

  it('começar sem senha abre direto e guarda o nome', async () => {
    await app.comecar({ nome: 'Fulana de Tal' });
    expect(await app.sessaoAtual()).toMatchObject({ aberto: true, papel: 'dono' });
    expect((await app.supabase.from('paciente').select('nome').maybeSingle()).data.nome).toBe('Fulana de Tal');
    app.trancar();
    expect(await app.sessaoAtual()).toMatchObject({ aberto: true });
  });

  it('começar com senha: trancado depois de reabrir; senha errada não abre', async () => {
    await app.comecar({ nome: 'Fulana', senha: 'uma senha bem longa' });
    expect(await app.temSenha()).toBe(true);
    app.trancar();
    expect(await app.sessaoAtual()).toEqual({ bloqueado: true });
    expect(await app.desbloquear('errada')).toBe(false);
    expect(await app.sessaoAtual()).toEqual({ bloqueado: true });
    expect(await app.desbloquear('uma senha bem longa')).toBe(true);
    expect((await app.supabase.from('paciente').select('nome').maybeSingle()).data.nome).toBe('Fulana');
  });

  it('ligar, trocar e tirar a senha depois', async () => {
    await app.comecar({ nome: 'F' });
    await app.ativarSenha('primeira senha longa');
    app.trancar();
    expect(await app.desbloquear('primeira senha longa')).toBe(true);
    await expect(app.mudarSenha('senha atual errada', 'segunda senha longa')).rejects.toThrow(/senha atual/i);
    await app.mudarSenha('primeira senha longa', 'segunda senha longa');
    app.trancar();
    expect(await app.desbloquear('primeira senha longa')).toBe(false);
    expect(await app.desbloquear('segunda senha longa')).toBe(true);
    await expect(app.removerSenha('primeira senha longa')).rejects.toThrow(/senha atual/i);
    await app.removerSenha('segunda senha longa');
    app.trancar();
    expect(await app.sessaoAtual()).toMatchObject({ aberto: true });
    expect((await app.supabase.from('paciente').select('nome').maybeSingle()).data.nome).toBe('F');
  });

  it('começar com os dados básicos guarda tudo no paciente', async () => {
    await app.comecar({ dados: { nome: 'Fulana', nascimento: '1980-01-02', sexo: 'feminino', altura_cm: 165, peso_kg: 60.5, tipo_sanguineo: 'O+' } });
    const { data } = await app.supabase.from('paciente').select('*').maybeSingle();
    expect(data).toMatchObject({ nome: 'Fulana', nascimento: '1980-01-02', altura_cm: 165, peso_kg: 60.5, tipo_sanguineo: 'O+' });
  });

  it('config simples: grava e lê', async () => {
    await app.gravarConfig('ultimo_backup', '2026-12-01T10:00:00Z');
    expect(await app.lerConfig('ultimo_backup')).toBe('2026-12-01T10:00:00Z');
    expect(await app.lerConfig('nada')).toBeNull();
  });
});
