# Como usar

## As três abas

- **Resumo:** o que o médico precisa ver. Alergias, doenças, remédios, histórico e um gráfico para cada exame que você acompanha. Também tem o botão **Gerar PDF para o médico**.
- **Editar prontuário:** onde você cadastra e corrige tudo.
- **Configurações:** seus dados (nome, foto, tipo sanguíneo, contato de emergência), cópia de segurança, senha e aparência.

## Primeira abertura

A tela de boas-vindas pede seu nome e os dados básicos (nascimento, sexo, altura, peso, tipo sanguíneo) e pergunta se você quer senha. Só o nome é obrigatório; o resto dá para completar depois em **Configurações**. No alto dessa tela dá para escolher o idioma (português ou inglês). Depois, o **Resumo** mostra um passo a passo até o prontuário ter dados.

## Ordem sugerida para começar

1. **Médicos:** cada especialidade que você consulta e o nome do médico.
2. **Doenças e diagnósticos**, ligando cada uma ao médico que acompanha.
3. **Remédios**, com dose e frequência. Deixe a data de fim vazia enquanto estiver tomando.
4. **Alergias**.
5. **Exames e medições:** o exame (data, nome, laudo) e, dentro dele, os valores que você quer ver no gráfico.
6. **Histórico:** cirurgias, internações, idas ao pronto-socorro e doenças na família.

## Valores dos exames

Copie do laudo cada valor que quer acompanhar: o nome (ex.: Creatinina), o resultado, a unidade (ex.: mg/dL) e a **faixa de referência do próprio laudo**. Use vírgula nos decimais (`1,37`).

Quando a medida tem duas partes, como a pressão, cadastre as duas com o mesmo nome e preencha **Parte** (`Sistólica` e `Diastólica`).

O app compara o número com a faixa que você digitou e mostra "acima", "abaixo" ou "dentro da referência". Ele **não interpreta** o resultado; quem interpreta é o médico.

- **Faixa lembrada:** quando você digita uma medição que já apareceu antes (ex.: Creatinina), a unidade e a faixa de referência do último exame vêm preenchidas. Só mude se o laudo novo trouxer outra faixa.
- **Nome do exame sugerido:** ao cadastrar um exame, os nomes que você já usou aparecem como sugestão.
- **Corrigir um valor:** em cada valor há **Editar** e **Apagar**.

## Ler os valores do laudo em PDF

Se o exame tem um laudo em PDF gerado pelo laboratório, o app lê o texto do PDF **no próprio aparelho** e sugere os valores (nome, resultado, unidade e faixa). Isso acontece sozinho logo depois de salvar um exame com PDF novo, e também pelo botão **Ler valores do PDF do laudo**.

Confira cada sugestão com o laudo, desmarque o que não quiser e clique em **Incluir marcados**. Foto ou PDF escaneado não têm texto: nesses casos, digite os valores.

## O laudo de cada exame

No formulário do exame aparece **Laudo anexado: nome-do-arquivo**, com **Abrir**, **Baixar** e **Remover laudo**. No Resumo, cada exame mostra **Abrir laudo** e **Baixar laudo**, ou avisa **Sem laudo anexado**. No celular, se o laudo não abrir, use **Baixar**.

## Importar de uma planilha

Em **Editar prontuário → Exames e medições → Importar resultados de uma planilha**:

1. Clique em **Baixar modelo de planilha**.
2. Abra no Excel, LibreOffice ou Google Planilhas.
3. Troque os exemplos pelos seus resultados, **uma linha por valor**.
4. Salve como **CSV** (no Excel: *Salvar como → CSV (separado por vírgulas ou ponto e vírgula)*).
5. Escolha o arquivo no app. Ele mostra quantos exames e valores vai gravar; confira e clique em **Importar**.

### Colunas

| Coluna | O que vai | Exemplo |
|---|---|---|
| `data` | Data do exame, `dd/mm/aaaa` ou `aaaa-mm-dd` | `10/01/2024` |
| `exame` | Nome do exame (linhas com a mesma data e o mesmo exame viram um exame só) | `Exame de sangue` |
| `medicao` | O que foi medido | `Creatinina` |
| `serie` | Só se a medida tiver duas partes; senão, vazio | `Sistólica` |
| `valor` | O resultado, com vírgula | `0,95` |
| `unidade` | Unidade do laudo | `mg/dL` |
| `ref_min` | Início da faixa de referência (pode ficar vazio) | `0,70` |
| `ref_max` | Fim da faixa de referência (pode ficar vazio) | `1,30` |

Se houver erro, o app diz a **linha da planilha** e o motivo, e não grava nada. Importar a mesma planilha duas vezes não duplica os valores.

## Laudos (PDF ou foto)

- **Um por vez:** ao cadastrar ou editar o exame, escolha o arquivo.
- **Vários de uma vez:** **Anexar laudos (PDF ou foto) a exames já cadastrados**. Escolha os arquivos; o app sugere o exame de cada um pela data no começo do nome do arquivo (`2024-03-05-hemograma.pdf` ou `2024-03-05 - Hemograma.pdf`). Confira as sugestões e clique em **Anexar laudos**.

Formatos: PDF, JPG ou PNG, até **10 MB** cada. Se o aparelho ficar sem espaço, o app avisa e nada do que já estava salvo é perdido.

## PDF para o médico

No **Resumo**, clique em **Gerar PDF para o médico**. Abre uma página limpa com seus dados, alergias, doenças, remédios, o último resultado de cada exame com a faixa e a lista de exames. Na janela de impressão, escolha **Salvar como PDF** (ou mande imprimir).

## Cópia de segurança

- **Baixar:** **Configurações → Baixar cópia de tudo**. Sai um arquivo `health-history-backup-AAAA-MM-DD.zip` com todos os dados e laudos.
- **Restaurar:** **Configurações → Restaurar de uma cópia (.zip)**. O que está na cópia volta; nada que já existe é apagado.
- **Outro aparelho:** baixe a cópia num, instale o app no outro e restaure.
- O app lembra você quando a última cópia passar de **30 dias**.
- O arquivo **não tem senha** (para servir mesmo se você esquecer a senha). Guarde em lugar seguro.

## Senha

Em **Configurações → Proteção** você pode ligar, trocar ou tirar a senha. Com senha:

- os dados e laudos ficam trancados (criptografados) no aparelho;
- o app pede a senha ao abrir e tranca sozinho depois de 90 minutos sem uso;
- **se esquecer a senha, os dados não podem ser abertos.** Restaure uma cópia.
