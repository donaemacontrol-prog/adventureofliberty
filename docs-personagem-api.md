# Personagem público — contrato da API (para o servidor do jogo)

Página pública: **`/personagem`** (busca) e **`/personagem/<nome>`** (perfil).
A página chama `GET /api/personagem?nome=<nome>` no próprio site; essa função
serverless (`api/personagem.js`) busca os dados nesta ordem:

1. **Servidor do jogo** (este contrato), se `CHARACTER_API_URL` estiver definida;
2. **Supabase** (tabelas de `supabase-setup-personagem.sql`), se existirem;
3. **Equipe AOL** (seed + lista viva do painel, `synced:false`, página mostra
   "aguardando sincronização do servidor" — nenhum dado inventado);
4. Senão, `404 { "ok": false, "error": "not_found" }`.

Ou seja: **para ligar os dados reais basta o servidor do jogo expor um endpoint
GET e a gente definir duas variáveis na Vercel.** Nada muda na página.

## Como ligar (passo a passo)

1. No servidor do jogo, exponha um endpoint público (ou protegido por chave)
   que receba o nome do personagem e devolva o JSON abaixo.
2. Na Vercel (projeto do site oficial) → Settings → Environment Variables:
   - `CHARACTER_API_URL` — URL do endpoint (formas aceitas abaixo);
   - `CHARACTER_API_KEY` — opcional; se definida, vai nos headers
     `Authorization: Bearer <chave>` **e** `x-api-key: <chave>`.
   - `CHARACTER_SEARCH_URL` — opcional, busca em tempo real de usuários
     existentes para as sugestões ao digitar (`GET ?nome=<termo>` ou
     `{nome}` na URL; devolver `{ "usuarios": [{ "nome": "OZY" }] }` ou
     lista de nomes). Sem ela, as sugestões vêm do Supabase
     (`character_profiles` públicos) + Equipe viva/seed.
3. Redeploy do site. Pronto: `/personagem/<nome>` passa a mostrar os dados
   reais. Sem as variáveis, a página continua no modo seed/Supabase.

Formas aceitas de `CHARACTER_API_URL` (nome sempre URL-encoded):

| Valor | Chamada feita |
|---|---|
| `https://servidor.exemplo/api/personagem` | `GET .../api/personagem?nome=OZY` |
| `https://servidor.exemplo/api/personagem/` | `GET .../api/personagem/OZY` |
| `https://servidor.exemplo/api/personagem/{nome}` | `GET .../api/personagem/OZY` |

Timeout de 4s. Se o endpoint responder `404` (ou `{ "ok": false, "error":
"not_found" }`), o site tenta Supabase/seed e, não achando, mostra
"Personagem não encontrado". Se responder erro/timeout, membro da equipe
aparece como aguardando sincronização e os demais veem erro honesto (502).

## O que o endpoint deve devolver

JSON de **um** personagem. Formato preferido (PT-BR, igual ao que a página
consome depois da normalização):

```json
{
  "ok": true,
  "personagem": {
    "nome": "OZY",
    "level": 42,
    "classe": "Arcano",
    "guilda": "Guardiões de Liberty",
    "render_url": "https://servidor.exemplo/assets/personagens/ozy.webp",
    "stats": { "hp": 1240, "mp": 380, "ataque": 145, "defesa": 98, "magia": 210, "critico": "18%" },
    "equipped": {
      "arma":     { "nome": "Cajado do Alba",        "wiki_slug": "cajado-do-alba",        "raridade": "Lendário" },
      "armadura": { "nome": "Manto Arcano",          "wiki_slug": "manto-arcano",          "raridade": "Épico" },
      "capacete": { "nome": "Capuz do Vazio",        "wiki_slug": "capuz-do-vazio",        "raridade": "Raro" },
      "capa":     { "nome": "Capa da Aurora",        "wiki_slug": "capa-da-aurora",        "raridade": "Épico" },
      "pet":      { "nome": "Red Fungo Domado",      "wiki_slug": "red-fungo-domado",      "raridade": "Incomum" },
      "misc":     { "nome": "Amuleto de Liberty",    "wiki_slug": "amuleto-de-liberty",    "raridade": "Raro" }
    }
  },
  "conquistas": [
    { "id": "alpha",     "unlocked_at": "2026-12-20T15:04:00Z" },
    { "id": "apoiador",  "unlocked_at": "2026-12-21T10:00:00Z" },
    { "id": "redfungos", "unlocked_at": "2027-01-05T21:30:00Z", "wiki_url": "https://wiki.adventureofliberty.com/entry/matador-de-redfungos" }
  ],
  "inventario": [
    { "nome": "Espada de Ferro",   "categoria": "Espada",   "quantidade": 1,  "wiki_slug": "espada-de-ferro",   "raridade": "Comum",   "equipado": false },
    { "nome": "Armadura de Couro", "categoria": "Armadura", "quantidade": 2,  "wiki_slug": "armadura-de-couro", "raridade": "Comum",   "equipado": false },
    { "nome": "Colar de Prata",    "categoria": "Colar",    "quantidade": 1,  "wiki_slug": "colar-de-prata",    "raridade": "Incomum", "equipado": true },
    { "nome": "Poção de Vida",     "categoria": "Misc",     "quantidade": 25, "wiki_slug": "pocao-de-vida",     "raridade": "Comum",   "equipado": false }
  ]
}
```

