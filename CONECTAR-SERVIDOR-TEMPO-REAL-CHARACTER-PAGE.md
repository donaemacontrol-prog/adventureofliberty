# AOL — Conectar o servidor do jogo em tempo real
## Character Page + Conquistas + Inventário (site ⇄ jogo sincronizados)

> **Para quem é este arquivo:** o amigo do Kaue (e o Claude dele) que cuida do
> servidor do jogo. Ele é o contrato completo para ligar os dados reais do
> servidor no site oficial **https://www.adventureofliberty.com**, sem precisar
> mexer no visual nem nas páginas do site.
>
> **O que já está pronto no site (não precisa refazer):**
> - Página pública **`/personagem`** (busca com sugestões em tempo real) e
>   **`/personagem/<nome>`** (perfil: personagem no topo com slots de
>   equipamento, informações/stats abaixo, Conquistas, Inventário por tipo).
> - **Gerenciar Conta → Conquistas**: lê as mesmas conquistas, atualiza sozinho
>   (polling de 20s com a aba visível + ao focar/voltar para a aba).
> - **Painel admin → Conquistas** (`/admin/conquistas`): a equipe do site digita
>   o usuário, clica nas conquistas e em **Enviar** — habilita na hora no site,
>   no Gerenciar Conta e na Character Page, **sem precisar pedir para o admin do
>   servidor**. Com a conexão deste arquivo, essa concessão também é empurrada
>   para o servidor do jogo (seção 6), para o jogo mostrar a mesma coisa.
> - Selos de destaque: **Equipe AOL** (branco dos botões da home, com cristal)
>   para toda a equipe; **Apoiador do AOL** (vermelho, com o mesmo cristal) para
>   quem tem a conquista `apoiador` habilitada.
> - Tabelas no Supabase do site já criadas e aplicadas
>   (`character_profiles`, `character_achievements`, `character_inventory`,
>   `achievement_links` — script `supabase-setup-personagem.sql` no repo do site).
>
> **O que falta (é só isto):** o servidor do jogo expor os endpoints das
> seções 3–6 e a gente definir as variáveis de ambiente na Vercel (seção 2).
> Nenhuma chave secreta vai para o navegador; tudo passa pela função
> serverless do site (`api/personagem.js` / `api/conquistas.js`).

---

## 1. Arquitetura (quem fala com quem)

```
JOGO ──► SERVIDOR DO JOGO (amigo)                SITE (Vercel + Supabase aolonline)
              │  GET personagem/busca  ◄────────── api/personagem.js ──► /personagem/<nome>
              │  POST conquistas       ◄────────── api/conquistas.js ──► /admin/conquistas
              │  (concessão do painel)             Gerenciar Conta ─────► GET /api/personagem
              └─ conquistas do jogo vão no GET ──► união com as do painel (mesma lista)
```

Regra de ouro da sincronização de conquistas: **é uma lista só, união dos dois
lados**. Conquista habilitada no jogo aparece no site/Gerenciar/Character Page;
conquista habilitada pelo painel do site aparece no jogo (via POST da seção 6)
e continua aparecendo no site mesmo se o servidor ainda não a devolver
(a API do site mescla `character_achievements` à resposta do servidor,
união por `id`, data mais antiga vence). Revogar remove só a concessão de quem
revogou: revogou no painel → some do site e o servidor recebe o aviso para
remover no jogo; revogou no jogo → o servidor para de mandar e, se o painel
também tinha concedido, ela continua valendo até revogarem no painel também.
Para não haver divergência, o ideal é o servidor **gravar** as concessões que
recebe do painel na mesma tabela de conquistas do jogo.

## 2. Variáveis de ambiente na Vercel (projeto do site oficial)

Settings → Environment Variables (Production) e depois **Redeploy**:

