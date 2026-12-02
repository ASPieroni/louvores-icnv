# Louvores ICNV — pacote web para iPad 2 / iOS 9.3.x

Esta pasta é uma cópia experimental e independente do app, preparada para publicação em **GitHub Pages** e teste no Safari do iPad 2. Não altera o HTML original nem o projeto Android.

## Limite importante do iOS 9

No iOS 9, o Safari **não oferece Service Workers** e não instala PWAs no sentido moderno. Neste iPad, o uso é uma página web adicionada à Tela de Início pelo Safari. O `manifest.webmanifest` e o `sw.js` estão incluídos para navegadores modernos; eles não tornam o iOS 9 offline nem ativam uma instalação moderna nesse aparelho.

A página guarda catálogo, preferências e anotações no armazenamento local do Safari. PDFs usam IndexedDB. Também incluí uma adaptação do controle remoto Firebase usado no Android: ela compartilha o louvor aberto e a transposição pela sala `ICNV2027`, mas **não sincroniza catálogo, favoritos, anotações ou PDFs** entre os aparelhos.

## Publicar no GitHub Pages

1. Crie ou abra um repositório no GitHub.
2. Envie **o conteúdo desta pasta** para a raiz do repositório, preservando as pastas `icons/` e `pdfjs/`.
3. No repositório, abra **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**, selecione a branch principal (normalmente `main`) e a pasta `/ (root)`; salve.
5. Aguarde o GitHub Pages publicar. Abra o endereço HTTPS informado pelo GitHub no Safari do iPad.
6. No iPad, no Safari, toque em **Compartilhar → Adicionar à Tela de Início**. Se não aparecer de imediato, role as ações do menu Compartilhar.

Não abra a página como arquivo local (`file://`): use o endereço HTTPS do GitHub Pages. A publicação inicial precisa de internet.

## Controle remoto pelo Firebase

O pacote inclui Firebase Web SDK 8.10.1 (build global/compatível), polyfills para navegadores antigos e `firebase-sync-compat.js`, que usa o mesmo caminho `rooms/ICNV2027` do script Android. Para o controle funcionar, o projeto Firebase precisa aceitar login anônimo e as regras do Realtime Database devem permitir as operações necessárias a esse usuário autenticado. O pacote não altera nem publica regras do banco.

No app, abra **Controle remoto / Sincronização**. No aparelho que vai comandar, toque **Iniciar controle (mestre)**; no outro, toque **Conectar ao mestre**. Ambos precisam estar online e usar a mesma configuração Firebase e o mesmo projeto. O APK Android existente já usa a sala `ICNV2027`.

Se aparecer erro de permissão ou autenticação, o código não consegue contornar as regras: será necessário conferir a autenticação anônima e as regras atuais no Console do Firebase. **Não deixe o Realtime Database aberto para leitura/escrita pública**; o código da sala é fixo e não deve ser tratado como senha.

A sincronização aqui é de exibição ao vivo do louvor/tom aberto, igual ao controle remoto Android. Não envia o catálogo nem dados pessoais para a nuvem.

## Antes de mudar o endereço do site

O `localStorage` e o IndexedDB ficam vinculados à origem do site. Se você trocar o endereço do repositório/site, limpar os dados do Safari ou usar outro navegador, os cadastros e ajustes locais não migram automaticamente. Exporte um backup pelo próprio app antes de trocar a origem e restaure-o no novo endereço.

## O que está incluído

- `index.html` — amostra compatível em caráter experimental; inclui o catálogo e os ajustes específicos testados em simulação.
- `manifest.webmanifest` — metadados PWA para navegadores modernos.
- `sw.js` — cache offline para navegadores que suportam Service Workers; não funciona no iOS 9.
- `icons/` — ícones PNG para Tela de Início do iOS e manifest.
- `pep.js` — polyfill Pointer Events incluído pela amostra.
- `pdfjs/` — PDF.js legado e worker local, com licença.
- `firebase-config.js` e `firebase-sync-compat.js` — configuração e ponte compatível com iOS 9 para o controle remoto existente do Firebase.
- `firebase/` — SDK Firebase 8.10.1 compatível, polyfills e licenças; os scripts são servidos localmente.
- `.nojekyll` — evita processamento Jekyll dos arquivos publicados.
- Arquivos `LICENSE` — licenças das bibliotecas incluídas.

## Limitações conhecidas

Esta é uma amostra experimental: não foi validada em um iPad físico nem conectada ao projeto Firebase real. O Safari 9 e o hardware do iPad 2 podem apresentar limitações de memória, armazenamento, PDF, som e gestos. Importação de DOCX e conteúdo do YouTube precisam de internet. A ponte foi testada com um Firebase simulado; autenticação, regras, conectividade e sincronização real devem ser confirmadas no aparelho.

O pacote não é um arquivo `.ipa` e não pode ser instalado pela App Store. Para melhorias e validação, teste no próprio iPad antes de confiar nos dados.