> Os valores acima são **exemplo de formato**, não dados reais de ninguém.

### Regras dos campos

- `personagem.nome` — obrigatório; é o nome exibido. Busca é sem diferenciar
  maiúsculas (`ozy`, `Ozy`, `OZY` acham o mesmo). Máx. 32 caracteres:
  letras (com acento), números, espaço, hífen, sublinhado e apóstrofo.
- `level` — número inteiro; omitir/`null` mostra "—".
- `classe`, `guilda` — texto; omitir mostra "—". **Sem Faction** (não enviar;
  se enviar, é ignorado).
- **Visual do personagem (igual AQW)** — bloco do personagem **no topo** da
  página (moldura central + slots de equipamento dos lados) e informações/
  stats **abaixo**. O perfil **nunca** usa foto do usuário/equipe como
  personagem; a foto da equipe só aparece na lista "Equipe AOL".
  - `render_url` — render do personagem **já composto com o equipamento
    atual** (asset do jogo: corpo inteiro, recorte transparente de
    preferência, `.webp`/`.png`; `.mp4` também funciona e vira vídeo em
    loop mudo). É o formato preferido: o servidor compõe, o site só exibe.
  - `render_layers` — alternativa em **camadas transparentes** empilhadas
    pelo site, ordenadas por `z`: lista
    `[{ "slot": "base", "url": "…/corpo.webp", "z": 0 },
      { "slot": "capa", "url": "…/capa.webp", "z": 10 },
      { "slot": "armadura", "url": "…/armadura.webp", "z": 30 },
      { "slot": "capacete", "url": "…/capacete.webp", "z": 50 },
      { "slot": "arma", "url": "…/arma.webp", "z": 60 }]`
    ou objeto `{ "base": "…", "arma": "…" }`. Sem `z`, vale a ordem
    base < capa < pet < armadura < misc < capacete < arma. Se nem
    `render_url` nem `render_layers` vierem, o site empilha os
    `asset_url` dos itens equipados (quando há 2+); sem nada, mostra a
    **silhueta oficial** com "aguardando sincronização/envio do servidor"
    — nunca uma foto no lugar do personagem.
  - `image_url` — legado: se vier do servidor/Supabase, é tratado como
    `render_url` (asset do jogo). Não mandar foto de pessoa aqui.
- `stats` — atributos exibidos abaixo do personagem, objeto
  `{ "hp": 1240, "ataque": 145, "critico": "18%" }` ou lista
  `[{ "label": "HP", "value": 1240 }]`. Chaves conhecidas ganham rótulo
  PT (hp→HP, ataque, defesa, magia, crítico, velocidade, sorte…);
  desconhecidas aparecem como vieram. Máx. 12. Sem stats, a página
  declara "aguardando sincronização/envio" — nenhum número inventado.
- `equipped` — slots `arma`, `armadura`, `capacete`, `capa`, `pet`, `misc`
  (exibidos dos lados da moldura: esquerda capacete/armadura/capa, direita
  arma/pet/misc). Cada slot: objeto
  `{ nome, wiki_slug?, raridade?, asset_url? }` ou só o nome em texto
  (`"arma": "Cajado do Alba"`). `asset_url` é o ícone do slot (e camada
  do personagem quando não há `render_url`/`render_layers`).
  Slot ausente/`null` mostra o slot vazio declarado.
  Se `equipped` vier vazio, a API deriva os slots dos itens do inventário
  com `"equipado": true` (pela categoria).