| Variável | Obrigatória | Valor |
|---|---|---|
| `CHARACTER_API_URL` | sim, para ligar o servidor | Endpoint do personagem (formas na seção 3) |
| `CHARACTER_SEARCH_URL` | recomendada | Endpoint de busca de usuários (seção 4) |
| `CHARACTER_ACHIEVEMENTS_URL` | recomendada | Endpoint que recebe concessões do painel (seção 6) |
| `CHARACTER_API_KEY` | recomendada | Chave compartilhada; o site envia em `Authorization: Bearer <chave>` **e** `x-api-key: <chave>` em todas as chamadas |
| `CHARACTER_ACHIEVEMENTS_KEY` | não | Chave separada só para a seção 6 (sem ela, usa `CHARACTER_API_KEY`) |
| `SUPABASE_SERVICE_ROLE_KEY` | já necessária | Escrita do painel de Conquistas (nunca no navegador) |

A chave é gerada pelo amigo (string longa aleatória), combinada fora de banda
e guardada só na Vercel e no servidor. **Nunca** commitar a chave no GitHub,
nunca mandar em print/chat público. Se vazar, rotacionar nos dois lados.

## 3. `GET` personagem (Character Page + Gerenciar Conta + inventário)

Formas aceitas de `CHARACTER_API_URL` (nome sempre URL-encoded):

| Valor na Vercel | Chamada que o site faz |
|---|---|
| `https://servidor.exemplo/api/personagem` | `GET .../api/personagem?nome=OZY` |
| `https://servidor.exemplo/api/personagem/` | `GET .../api/personagem/OZY` |
| `https://servidor.exemplo/api/personagem/{nome}` | `GET .../api/personagem/OZY` |

- Headers: `Authorization: Bearer <CHARACTER_API_KEY>` e `x-api-key: <chave>`
  (se a chave estiver definida). Validar a chave no servidor e responder
  `401` sem ela — o endpoint não precisa ser público.
- Timeout do site: **4 segundos**. Responder rápido; cache curto no servidor
  (ex.: 15–60s por personagem) é bem-vindo, mas a exibição é "tempo real":
  mudança no jogo deve aparecer no site em no máximo ~1 minuto (o Gerenciar
  Conta repete a leitura a cada 20s; a Character Page lê ao abrir/recarregar).
- Personagem inexistente: `404` com `{ "ok": false, "error": "not_found" }`.
  O site então tenta Supabase/Equipe e mostra "Personagem não encontrado" —
  **nunca inventar personagem**.
- Busca sem diferenciar maiúsculas (`ozy` = `Ozy` = `OZY`). Nome: máx. 32
  caracteres, letras (com acento), números, espaço, hífen, sublinhado, apóstrofo.

### Payload (formato preferido, PT-BR)

```json
{
  "ok": true,
  "personagem": {
    "nome": "OZY",
    "level": 42,
    "classe": "Arcano",
    "guilda": "Guardiões de Liberty",
    "equipe": true,
    "apoiador": true,
    "render_url": "https://servidor.exemplo/assets/personagens/ozy.webp",
    "stats": { "hp": 1240, "mp": 380, "ataque": 145, "defesa": 98, "magia": 210, "critico": "18%" },
    "equipped": {
      "arma":     { "nome": "Cajado do Alba",     "wiki_slug": "cajado-do-alba",     "raridade": "Lendário", "asset_url": "https://servidor.exemplo/assets/itens/cajado-do-alba.webp" },
      "armadura": { "nome": "Manto Arcano",       "wiki_slug": "manto-arcano",       "raridade": "Épico" },
      "capacete": { "nome": "Capuz do Vazio",     "wiki_slug": "capuz-do-vazio",     "raridade": "Raro" },
      "capa":     { "nome": "Capa da Aurora",     "wiki_slug": "capa-da-aurora",     "raridade": "Épico" },
      "pet":      { "nome": "Red Fungo Domado",   "wiki_slug": "red-fungo-domado",   "raridade": "Incomum" },
      "misc":     { "nome": "Amuleto de Liberty", "wiki_slug": "amuleto-de-liberty", "raridade": "Raro" }
    }
  },
  "conquistas": [
    { "id": "alpha",     "unlocked_at": "2026-12-20T15:04:00Z" },
    { "id": "apoiador",  "unlocked_at": "2026-12-21T10:00:00Z" },
    { "id": "redfungos", "unlocked_at": "2027-01-05T21:30:00Z" }
  ],
  "inventario": [
    { "nome": "Espada de Ferro",   "categoria": "Espada",   "quantidade": 1,  "wiki_slug": "espada-de-ferro",   "raridade": "Comum",   "equipado": false },
    { "nome": "Armadura de Couro", "categoria": "Armadura", "quantidade": 2,  "wiki_slug": "armadura-de-couro", "raridade": "Comum",   "equipado": false },
    { "nome": "Colar de Prata",    "categoria": "Colar",    "quantidade": 1,  "wiki_slug": "colar-de-prata",    "raridade": "Incomum", "equipado": true },
    { "nome": "Poção de Vida",     "categoria": "Misc",     "quantidade": 25, "wiki_slug": "pocao-de-vida",     "raridade": "Comum",   "equipado": false }
  ]
}
```

