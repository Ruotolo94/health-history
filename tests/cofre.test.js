import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { abrirBanco, criarCliente } from '../src/banco/local.js';
import { criarCofre, conferirSenha, ligarSenha, trocarSenha, tirarSenha, lerConfigCofre } from '../src/banco/cofre.js';

let n = 0;
let db;
beforeEach(async () => { db = await abrirBanco(`cofre-${++n}`); });

// Tudo o que está gravado, como texto, para procurar vazamentos.
async function bruto() {
  const partes = [];
  for (const loja of db.objectStoreNames) {
    const vals = await new Promise((ok) => { const r = db.transaction([loja]).objectStore(loja).getAll(); r.onsuccess = () => ok(r.result); });
    for (const v of vals) {
      partes.push(JSON.stringify(v));
      const visitar = (x) => {
        if (x instanceof ArrayBuffer || ArrayBuffer.isView(x)) partes.push(new TextDecoder().decode(x));
        else if (x && typeof x === 'object') Object.values(x).forEach(visitar);
      };
      visitar(v);
    }
  }
  return partes.join('\n');
}

const pdf = () => new Blob([new TextEncoder().encode('%PDF laudo legivel')], { type: 'application/pdf' });

describe('cofre', () => {
  it('cifra e decifra um valor', async () => {
    const c = await criarCofre('senha boa');
    const p = await c.cifrar({ nome: 'Creatinina' });
    expect(JSON.stringify(p)).not.toContain('Creatinina');
    expect(await c.decifrar(p)).toEqual({ nome: 'Creatinina' });
  });

  it('senha certa abre; senha errada devolve null e não muda nada', async () => {
    await criarCliente(db).from('exames').insert({ nome: 'Creatinina', data: '2024-01-01' });
    await ligarSenha(db, 'certa');
    const antes = await bruto();
    expect(await conferirSenha('errada', await lerConfigCofre(db))).toBeNull();
    expect(await bruto()).toBe(antes);
    const cofre = await conferirSenha('certa', await lerConfigCofre(db));
    expect(cofre).not.toBeNull();
    const { data } = await criarCliente(db, cofre).from('exames').select('*');
    expect(data[0].nome).toBe('Creatinina');
  });

  it('com senha, nada legível fica gravado (dados e laudo)', async () => {
    const cofre = await ligarSenha(db, 'certa');
    const c = criarCliente(db, cofre);
    await c.from('medicoes').insert({ exame_id: 'e', nome: 'Creatinina', valor: 1.2, unidade: 'mg/dL' });
    await c.storage.from('laudos').upload('e/l.pdf', pdf());
    const tudo = await bruto();
    expect(tudo).not.toContain('Creatinina');
    expect(tudo).not.toContain('laudo legivel');
    const { data } = await c.storage.from('laudos').download('e/l.pdf');
    expect(await data.text()).toBe('%PDF laudo legivel');
    expect(data.type).toBe('application/pdf');
  });

  it('ligar a senha cifra o que já existia, inclusive laudos', async () => {
    const c = criarCliente(db);
    await c.from('alergias').insert({ nome: 'Creatinina' });
    await c.storage.from('laudos').upload('e/l.pdf', pdf());
    expect(await bruto()).toContain('Creatinina');
    await ligarSenha(db, 'nova');
    const tudo = await bruto();
    expect(tudo).not.toContain('Creatinina');
    expect(tudo).not.toContain('laudo legivel');
  });

  it('trocar a senha: a antiga deixa de abrir e os dados continuam', async () => {
    const velho = await ligarSenha(db, 'antiga');
    await criarCliente(db, velho).from('alergias').insert({ nome: 'Pó' });
    await trocarSenha(db, velho, 'nova');
    expect(await conferirSenha('antiga', await lerConfigCofre(db))).toBeNull();
    const novo = await conferirSenha('nova', await lerConfigCofre(db));
    expect((await criarCliente(db, novo).from('alergias').select('*')).data[0].nome).toBe('Pó');
  });

  it('tirar a senha deixa os dados abertos e sem config de cofre', async () => {
    const cofre = await ligarSenha(db, 'x');
    await criarCliente(db, cofre).from('alergias').insert({ nome: 'Pó' });
    await tirarSenha(db, cofre);
    expect(await lerConfigCofre(db)).toBeNull();
    expect((await criarCliente(db).from('alergias').select('*')).data[0].nome).toBe('Pó');
  });

  it('senha vazia é recusada', async () => {
    await expect(ligarSenha(db, '')).rejects.toThrow(/senha/i);
  });
});