- `conquistas` — **só as desbloqueadas**, com `id` do catálogo oficial
  (17 ids abaixo). A página completa o catálogo: claro + data = conquistada,
  escuro = ainda não. `wiki_url` opcional por conquista; sem ele valem os
  links de `achievement_links`/`site_content` (abaixo); sem nenhum link, o
  emblema **não é clicável**. Id fora do catálogo entra em "Outras Conquistas"
  (pode mandar `nome`, `categoria`, `descricao`).
- `inventario` — lista completa pública. `categoria` agrupa a exibição nesta
  ordem: Classe, Armadura, Capacete, Capa, Arma, Espada, Adaga, Maça, Cajado,
  Escudo, Colar, Anel, Cinto, Botas, Luvas, Pet, Montaria, Misc, Consumível,
  Material (outras categorias entram depois, em ordem alfabética).
  **Nunca enviar House/Wall/Floor** (casa/parede/chão): a API e a página
  filtram essas categorias mesmo se vierem.
- `quantidade` — aparece como `xN` quando maior que 1.
- `wiki_slug` — clique do item vai para
  `https://wiki.adventureofliberty.com/entry/<wiki_slug>`. Se omitido, a API gera o
  slug a partir do nome (sem acento, minúsculo, hífens): "Poção de Vida" →
  `pocao-de-vida`. A classe também é clicável para a Wiki pelo mesmo slug.
- `raridade` — texto livre; cores automáticas para Comum, Incomum, Raro,
  Épico, Lendário e Mítico.

### Selos de destaque (`badges` / `apoiador` / `equipe`)

A página mostra selos de destaque abaixo do nome do personagem:

| Selo | Quem ganha | Como a API decide |
|---|---|---|
| **Equipe AOL** (`desenvolvedor-aol`) | **Toda a Equipe AOL** | Nome na lista da Equipe (seed + `site_content` chave `equipe`, a lista viva do painel), nome extra configurado no painel, ou flag do servidor (abaixo) |
| **Apoiador do AOL** (`apoiador-aol`) | Apoiadores com a conquista habilitada | Conquista `apoiador` presente em `conquistas` (desbloqueada), nome extra configurado no painel, ou flag do servidor (abaixo) |

O servidor do jogo **não precisa mandar nada novo** para os dois selos
oficiais funcionarem (Equipe é conhecida do site; apoiador vem da
conquista). Se quiser, pode mandar flags/selos explícitos em
`personagem` (ou na raiz do JSON):

```json
{
  "personagem": {
    "nome": "OZY",
    "equipe": true,
    "apoiador": true,
    "badges": [
      "desenvolvedor-aol",
      { "id": "fundador", "label": "Fundador de Liberty" }
    ]
  }
}
```

- `equipe` (aceita também `desenvolvedor`, `developer`, `is_team`) e
  `apoiador` (aceita `supporter`, `is_supporter`): booleanos.
- `badges` (aceita `selos`): lista de ids conhecidos
  (`desenvolvedor-aol`/`equipe`/`developer`, `apoiador-aol`/`apoiador`/
  `supporter`) e/ou selos próprios `{ "id", "label" }` (máx. 6 no
  total; selo próprio aparece depois dos oficiais).
- Na alternativa Supabase, `character_profiles` tem as colunas
  booleanas `equipe` e `apoiador` (setup atualizado; banco antigo sem
  as colunas continua lendo — apoiador ainda vem da conquista).