> Valores de **exemplo de formato**, não dados reais de ninguém.

### Regras dos campos

- `personagem.nome` obrigatório. `level` inteiro (omitir = "—"). `classe` e
  `guilda` texto (omitir = "—"). **Sem Faction** — não enviar; se enviar, o
  site ignora.
- **Personagem exibido (acima das informações, igual à referência AQW):**
  - `render_url` (preferido): render do personagem **já composto com o
    equipamento atual**, direto dos assets do jogo — corpo inteiro, recorte
    transparente, `.webp`/`.png` (`.mp4` vira vídeo em loop mudo). URL pública
    HTTPS, estável, com cache longo no CDN/servidor e nome versionado quando o
    equipamento mudar (ex.: `ozy-<hash>.webp`), para não servir render velho.
  - `render_layers` (alternativa): camadas transparentes empilhadas pelo site,
    ordenadas por `z`:
    `[{ "slot": "base", "url": "…/corpo.webp", "z": 0 },
      { "slot": "capa", "url": "…/capa.webp", "z": 10 },
      { "slot": "armadura", "url": "…/armadura.webp", "z": 30 },
      { "slot": "capacete", "url": "…/capacete.webp", "z": 50 },
      { "slot": "arma", "url": "…/arma.webp", "z": 60 }]`
    (ou objeto `{ "base": "…", "arma": "…" }`; sem `z`, ordem base < capa <
    pet < armadura < misc < capacete < arma). Todas as camadas no mesmo
    enquadramento/tamanho.
  - Sem render nem camadas, o site empilha os `asset_url` dos equipados (2+);
    sem nada, mostra a **silhueta oficial** "aguardando sincronização" —
    **nunca foto do usuário/equipe no lugar do personagem**.
- `stats`: objeto `{ "hp": 1240, "ataque": 145, "critico": "18%" }` ou lista
  `[{ "label": "HP", "value": 1240 }]`, máx. 12. Sem stats, a página declara
  aguardando sincronização — nenhum número inventado.
- `equipped`: slots `arma`, `armadura`, `capacete`, `capa`, `pet`, `misc`
  (moldura: esquerda capacete/armadura/capa, direita arma/pet/misc). Cada slot
  `{ nome, wiki_slug?, raridade?, asset_url? }` ou só o nome. Slot ausente =
  vazio declarado. Se `equipped` vier vazio, o site deriva dos itens do
  inventário com `"equipado": true`.
- `conquistas`: **só as desbloqueadas**, `id` do catálogo oficial (seção 5),
  `unlocked_at` ISO 8601 UTC. A página completa as 17: claro + data =
  conquistada, escuro = ainda não. Id fora do catálogo entra em "Outras
  Conquistas" (pode mandar `nome`, `categoria`, `descricao`, `wiki_url`).
- `inventario`: lista completa pública do personagem, **em tempo real** (é a
  mesma leitura do Gerenciar Conta e da Character Page). Agrupado por
  `categoria` nesta ordem: Classe, Armadura, Capacete, Capa, Arma, Espada,
  Adaga, Maça, Machado, Arco, Lança, Cajado, Escudo, Colar, Anel, Cinto,
  Botas, Luvas, Pet, Montaria, Recurso, Item, Misc, Consumível, Material
  (outras depois, alfabético). **Nunca enviar House/Wall/Floor** (casa/parede/
  chão — sistema que o AOL ainda não tem); o site filtra mesmo se vier.
  Também é aceito inventário já agrupado: `{ "Class": [...], "Armor": [...] }`.
