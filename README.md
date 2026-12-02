# Health History

**[English](#english) · [Português](#português)**

---

## English

Your personal health record: conditions, medications, allergies, history and lab results with charts, in an app that stays **only on your device**. No account, no server, no cost. Made to show any doctor instead of repeating everything at every appointment.

**Open the app:** https://ruotolo94.github.io/health-history/

Source available for **personal, non-commercial use** ([PolyForm Noncommercial 1.0.0](LICENSE)). The app is available in **English (US)** and **Portuguese (Brazil)**.

### What it does

- **Summary** with allergies, active conditions, current medications and history.
- **Charts** for each lab result over time, with the reference range from the report and a flag when a result is outside it.
- **Search** and filters by period, specialty and status.
- **Reports (PDF or photo)** stored with each exam, ready to open or download.
- **Reads values from PDF reports** on the device: the app suggests the values and you confirm before saving.
- **Remembers reference ranges**: when a measurement shows up again, the unit and range are filled in for you. Exam names you already used are suggested.
- **PDF for your doctor**: a clean summary to print or send.
- **Works offline** once installed.
- **Optional password** that locks (encrypts) the data on the device.
- **Backup** in a `.zip` file, also used to move everything to another device.

### Install (under 2 minutes)

| Device | How |
|---|---|
| **Android** | Open the link in **Chrome** → menu **⋮** → **Install app** (or "Add to Home screen"). |
| **Windows** | Open in **Chrome** or **Edge** → install icon in the address bar (a monitor with an arrow) → **Install**. |
| **Linux** | Open in **Chrome** or **Chromium** → install icon in the address bar → **Install**. |
| **iPhone/iPad** | Open in **Safari** → **Share** → **Add to Home Screen**. Works with Safari's limitations. |

The language is picked from your device; you can change it on the welcome screen or in **Settings → Appearance → Language**.

### Adding your data

1. **First screen:** your name and basic information (birth date, sex, height, weight, blood type). Only the name is required.
2. **On screen:** the **Edit record** tab. Start with doctors, then conditions, medications and allergies. Exams can come later.
3. **Exams:** add the exam (name, date, report). After saving, add the values below it, type them in or use **Read values from the PDF report**. Each value can be edited later.
4. **Spreadsheet:** **Edit record → Exams and measurements → Import results from a spreadsheet**. Download the template (`exams-template.csv`: columns `date,exam,measurement,part,value,unit,ref_min,ref_max`, dates `YYYY-MM-DD`, decimal point), fill it in and import. The app shows a summary before saving.
5. **Several reports at once:** **Attach reports to existing exams**. Files whose name starts with the date (`2024-03-05-blood-test.pdf`) are matched to the right exam.

### Read this first

- **This is not a medical device.** The app only organizes what you enter and compares numbers with the range from the report itself. It does not interpret results, diagnose or replace your doctor.
- **Your data stays only on this device.** Nothing is sent to the internet. If you **clear the browser data**, uninstall the app or lose the device **without a backup**, everything is lost.
- **Make backups.** **Settings → Download a full backup**. The app reminds you every 30 days. Keep the file off the device, somewhere safe: it has **no password**.
- **Forgot the password?** Locked data cannot be opened. The way out is restoring a backup.
- Each person is responsible for their own data and backups.

### Planned

- **Sync with your own Google Drive** (optional, step 2): automatic backup to your own account, for those who want it.

### Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # opens at http://localhost:5173
npm test         # automated tests
npm run build    # final version in dist/
```

### License

[PolyForm Noncommercial 1.0.0](LICENSE): personal use, study and changes are free; **commercial use is not allowed**. That is why we say "source available for non-commercial use" and not "open source" in the official sense.

---

## Português

Seu prontuário pessoal: doenças, remédios, alergias, histórico e exames com gráficos, num app que fica **só no seu aparelho**. Sem conta, sem servidor, sem custo. Feito para mostrar a qualquer médico em vez de repetir tudo a cada consulta.

**Abrir o app:** https://ruotolo94.github.io/health-history/

Código aberto para **uso pessoal e não comercial** (licença [PolyForm Noncommercial 1.0.0](LICENSE)). O app está em **português (Brasil)** e **inglês (EUA)**.

### O que ele faz

- **Resumo** com alergias, doenças em acompanhamento, remédios em uso e histórico.
- **Gráficos** de cada exame ao longo do tempo, com a faixa de referência do laudo e o aviso de quando o resultado está fora dela.
- **Busca** e filtros por período, especialidade e situação.
- **Laudos em PDF ou foto** guardados junto de cada exame, para abrir ou baixar.
- **Lê os valores do laudo em PDF** no próprio aparelho: o app sugere os valores e você confere antes de gravar.
- **Lembra a faixa de referência**: quando uma medição aparece de novo, a unidade e a faixa já vêm preenchidas. Nomes de exames já usados são sugeridos.
- **PDF para o médico**: um resumo limpo para imprimir ou enviar.
- **Funciona sem internet** depois de instalado.
- **Senha opcional**, que tranca (criptografa) os dados no aparelho.
- **Cópia de segurança** em um arquivo `.zip`, que também serve para passar tudo para outro aparelho.

### Instalar (menos de 2 minutos)

| Aparelho | Como |
|---|---|
| **Android** | Abra o endereço no **Chrome** → menu **⋮** → **Instalar app** (ou "Adicionar à tela inicial"). |
| **Windows** | Abra no **Chrome** ou **Edge** → ícone de instalar na barra de endereço (um monitor com seta) → **Instalar**. |
| **Linux** | Abra no **Chrome** ou **Chromium** → ícone de instalar na barra de endereço → **Instalar**. |
| **iPhone/iPad** | Abra no **Safari** → **Compartilhar** → **Adicionar à Tela de Início**. Funciona com limitações do Safari. |

O idioma vem do aparelho; dá para trocar na tela de boas-vindas ou em **Configurações → Aparência → Idioma**. Passo a passo com detalhes: [docs/como-instalar.md](docs/como-instalar.md).

### Colocar seus dados

1. **Primeira tela:** seu nome e dados básicos (nascimento, sexo, altura, peso, tipo sanguíneo). Só o nome é obrigatório.
2. **Pela tela:** aba **Editar prontuário**. Comece pelos médicos, depois doenças, remédios e alergias. Os exames podem vir depois.
3. **Exames:** cadastre o exame (nome, data, laudo). Depois de salvar, inclua os valores embaixo, digitando ou com **Ler valores do PDF do laudo**. Cada valor pode ser corrigido depois.
4. **Por planilha:** **Editar prontuário → Exames e medições → Importar resultados de uma planilha**. Baixe o modelo, troque os exemplos pelos seus resultados e importe. O app mostra o resumo antes de gravar.
5. **Vários laudos de uma vez:** **Anexar laudos a exames já cadastrados**. Se o nome do arquivo começar pela data (`2024-03-05-hemograma.pdf`), ele já vai para o exame certo.

Detalhes e o formato da planilha: [docs/como-usar.md](docs/como-usar.md).

### Leia antes de usar

- **Não é um dispositivo médico.** O app só organiza o que você digita e compara números com a faixa do próprio laudo. Ele não interpreta resultados, não dá diagnóstico e não substitui o médico.
- **Seus dados ficam só neste aparelho.** Nada é enviado para a internet. Por isso, se você **apagar os dados do navegador**, desinstalar o app ou perder o aparelho **sem ter uma cópia**, perde tudo.
- **Faça cópias.** Em **Configurações → Baixar cópia de tudo**. O app lembra você a cada 30 dias. Guarde o arquivo fora do aparelho, em lugar seguro: ele **não tem senha**.
- **Esqueceu a senha?** Os dados trancados não podem ser abertos. A saída é restaurar uma cópia.
- Cada pessoa é responsável pelos próprios dados e cópias.

Mais sobre privacidade e segurança: [docs/privacidade-e-seguranca.md](docs/privacidade-e-seguranca.md).

### Planejado

- **Sincronizar com o seu Google Drive** (opcional, etapa 2): cópia automática na sua própria conta, para quem quiser.

### Para quem quer rodar no próprio computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes automáticos
npm run build    # gera a versão final em dist/
```

### Licença

[PolyForm Noncommercial 1.0.0](LICENSE): uso pessoal, estudo e modificação livres; **uso comercial não é permitido**. Por isso dizemos "código aberto para uso não comercial", e não "open source" no sentido oficial do termo.