**Editável no painel** (`/admin/personagem`, seção "Selos de
destaque", permissão Conta ou admin total): textos dos dois selos,
mostrar/desligar cada um e nomes extras que também recebem cada selo.
Grava em `site_content` chave `personagem`, `data.badges`:
`{ desenvolvedor_label?, apoiador_label?, mostrar_desenvolvedor?,
mostrar_apoiador?, equipe_nomes?: [], apoiador_nomes?: [] }` —
ausente/vazio = padrão (selos ligados, textos oficiais). A lista da
Equipe na página pública também mostra o selo de desenvolvedor em
cada membro.

### Formato alternativo aceito (inglês, plano)

A normalização também aceita `{ name, level, class, guild, image_url,
equipped: { weapon, armor, helmet, cape, pet, misc }, achievements:
[{ id, unlocked_at }], inventory: [{ name, category, quantity, wiki_slug,
rarity, equipped }] }`, e categorias em inglês (`weapon`→Arma, `sword`→Espada,
`dagger`→Adaga, `mace`→Maça, `staff`→Cajado, `necklace`→Colar etc.).
Não precisa converter se o servidor já fala inglês — mas o formato PT-BR
acima é o preferido.

### Catálogo oficial de conquistas (17 ids)

| Categoria | Ids |
|---|---|
| Lendários e Testers | `alpha`, `tester`, `tiger`, `apoiador` |
| Monstros e Caçadas | `redfungos`, `mogrown`, `raid_aranha`, `hard_drop` |
| PTR / Servidor de Testes | `ptr_friend`, `ptr_classes`, `ptr_habilidades`, `ptr_lag`, `ptr_mount` |
| Comunidade e PvP | `curtidas_100`, `curtidas_1000`, `arte_1`, `pvp` |

Emblema de cada id: `/assets/emblemas/<id>.webp` no site oficial.

## Conquistas habilitadas pelo painel (`/admin/conquistas`)

A equipe habilita/revoga as 17 conquistas para um usuário/personagem
na aba **Conquistas** do painel (`/admin/conquistas`, permissão Conta
ou admin total), sem depender do servidor do jogo:

- `GET /api/conquistas?nome=<personagem>` — estado atual (perfil
  existe?, quais das 17 estão habilitadas e desde quando);
- `POST /api/conquistas` `{ "nome": "OZY", "conquistas": ["alpha",
  "apoiador"], "acao": "habilitar" }` (ou `"acao": "revogar"`).

Auth: token do Supabase Auth do painel + `admin_permissions`
(`admin`, `mod:*` ou escopo `conta`), mesmo padrão de
`api/tickets.js`. A escrita é com `service_role` em
`character_profiles` (upsert, `public=true`, sem apagar
level/classe já gravados; a flag `apoiador` acompanha a conquista) e
`character_achievements` (upsert com `unlocked_at`; reabilitar
preserva a data original; revogar apaga a linha). Sem
`SUPABASE_SERVICE_ROLE_KEY` na Vercel a API responde
`503 not_configured` com mensagem clara e nada é gravado; sem as
tabelas, `502 tables_missing` (rodar `supabase-setup-personagem.sql`).

**Tempo real para o jogador:** o Gerenciar Conta
(`js/gerenciar-conquistas.js`) busca `GET /api/personagem?nome=<nick>`
(nick do DOM/`localStorage`, polling leve de 20s com a aba visível +
foco/volta à aba) e destranca os cards correspondentes (claro + data
+ contagem x/17); revogação re-tranca o que a sincronização abriu.
A Página do Personagem lê a mesma tabela — conquista `apoiador`
habilitada acende o selo **Apoiador do AOL**.

**União com o servidor do jogo:** mesmo com `CHARACTER_API_URL`
ligada, `/api/personagem` mescla as conquistas de
`character_achievements` (habilitadas pelo painel) às que o servidor
mandar — união por `id`, data mais antiga vence. Ou seja: o servidor
do jogo não precisa conhecer as concessões do painel, e elas nunca
somem por ele responder sem elas. (Revogar no painel remove só a
concessão do painel; se o servidor também mandar o `id`, ele continua
valendo — quem concede pelo jogo revoga pelo jogo.)

## Alternativa sem endpoint: sincronizar no Supabase

Se for mais fácil empurrar os dados em vez de expor endpoint: rodar
`supabase-setup-personagem.sql` no projeto aolonline e gravar com a
`service_role` (só no servidor, nunca no navegador) em:

- `character_profiles` — `nome` (único sem diferenciar maiúsculas), `level`,
  `classe`, `guilda`, `render_url`, `render_layers` (JSONB), `stats` (JSONB),
  `image_url` (legado = render), `equipped` (JSONB, mesmo formato acima),
  `equipe`/`apoiador` (booleanos dos selos de destaque, opcionais),
  `"public"` (só `true` aparece na página);
- `character_achievements` — `character`, `achievement_id`, `unlocked_at`,
  `wiki_url` opcional;
- `character_inventory` — `character`, `item_name`, `category`, `quantity`,
  `wiki_slug`, `rarity`, `equipped`, `image_url` opcional.

A API lê via REST com `SUPABASE_SERVICE_ROLE_KEY` se existir na Vercel,
senão com a chave publishable pública (RLS só deixa ler perfil público).
`SUPABASE_URL` opcional (padrão: projeto oficial).

## Links das conquistas para a Wiki

Duas fontes, mescladas pela API (a segunda vence):

1. Tabela `achievement_links` (`id`, `wiki_url`) — já semeada com os 17 ids
   e `wiki_url` nulo;
2. `site_content` chave `personagem`, `data.achievement_links`:
   `{ "alpha": "https://wiki.adventureofliberty.com/entry/alpha-tester" }` —
   editável no painel em `/admin/personagem` (junto dos selos de
   destaque, `data.badges`).

## Resposta de `/api/personagem` (o que a página recebe)

```json
{
  "ok": true,
  "source": "servidor | supabase | equipe-seed",
  "synced": true,
  "personagem": {
    "nome": "OZY", "level": 42, "classe": "Arcano", "guilda": "…",
    "cargo": null, "render_url": "…", "render_layers": [], "stats": [{ "label": "HP", "value": 1240 }],
    "image_url": "… (espelha render_url; null no seed da equipe)",
    "equipe": true, "apoiador": true,
    "badges": [
      { "id": "desenvolvedor-aol", "label": "Equipe AOL", "tipo": "equipe" },
      { "id": "apoiador-aol", "label": "Apoiador do AOL", "tipo": "apoiador" }
    ],
    "equipped": { "arma": { "nome": "…", "categoria": "Arma", "quantidade": 1,
      "wiki_slug": "…", "wiki_url": "https://wiki.adventureofliberty.com/entry/…",
      "raridade": "Lendário", "image_url": null, "equipado": true },
      "armadura": null, "capacete": null, "capa": null, "pet": null, "misc": null },
    "updated_at": null
  },
  "conquistas": [
    { "id": "alpha", "nome": "ALPHA Tester", "categoria": "Lendários e Testers",
      "descricao": "Jogue durante a fase Alpha do AOL.",
      "image_url": "/assets/emblemas/alpha.webp",
      "unlocked": true, "unlocked_at": "2026-12-20T15:04:00Z", "wiki_url": null }
  ],
  "inventario": [
    { "nome": "Poção de Vida", "categoria": "Misc", "quantidade": 25,
      "wiki_slug": "pocao-de-vida",
      "wiki_url": "https://wiki.adventureofliberty.com/entry/pocao-de-vida",
      "raridade": "Comum", "image_url": null, "equipado": false }
  ]
}
```

Erros: `400 { "ok": false, "error": "invalid_name" }`,
`404 { "ok": false, "error": "not_found" }`,
`405 { "ok": false, "error": "method_not_allowed" }`,
`502 { "ok": false, "error": "server" }`.
Cache curto (`max-age=60`) e sem CORS aberto: API de mesma origem do site.

## Variáveis de ambiente (Vercel)

| Variável | Obrigatória | Para quê |
|---|---|---|
| `CHARACTER_API_URL` | para ligar o servidor do jogo | Endpoint do amigo (formas acima) |
| `CHARACTER_API_KEY` | não | Chave enviada em `Authorization: Bearer` e `x-api-key` |
| `SUPABASE_URL` | não | Padrão: projeto oficial aolonline |
| `SUPABASE_SERVICE_ROLE_KEY` | para `/admin/conquistas` | Escrita das conquistas pelo painel (sem ela, `503 not_configured`); na leitura de `/api/personagem`, lê as tabelas ignorando RLS (senão usa a publishable pública, só perfil público) |
| `SUPABASE_ANON_KEY` | não | Substitui a publishable padrão, se um dia ela rotacionar |

Nenhuma chave secreta vai para o navegador: a página só usa a chave
publishable pública (já exposta no site) para ler a lista da Equipe AOL.

## Atualização 30/12/2026 (página completa)

- `personagem.privado: true` (o jogador marcou "Bloquear visualização do perfil"
  no jogo): a API não devolve conquistas nem inventário, nem as habilitadas no
  painel, e a página mostra "Este perfil é privado".
- Imagens: `/assets/itens/<wiki_slug>.webp` e `/assets/classes/<classe>.webp`,
  exportadas do jogo. Item ou classe nova: suba a imagem com esse nome e inclua
  o slug em `ICONES_ITENS`/`ICONES_CLASSES` de `api/personagem.js`.
- `wiki_url: null` em item ou `classe_url: null` = a página não existe na Wiki
  (conferido no sitemap, cache de 10 min): o card aparece sem link e passa a ter
  link sozinho quando a página for criada.
- Slot `montaria` nos equipados (no lugar de Colar, que não existe no jogo).