- `quantidade` aparece como `xN` quando > 1. `wiki_slug`: clique vai para
  `https://wiki.adventureofliberty.com/entry/<wiki_slug>`; omitido, o site gera do nome
  ("Poção de Vida" → `pocao-de-vida`). A classe também clica para a Wiki.
- `raridade`: texto livre; cores automáticas Comum/Incomum/Raro/Épico/
  Lendário/Mítico.
- Selos: `equipe: true` e/ou `apoiador: true` (aceita `desenvolvedor`,
  `is_team`, `supporter`, `is_supporter`) e/ou `badges: ["desenvolvedor-aol",
  "apoiador-aol", { "id": "fundador", "label": "Fundador de Liberty" }]`.
  Não é obrigatório: Equipe o site já conhece (lista viva do painel) e
  Apoiador vem da conquista `apoiador`. Mandar as flags deixa o servidor como
  fonte da verdade.
- Formato em inglês também é aceito sem conversão (`name`, `class`, `guild`,
  `achievements`, `inventory`, categorias `weapon/sword/dagger/mace/staff/
  necklace…`), mas o PT-BR acima é o preferido.

## 4. `GET` busca de usuários (sugestões em tempo real)

`CHARACTER_SEARCH_URL` — `GET ?nome=<termo>` ou `{nome}` na URL, mesmos
headers de chave. Devolver usuários **existentes** que começam/contêm o termo
(máx. ~10, ordenados por relevância):

```json
{ "ok": true, "usuarios": [ { "nome": "OZY" }, { "nome": "OZY JR" } ] }
```

Lista simples de nomes também é aceita: `["OZY", "OZY JR"]`. Sem este
endpoint, as sugestões vêm do Supabase + Equipe — ou seja, contas que só
existem no servidor do jogo só aparecem na busca depois que este endpoint
existir. É ele que faz a Character Page "reconhecer todos os usuários
existentes em tempo real".

## 5. Catálogo oficial de conquistas (17 ids — os mesmos no jogo e no site)

| Categoria | id | Nome |
|---|---|---|
| Lendários e Testers | `alpha` | ALPHA Tester |
| Lendários e Testers | `tester` | Tester |
| Lendários e Testers | `tiger` | Tiger |
| Lendários e Testers | `apoiador` | Apoiador (acende o selo vermelho Apoiador do AOL) |
| Monstros e Caçadas | `redfungos` | Matador de Redfungos |
| Monstros e Caçadas | `mogrown` | Amigo do Mogrown |
| Monstros e Caçadas | `raid_aranha` | Raid Aranha |
| Monstros e Caçadas | `hard_drop` | Hard Drop |
| PTR / Servidor de Testes | `ptr_friend` | PTR Friend |
| PTR / Servidor de Testes | `ptr_classes` | PTR Classes |
| PTR / Servidor de Testes | `ptr_habilidades` | PTR Habilidades |
| PTR / Servidor de Testes | `ptr_lag` | PTR Lag |
| PTR / Servidor de Testes | `ptr_mount` | PTR Mount |
| Comunidade e PvP | `curtidas_100` | 100 Curtidas |
| Comunidade e PvP | `curtidas_1000` | 1000 Curtidas |
| Comunidade e PvP | `arte_1` | Concurso Arte 1º |
| Comunidade e PvP | `pvp` | Aprendiz de PVP |

Emblemas: `/assets/emblemas/<id>.webp` no site oficial (o jogo pode reusar os
mesmos arquivos/ids). Link de cada conquista para a Wiki é editável no painel
do site (`/admin/personagem`); `wiki_url` por conquista no payload também vale.

### Preservar o que já existe (Cris e todo mundo)

