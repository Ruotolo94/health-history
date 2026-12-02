# Health History

Seu prontuário pessoal: doenças, remédios, alergias, histórico e exames com gráficos, num app que fica **só no seu aparelho**. Sem conta, sem servidor, sem custo. Feito para mostrar a qualquer médico em vez de repetir tudo a cada consulta.

**Abrir o app:** https://ruotolo94.github.io/health-history/

Código aberto para **uso pessoal e não comercial** (licença [PolyForm Noncommercial 1.0.0](LICENSE)).

---

## O que ele faz

- **Resumo** com alergias, doenças em acompanhamento, remédios em uso e histórico.
- **Gráficos** de cada exame ao longo do tempo, com a faixa de referência do laudo e o aviso de quando o resultado está fora dela.
- **Busca** e filtros por período, especialidade e situação.
- **Laudos em PDF ou foto** guardados junto de cada exame.
- **PDF para o médico**: um resumo limpo para imprimir ou enviar.
- **Funciona sem internet** depois de instalado.
- **Senha opcional**, que tranca (criptografa) os dados no aparelho.
- **Cópia de segurança** em um arquivo `.zip`, que também serve para passar tudo para outro aparelho.

## Instalar (menos de 2 minutos)

| Aparelho | Como |
|---|---|
| **Android** | Abra o endereço no **Chrome** → menu **⋮** → **Instalar app** (ou "Adicionar à tela inicial"). |
| **Windows** | Abra no **Chrome** ou **Edge** → ícone de instalar na barra de endereço (um monitor com seta) → **Instalar**. |
| **Linux** | Abra no **Chrome** ou **Chromium** → ícone de instalar na barra de endereço → **Instalar**. |
| **iPhone/iPad** | Abra no **Safari** → **Compartilhar** → **Adicionar à Tela de Início**. Funciona com limitações do Safari. |

O app aparece como um programa comum, com ícone próprio. Passo a passo com detalhes: [docs/como-instalar.md](docs/como-instalar.md).

## Colocar seus dados

1. **Pela tela:** aba **Editar prontuário**. Comece pelos médicos, depois doenças, remédios e alergias. Os exames podem vir depois.
2. **Por planilha:** em **Editar prontuário → Exames e medições → Importar resultados de uma planilha**. Baixe o modelo, troque os exemplos pelos seus resultados e importe. O app mostra o resumo antes de gravar.
3. **Laudos em PDF ou foto:** um a um, ao cadastrar o exame, ou vários de uma vez em **Anexar vários laudos de uma vez**. Se o nome do arquivo começar pela data (`2024-03-05-hemograma.pdf`), ele já vai para o exame certo.

Detalhes e o formato da planilha: [docs/como-usar.md](docs/como-usar.md).

## Leia antes de usar

- **Não é um dispositivo médico.** O app só organiza o que você digita e compara números com a faixa do próprio laudo. Ele não interpreta resultados, não dá diagnóstico e não substitui o médico.
- **Seus dados ficam só neste aparelho.** Nada é enviado para a internet. Por isso, se você **apagar os dados do navegador**, desinstalar o app ou perder o aparelho **sem ter uma cópia**, perde tudo.
- **Faça cópias.** Em **Configurações → Baixar cópia de tudo**. O app lembra você a cada 30 dias. Guarde o arquivo fora do aparelho, em lugar seguro: ele **não tem senha**.
- **Esqueceu a senha?** Os dados trancados não podem ser abertos. A saída é restaurar uma cópia.
- Cada pessoa é responsável pelos próprios dados e cópias.

Mais sobre privacidade e segurança: [docs/privacidade-e-seguranca.md](docs/privacidade-e-seguranca.md).

## Planejado

- **Sincronizar com o seu Google Drive** (opcional, etapa 2): cópia automática na sua própria conta, para quem quiser.

## Para quem quer rodar no próprio computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes automáticos
npm run build    # gera a versão final em dist/
```

## Licença

[PolyForm Noncommercial 1.0.0](LICENSE): uso pessoal, estudo e modificação livres; **uso comercial não é permitido**. Por isso dizemos "código aberto para uso não comercial", e não "open source" no sentido oficial do termo.

---

## English summary

**Health History** is a personal health record (conditions, medications, allergies, history, lab results with charts, PDF reports) that runs as an installable web app and keeps **all data on your own device** (IndexedDB). No account, no server, works offline. An optional password encrypts the data (AES-GCM). Export/import a `.zip` backup; print a clean summary for your doctor. The interface is in Brazilian Portuguese.

Open it at https://ruotolo94.github.io/health-history/ and install it from Chrome/Edge (Android, Windows, Linux) or Safari (iOS). Not a medical device. Source available for **non-commercial use only** under the [PolyForm Noncommercial License 1.0.0](LICENSE).
