# AOL — Adventure of Liberty

Site oficial do AOL — Adventure of Liberty, em português brasileiro.
Recriação estática do site do AOL, pronta para publicar. Não precisa de
servidor nem de banco de dados: são só arquivos HTML, CSS, JS e imagens.

## O que tem no site

- Menu flutuante com glass blur (Início, Novidades, Wiki, Equipe, Classes,
  Mapas, Dungeons, Atualizações, Download, FAQ), com hambúrguer no celular
- Hero com slideshow de 5 cenas (mundo AOL, Red Forest, Ninho da Aranha,
  Classes e CTA), texto que muda a cada cena, miniaturas e botões `<` e `>`
- Classes: Mago, Curandeiro, Assassino, Guerreiro e Arcano, com imagem
  masculina e feminina lado a lado e animação de surgimento da esquerda
  para a direita
- Dungeons: Ninho da Aranha, só a imagem, texto ao lado
- Mapas: Red Forest e Ninho da Aranha — clicar na miniatura troca a imagem grande
- Equipe: Cris (CEO, modelador, designer) e Kaue - Ozy (WebDesigner e Designer da Wiki)
- Atualizações / Calendário de Atualizações: sextas 18/12, 25/12, 01/01, 08/01, 15/01 e 22/01, “Em breve”
- FAQ: 8 perguntas em cards clicáveis, 4 lado a lado, abrir uma fecha a outra
- Download: Versão Para Computador e Versão Para Celular
- Novidades: página separada (`novidades.html`), mesmo menu, home idêntica,
  lista em estilo Design Notes, mais novas em cima, com “Leia o conteúdo completo”
- Rodapé com acesso rápido a todas as opções do menu, Política de Privacidade,
  Política de Cookies, Termos de Uso e LGPD — Seus Direitos (cada um abre um
  pop-up), e “Gerenciar cookies”
- Banner de consentimento de cookies na primeira visita: Aceitar tudo,
  Somente o Essencial ou Negar tudo (escolha salva no navegador)

## Estrutura

```
index.html          página inicial
novidades.html      página de novidades
css/style.css       todo o visual do site
js/main.js          conteúdo editável + interações (hero, classes, mapas, FAQ,
                    novidades, cookies, pop-up legal)
assets/             logos, artes das classes, mapas, dungeons, hero, download, equipe
```

## Como editar os textos

Edite `js/main.js`: lá estão `HERO_SLIDES`, `CLASSES`, `MAPS`, `FAQ`,
`NOVIDADES` e `LEGAL`. Não é preciso mexer no HTML.
Para trocar uma imagem, substitua o arquivo em `assets/` mantendo o mesmo nome.

## Como publicar

### GitHub Pages
1. Crie um repositório no GitHub (por exemplo, `adventureofliberty`) e
   suba todos os arquivos desta pasta para a branch principal.
2. Em Settings → Pages, escolha “Deploy from a branch”, branch principal,
   pasta `/ (root)`, e salve.
3. O site fica no ar em `https://<seu-usuario>.github.io/adventureofliberty/`.

### Netlify
1. Arraste esta pasta para https://app.netlify.com/drop, ou conecte o
   repositório do GitHub.
2. Não precisa de comando de build nem de pasta de saída: é um site estático.

### Vercel
1. Importe o repositório em https://vercel.com/new.
2. Framework: “Other”. Não precisa de comando de build.

## Diferenças para o site original no Muse

- O botão “Editar site” do Muse não existe aqui: a edição é feita nos
  arquivos (`js/main.js` para textos, `assets/` para imagens).
- Não há banco de dados nem login: o site é 100% estático e o consentimento
  de cookies fica salvo só no navegador de cada visitante.
- As descrições das classes, as 8 perguntas do FAQ e os textos legais são
  recriações fiéis em PT-BR, escritas a partir dos fatos conhecidos do jogo
  (não havia cópia exata desses textos fora do Muse).
- As imagens do Cris, do mundo do hero e do astrolábio do calendário foram
  geradas de novo para esta versão, porque não existiam como arquivos no
  workspace; as demais imagens são as originais, copiadas sem alteração.
