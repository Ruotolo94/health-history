# Privacidade e segurança

## Onde ficam os dados

Tudo o que você cadastra, inclusive os laudos, fica no **banco do próprio navegador** (IndexedDB), dentro do seu aparelho. O app não tem servidor, não tem conta e não envia nada para a internet.

O endereço do app (GitHub Pages) só entrega os arquivos do programa. Depois de instalado, o app funciona sem internet.

## O que o app não faz

- Não envia seus dados para nenhum lugar.
- Não usa análise de uso, anúncios, fontes ou scripts de terceiros.
- Não interpreta exames nem dá diagnóstico.

A página tem uma política de segurança (CSP) que proíbe o navegador de carregar qualquer coisa de fora do próprio endereço do app.

## Senha opcional

Com a senha ligada, cada registro e cada laudo é criptografado com **AES-GCM de 256 bits**. A chave vem da sua senha por **PBKDF2-SHA256 com 310.000 repetições** e um "sal" aleatório. A senha **nunca é gravada**; o app guarda só um teste cifrado para saber se a senha digitada está certa.

Consequência: **ninguém consegue abrir os dados sem a senha**, nem você. Se esquecer, restaure uma cópia de segurança.

Sem senha, qualquer pessoa que use o seu aparelho e o seu navegador consegue abrir o app e ver os dados.

## Riscos que dependem de você

- **Apagar os dados do navegador** (limpar histórico com "dados de sites" ou "cookies e dados") apaga o prontuário. Faça cópias.
- **Perder ou formatar o aparelho** sem cópia apaga o prontuário.
- **A cópia `.zip` não tem senha.** Quem tiver o arquivo vê tudo. Guarde em lugar seguro (pen drive guardado, pasta protegida, nuvem com senha forte e verificação em duas etapas).
- **PDF para o médico:** depois de gerado, o arquivo é seu; envie só para quem você quer.
- **Aparelho compartilhado:** ligue a senha.

## Limites do navegador

- O navegador pode pedir espaço; o app pede para os dados serem "persistentes", e a maioria dos navegadores atende para apps instalados.
- No iPhone, o Safari pode apagar dados de sites sem uso por muito tempo. Instale na Tela de Início e faça cópias.

## Aviso

O Health History **não é um dispositivo médico** e não substitui a avaliação de um profissional de saúde. As informações são as que você digitou; confira sempre os laudos originais.

## Encontrou um problema de segurança?

Veja [SECURITY.md](../SECURITY.md).