O Cris já tinha conquistas habilitadas (print do site dele). **Nada pode ser
apagado na conexão.** Na primeira sincronização:

1. Exportar do servidor/jogo todas as conquistas já concedidas de todos os
   usuários (nome, id, data original) — incluindo as do Cris exatamente como
   estão, sem chutar quais são.
2. Conferir contra o painel do site (`/admin/conquistas`, buscar o nome): o que
   já estiver habilitado no site continua; o que vier do servidor entra na
   união. Data exibida = a **mais antiga** entre jogo e site.
3. Nunca rodar "limpar e reimportar" apagando `character_achievements`:
   sincronização é sempre upsert/união, revogação só explícita (seção 6).

## 6. `POST` concessões do painel do site → servidor do jogo

É isto que permite a equipe habilitar conquistas pelo painel do site **sem
pedir para o admin do servidor toda hora**, e o jogo mostrar as mesmas.

- URL: `CHARACTER_ACHIEVEMENTS_URL` (ex.: `https://servidor.exemplo/api/conquistas`).
- Headers: `Content-Type: application/json`, `Authorization: Bearer <chave>`,
  `x-api-key: <chave>` (`CHARACTER_ACHIEVEMENTS_KEY` ou `CHARACTER_API_KEY`).
  Validar a chave; sem ela, `401`.
- Timeout do site: 4s. Responder `200 { "ok": true }` rápido (pode processar
  em fila depois). Se o servidor estiver fora, o site **mantém** a concessão
  (vale no site/Gerenciar/Character Page) e a resposta do painel traz
  `servidor: { configurado: true, ok: false }` — reenviar acontece na próxima
  concessão/revogação ou na reconciliação (seção 7).

Payload enviado pelo site a cada Enviar/Revogar no painel:

```json
{
  "event_id": "aol-site-m3k9x2ab-8f42kd91",
  "tipo": "conquistas.habilitadas",
  "acao": "habilitar",
  "nome": "OZY",
  "personagem": "OZY",
  "conquistas": ["alpha", "apoiador"],
  "achievement_ids": ["alpha", "apoiador"],
  "origem": "painel-admin-site",
  "admin": "ozy",
  "enviado_em": "2026-12-29T07:30:00.000Z"
}
```

Revogação: `"tipo": "conquistas.revogadas"`, `"acao": "revogar"`, mesmos campos.

O servidor deve:
1. **Idempotência:** guardar `event_id` processados; repetir o mesmo evento
   não duplica nem muda data. Habilitar quem já tem preserva o `unlocked_at`
   original.
2. Gravar/remover na **mesma tabela de conquistas do jogo** (origem
   `painel-admin-site`, admin e data registrados para auditoria).
3. Se o personagem estiver online, refletir no jogo em tempo real (toast/
   emblema novo, selo Apoiador quando for `apoiador`).
4. Usuário inexistente no servidor: responder `200 { "ok": true,
   "pendente": true }` e guardar a concessão para aplicar quando a conta
   existir — ou `404` se preferir; o site mantém a concessão de qualquer forma
   e ela entra na união quando o personagem aparecer.

## 7. Tempo real e reconciliação (sem divergência)

- **Leitura (jogo → site):** o site lê o `GET` da seção 3 ao abrir a Character
  Page e a cada 20s no Gerenciar Conta (aba visível) + ao focar. Conquista
  ganha no jogo aparece no site em ≤ ~20s no Gerenciar e no próximo
  carregamento da Character Page. Inventário idem (mesma leitura).
- **Escrita (site → jogo):** POST da seção 6 no ato do Enviar/Revogar.
- **Reconciliação (recomendada, 1x/dia ou manual):** comparar, por usuário, os
  ids do servidor com os do painel; divergência resolve pela **união** (quem
  tem, mantém; data mais antiga), nunca apagando em massa. Revogação só vale
  quando explícita dos dois lados.
- **Webhook servidor → site (opcional, futuro):** se um dia quiserem push em
  vez de leitura, o servidor pode avisar o site — hoje **não é necessário**,
  a leitura de 20s já cobre o "tempo real" pedido. Não inventar endpoint novo
  sem combinar, para não quebrar o contrato.
