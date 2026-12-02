import { describe, it, expect } from 'vitest';
import { procurar } from '../scripts/conferir-privacidade.mjs';

describe('procurar', () => {
  const termos = ['fulano', 'empresa-x'];
  it('acha termo da lista, sem diferença de maiúsculas', () => {
    expect(procurar(['nada', 'oi FULANO aqui'], termos)).toEqual([{ linha: 2, termo: 'fulano' }]);
  });
  it('sem achados devolve vazio', () => expect(procurar(['nada aqui'], termos)).toEqual([]));
  it('acha e-mail real, mas não exemplos nem noreply', () => {
    expect(procurar(['fale com ana@gmail.com'], [])).toHaveLength(1);
    expect(procurar(['ana@exemplo.com.br', 'x@example.com', '1+a@users.noreply.github.com', 'dra.ana@clinica.invalid'], [])).toEqual([]);
  });
  it('acha pasta de usuário do Windows', () => {
    expect(procurar(['C:\\Users\\maria\\Docs'], [])[0].termo).toBe('pasta de usuário');
    expect(procurar(['C:/Users/maria/Docs'], [])).toHaveLength(1);
  });
  it('acha endereço de projeto Supabase e token JWT', () => {
    expect(procurar(['https://abcdefghijklmnopqrst.supabase.co'], [])).toHaveLength(1);
    expect(procurar(['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.abc'], [])).toHaveLength(1);
  });
  it('trecho permitido não conta', () => {
    expect(procurar(['veja fulano99.github.io/app'], ['fulano'], ['fulano99.github.io'])).toEqual([]);
  });
});