- Cache: respostas do `GET` podem ter `Cache-Control: private, max-age=15`.
  Não cachear 404 por mais de 60s (conta recém-criada precisa aparecer).

## 8. Segurança (obrigatório)

- HTTPS em tudo; chave compartilhada validada em todos os endpoints (401 sem).
- Rate limit por IP/chave no servidor (o site chama no máximo ~3x/min por
  usuário logado no Gerenciar + buscas da Character Page).
- Só dados **públicos** do personagem no GET (nada de e-mail, senha, IP,
  gold/Liberty Coins de terceiros, inventário privado se um dia existir
  opção de privacidade — respeitar a flag pública do perfil).
- `render_url`/`asset_url` só de domínios do próprio servidor/CDN.
- Logs sem a chave. Chave fora do Git. Rotação combinada se vazar.

## 9. Alternativa sem endpoint: gravar no Supabase do site

Se for mais fácil empurrar dados do que expor endpoint, o servidor pode gravar
com a `service_role` (só no servidor, nunca no navegador) nas tabelas já
criadas no projeto **aolonline**: `character_profiles` (nome, level, classe,
guilda, render_url, render_layers, stats, equipped, equipe, apoiador, public),
`character_achievements` (character, achievement_id, unlocked_at, wiki_url) e
`character_inventory` (character, item_name, category, quantity, wiki_slug,
rarity, equipped, image_url). O site lê daí automaticamente quando
`CHARACTER_API_URL` não está definida. Mesmo assim, a seção 6 (painel → jogo)
continua valendo para o jogo enxergar as concessões do painel — ou o servidor
lê `character_achievements` periodicamente e aplica no jogo.

## 10. Testes de aceite (checklist para declarar "conectado")

1. `GET` de um personagem real devolve level/classe/guilda/render/stats/
   equipados/conquistas/inventário; nome falso devolve 404.
2. `/personagem/<nome>` mostra o personagem do jogo no topo (não foto),
   informações abaixo, selos certos (Equipe branco / Apoiador vermelho, ambos
   com cristal), conquistas claras/escuras com data, inventário dividido por
   tipo, sem House/Wall/Floor, itens e conquistas clicáveis para a Wiki.
3. Busca: digitar 2–3 letras sugere usuários existentes do servidor em tempo
   real; conta criada agora aparece em ≤ 1 min.
4. Conquista ganha **no jogo** aparece em Gerenciar Conta → Conquistas e na
   Character Page em ≤ ~20s (Gerenciar aberto) sem recarregar a página.
5. Conquista habilitada **no painel do site** (`/admin/conquistas` → Enviar)
   aparece na hora no site/Gerenciar/Character Page **e** no jogo (POST da
   seção 6 recebido e aplicado); revogar idem nos dois lados.
6. Inventário mudado no jogo (pegar/largar/equipar item) reflete na Character
   Page e no Gerenciar na próxima leitura; item equipado muda o slot e o
   render.
7. Cris (e quem já tinha conquistas) continua com **todas** as que já tinha,
   com as datas originais, depois da conexão.
8. Servidor fora do ar: site mostra erro honesto/aguardando sincronização,
   nenhuma conquista some, painel continua concedendo no site.
9. Sem chave / chave errada: servidor responde 401 e nada vaza.

## 11. Resumo do que o amigo precisa entregar

1. `GET` personagem (seção 3) + `GET` busca (seção 4) + `POST` conquistas
   (seção 6), HTTPS, chave validada, respostas < 4s.
2. Render do personagem com equipamento atual (ou camadas) dos assets do jogo.
3. URLs dos 3 endpoints + a chave, para definir na Vercel (seção 2) e dar
   redeploy. Depois disso, rodar o checklist da seção 10 junto com o Kaue.

Contrato detalhado da API atual do site (campos, normalização, selos, links da
Wiki): `docs-personagem-api.md` no repositório do site. Este arquivo é o
resumo executável da conexão em tempo real; em caso de divergência de formato,
vale o payload da seção 3 daqui.
