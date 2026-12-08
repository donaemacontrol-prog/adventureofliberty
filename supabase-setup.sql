-- AOL — Adventure of Liberty | supabase-setup.sql
-- COMO RODAR: abra o projeto aolonline no painel do Supabase, vá em
-- SQL Editor, cole este arquivo inteiro e clique em Run.
-- O que ele faz:
--   1. Cria a tabela public.site_content (conteúdo de TODAS as seções do site)
--   2. Liga o RLS e cria as políticas: leitura pública; escrita para quem tem
--      o escopo da seção (função public.aol_has_scope) ou é admin total.
--   3. Garante as políticas de escrita nas tabelas que já existem
--      (news_posts, site_settings, site_pages, site_media), por escopo.
--   4. Cria as funções aol_is_admin() e aol_has_scope() e as políticas da
--      tabela admin_permissions, que é o cadastro de acessos do painel:
--      role 'admin' = tudo; 'mod:*' = tudo, sem aba Acessos; 'mod:a,b' =
--      só as seções a,b. A coluna login guarda o login do acesso.
--   5. Popula site_content com o conteúdo atual do site (seed). Rodar de novo
--      NÃO apaga o que o admin já editou: os INSERTs usam ON CONFLICT DO NOTHING.
-- Não contém nenhuma senha nem chave.
-- ATENÇÃO — confirmação de e-mail: o projeto está com "Confirm email"
-- ligado no Auth (mailer_autoconfirm = false). Contas de moderador criadas
-- pelo painel nascem NÃO confirmadas e não conseguem entrar até serem
-- confirmadas no painel do Supabase (Authentication > Users > usuário >
-- Confirm email) — ou até desativar a confirmação de e-mail em
-- Authentication > Configuration. O painel avisa isso na hora da criação.

create table if not exists public.site_content (
  key text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

-- Funções de autorização do painel (SECURITY DEFINER: leem admin_permissions
-- sem passar pelo RLS da própria tabela, evitando recursão nas políticas).
-- Escopo: role 'admin' = admin total; 'mod:*' = tudo, sem aba Acessos;
-- 'mod:classes,mapas' = só essas seções. Os escopos válidos são as chaves
-- de site_content (hero, classes, mapas, dungeons, equipe, atualizacoes,
-- download, faq, menu, footer) e ainda: novidades, servidor, midia.
create or replace function public.aol_is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.admin_permissions
    where user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.aol_has_scope(p_scope text)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.admin_permissions p
    where p.user_id = auth.uid()
      and (
        p.role = 'admin'
        or p.role = 'mod:*'
        or (p.role like 'mod:%' and (',' || split_part(p.role, 'mod:', 2) || ',') like '%,' || p_scope || ',%')
      )
  );
$$;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'site_content' and policyname = 'site_content public read') then
    create policy "site_content public read" on public.site_content for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'site_content' and policyname = 'site_content scoped write') then
    create policy "site_content scoped write" on public.site_content for all using (public.aol_has_scope(site_content.key)) with check (public.aol_has_scope(site_content.key));
  end if;
end $$;

-- Políticas de escrita nas tabelas que já existem (só cria se faltar).
-- Cada tabela aceita quem tem o escopo correspondente ou é admin total.
-- site_pages continua só para o admin (o painel não a edita).
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'news_posts' and policyname = 'news_posts scoped write') then
    create policy "news_posts scoped write" on public.news_posts for all using (public.aol_has_scope('novidades')) with check (public.aol_has_scope('novidades'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'site_settings' and policyname = 'site_settings scoped write') then
    create policy "site_settings scoped write" on public.site_settings for all using (public.aol_has_scope('servidor')) with check (public.aol_has_scope('servidor'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'site_media' and policyname = 'site_media scoped write') then
    create policy "site_media scoped write" on public.site_media for all using (public.aol_has_scope('midia')) with check (public.aol_has_scope('midia'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'site_pages' and policyname = 'site_pages admin write') then
    create policy "site_pages admin write" on public.site_pages for all using (public.is_aol_admin()) with check (public.is_aol_admin());
  end if;
end $$;

-- Cadastro de acessos do painel (tabela admin_permissions):
-- a coluna login guarda o login digitado na criação; o escopo vai em role.
-- Leitura: o admin vê todas as linhas; cada acesso vê só a própria linha
-- (é assim que o painel descobre o escopo no login). Escrita: só o admin.
alter table public.admin_permissions add column if not exists login text;
alter table public.admin_permissions enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'admin_permissions' and policyname = 'admin_permissions read') then
    create policy "admin_permissions read" on public.admin_permissions for select using (public.aol_is_admin() or user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'admin_permissions' and policyname = 'admin_permissions admin write') then
    create policy "admin_permissions admin write" on public.admin_permissions for all using (public.aol_is_admin()) with check (public.aol_is_admin());
  end if;
end $$;

-- Seed: conteúdo atual do site (não sobrescreve edições do admin)
insert into public.site_content (key, data) values ('hero', $aol${"logo":"assets/logo-hero.png","slides":[{"img":"assets/hero-mundo.webp","kicker":"AOL — Adventure of Liberty","title":"ADVENTURE OF LIBERTY","text":"Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.","primary":"discord","thumb":"Mundo AOL","show_button":true},{"img":"assets/hero-red-forest.webp","kicker":"Mapa — Red Forest","title":"RED FOREST","text":"Explore a floresta encantada de árvores vermelhas gigantes e cogumelos colossais: cada trilha da Red Forest guarda criaturas, segredos e recompensas.","primary":"discord","cta":"Entre no Discord","thumb":"Red Forest","show_button":true},{"img":"assets/hero-ninho-aranha.webp","kicker":"Dungeon — Ninho da Aranha","title":"NINHO DA ARANHA","text":"Desça às profundezas da caverna tomada por teias e ovos venenosos: uma dungeon para 8 jogadores espera o seu grupo no coração do ninho.","primary":"dungeons","cta":"Enfrentar a dungeon","thumb":"Ninho da Aranha","show_button":true},{"img":"assets/hero-classes.webp","kicker":"Classes","title":"CINCO CLASSES LENDÁRIAS","text":"Mago, Curandeiro, Assassino, Guerreiro ou Arcano: escolha quem você será em Adventure of Liberty, nas versões masculina e feminina.","primary":"classes","cta":"Escolha sua classe","thumb":"Classes","show_button":true},{"img":"assets/hero-cta.webp","kicker":"Alpha Fechado","title":"SUA LENDA COMEÇA AGORA","text":"O Alpha de Adventure of Liberty está chegando: garanta seu lugar, monte seu grupo e lute pela liberdade.","primary":"download","cta":"Participe do Alpha Fechado","thumb":"Entrar no Alpha","show_button":true}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('news_hero', $aol${"slides":[{"img":"assets/hero-cta.webp","kicker":"Novidades","title":"RUMO AO ALPHA 1.0.0","text":"ATUALIZAÇÃO DO PROJETO","primary":"discord","thumb":"Rumo ao Alpha 1.0.0"},{"img":"assets/ninho-aranha.webp","kicker":"Novidades","title":"NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES","text":"DESIGN NOTES — DUNGEONS","primary":"discord","thumb":"Ninho da Aranha"},{"img":"assets/red-forest.webp","kicker":"Novidades","title":"RED FOREST: O PRIMEIRO MAPA","text":"DESIGN NOTES — MAPAS","primary":"discord","thumb":"Red Forest"}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('classes', $aol${"eyebrow":"Escolha o seu destino","heading":"Classes","intro":"Em Adventure of Liberty, cinco classes lendárias aguardam por você — cada uma com versão masculina e feminina. Domine as artes arcanas como Mago, restaure seus aliados como Curandeiro, ataque das sombras como Assassino, esmague a linha de frente como Guerreiro ou desperte a magia angelical do Arcano, cercado por penas de luz.","hint":"Escolha um personagem e explore as habilidades","items":[{"id":"mago","name":"Mago","img":"assets/classe-mago.webp","tag":"Dano mágico • Longo alcance","desc":"Domine as artes arcanas com o Mago: cajado de cristal azul, chamas espectrais e feitiços capazes de rasgar o labirinto em luz e fogo."},{"id":"curandeiro","name":"Curandeiro","img":"assets/classe-curandeiro.webp","tag":"Cura • Suporte","desc":"Restaure o grupo como Curandeiro: vestes brancas e verdes, cajado de cristal esmeralda e magia de cura que mantém os aliados de pé na batalha."},{"id":"assassino","name":"Assassino","img":"assets/classe-assassino.webp","tag":"Dano físico • Agilidade","desc":"Ataque das sombras como Assassino: couro leve, lâminas rápidas e precisão mortal antes que o inimigo perceba o golpe."},{"id":"guerreiro","name":"Guerreiro","img":"assets/classe-guerreiro.webp","tag":"Tanque • Linha de frente","desc":"Seja a muralha do grupo como Guerreiro: armadura prateada e capa vermelha, força bruta para esmagar a linha de frente inimiga."},{"id":"arcano","name":"Arcano","img":"assets/classe-arcano.webp","tag":"Magia angelical • Penas de luz","desc":"Desperte o Arcano: magia angelical em branco, azul e ouro, penas de luz ao redor do cajado alado e runas sagradas que protegem e devastam."}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('dungeons', $aol${"eyebrow":"Desafios para 8 jogadores","heading":"Dungeons","intro":"Reúna seu grupo e encare as dungeons mais perigosas de Adventure of Liberty: chefes colossais, armadilhas mortais e recompensas lendárias esperam por vocês.","items":[{"id":"ninho","name":"Ninho da Aranha","img":"assets/ninho-aranha.webp","desc":"Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho.","desc2":"Reúna seu grupo e encare as dungeons mais perigosas de Adventure of Liberty: chefes colossais, armadilhas mortais e recompensas lendárias esperam por vocês."}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('equipe', $aol${"eyebrow":"Quem faz o jogo","heading":"Equipe","intro":"Conheça as pessoas por trás de Adventure of Liberty: uma equipe pequena e apaixonada por MMORPG, construindo o AOL dia após dia.","members":[{"name":"CRIS","role":"CEO • MODELADOR • DESIGNER","img":"assets/equipe-cris.webp","desc":"O Cris é o CEO do AOL — e muito mais: modelador, designer e a cabeça por trás de tudo. É ele quem cria o mundo de Adventure of Liberty, dos personagens aos mapas e chefes."},{"name":"KAUE - OZY","role":"WEBDESIGNER • DESIGNER DA WIKI","img":"assets/equipe-kaue.webp","desc":"O Kaue é o WebDesigner e o Designer da Wiki do AOL: cuida dos sites, da wiki e de toda a parte online do jogo, mantendo a comunidade conectada com o mundo de Adventure of Liberty."}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('mapas', $aol${"eyebrow":"Explore o mundo","heading":"Mapas","items":[{"id":"red-forest","name":"Red Forest","img":"assets/red-forest.webp","desc":"Uma floresta encantada de árvores vermelhas gigantes e cogumelos colossais banhados pela luz do sol: explore as trilhas da Red Forest, enfrente suas criaturas e descubra os segredos escondidos entre as raízes."},{"id":"ninho","name":"Ninho da Aranha","img":"assets/ninho-aranha.webp","desc":"Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho."}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('atualizacoes', $aol${"eyebrow":"Calendário de Atualizações","heading":"Atualizações","intro":"Toda sexta-feira, uma atualização. As próximas datas já estão marcadas — o conteúdo de cada uma sai no Discord e na página Novidades.","calendar_img":"assets/calendario.webp","items":[{"date":"18 DE DEZ","title":"ATUALIZAÇÃO 1","note":"Em breve."},{"date":"25 DE DEZ","title":"ATUALIZAÇÃO 2","note":"Em breve."},{"date":"01 DE JAN","title":"ATUALIZAÇÃO 3","note":"Em breve."},{"date":"08 DE JAN","title":"ATUALIZAÇÃO 4","note":"Em breve."},{"date":"15 DE JAN","title":"ATUALIZAÇÃO 5","note":"Em breve."},{"date":"22 DE JAN","title":"ATUALIZAÇÃO 6","note":"Em breve."}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('download', $aol${"eyebrow":"Download AOL — Versão Alpha","heading":"Download","cards":[{"title":"Versão Para Computador","img":"assets/download-pc.webp","btn_label":"Baixar para PC","btn_link":"#download"},{"title":"Versão Para Celular","img":"assets/download-mobile.webp","btn_label":"Baixar para Celular","btn_link":"#download"}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('faq', $aol${"eyebrow":"Dúvidas frequentes","heading":"FAQ","intro":"Tudo o que você precisa saber sobre o Adventure of Liberty e o Alpha Fechado. Não achou a sua dúvida? Pergunte no Discord oficial — é lá que tudo acontece.","items":[{"q":"O que é Adventure of Liberty?","a":"Adventure of Liberty (AOL) é um MMORPG épico em desenvolvimento pela equipe AOL: explore mapas encantados como a Red Forest, encare dungeons desafiadoras com o seu grupo e lute pela liberdade em um mundo de fantasia."},{"q":"Como participo do Alpha Fechado?","a":"É pelo Discord oficial do AOL que tudo acontece: os convites, as novidades do Alpha, a formação de grupos e o suporte passam por lá. Toque em qualquer botão “Entre no Discord” do site, entre no servidor e acompanhe os anúncios da equipe."},{"q":"Em quais plataformas dá para jogar?","a":"O AOL terá versão para computador e versão para celular — os dois cards estão na seção Download deste site. Fique de olho no Discord e nas Novidades para saber quando cada versão for liberada."},{"q":"Quais classes existem no jogo?","a":"São cinco classes lendárias: Mago, Curandeiro, Assassino, Guerreiro e Arcano — cada uma com versão masculina e feminina. Veja a seção Classes para conhecer o estilo e as habilidades de cada uma."},{"q":"Dá para jogar com amigos?","a":"Sim — o AOL foi feito para jogar em grupo. O Ninho da Aranha, por exemplo, é uma dungeon para até 8 jogadores, com um grande desafio no coração do ninho. Monte seu grupo pelo Discord oficial."},{"q":"Montarias e asas já estão disponíveis?","a":"Ainda não: montarias e asas continuam inativas nesta fase do projeto. Elas estão nos planos da equipe e serão anunciadas nas Novidades e no Discord quando forem ativadas."},{"q":"O jogo terá português?","a":"Sim: a tradução completa EN/PT entra no jogo a caminho do Alpha 1.0.0, e o login com conta Google (nick, e-mail e data de nascimento) fica 100% funcional. Na fase final do Alpha, o servidor será apenas em inglês."},{"q":"Onde acompanho as novidades e aprendo a jogar?","a":"Em três lugares: a página Novidades deste site, com as design notes e atualizações; a Wiki oficial do AOL, com guias do jogo; e o Discord, onde a equipe e a comunidade estão todos os dias."}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('footer', $aol${"about":"Adventure of Liberty é um MMORPG épico em desenvolvimento: explore mapas encantados, encare dungeons com o seu grupo e lute pela liberdade.","tagline":"É no Discord que tudo acontece: novidades do Alpha, grupo para dungeons, suporte e a comunidade do AOL.","note":"Feito pela equipe AOL. Adventure of Liberty e o logotipo AOL são marcas do projeto AOL.","copyright":"© 2026 AOL — Adventure of Liberty. Todos os direitos reservados."}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('links', $aol${"discord":"https://discord.gg/CAfmBDkgA","wiki":"https://aolwiki.vercel.app"}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('menu', $aol${"items":[{"label":"Início","href":"#inicio"},{"label":"Novidades","href":"novidades.html"},{"label":"Wiki","href":"https://aolwiki.vercel.app","target":"_blank"},{"label":"O jogo","href":"#","children":[{"label":"Equipe","href":"#equipe"},{"label":"Classes","href":"#classes"},{"label":"Mapas","href":"#mapas"},{"label":"Dungeons","href":"#dungeons"},{"label":"Download","href":"#download"}]},{"label":"Atualizações","href":"#atualizacoes"},{"label":"FAQ","href":"#faq"}]}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('legal', $aol${"privacidade":{"title":"Política de Privacidade","body":"<h4>1. Quem é o controlador</h4><p>O AOL — Adventure of Liberty é o controlador dos dados pessoais tratados neste site, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).</p><h4>2. Quais dados tratamos</h4><p>Tratamos apenas os dados necessários ao funcionamento do site: sua escolha de consentimento de cookies, registrada no seu próprio navegador, e os dados que você fornecer voluntariamente ao entrar em contato pelo Discord.</p><h4>3. Bases legais (art. 7º da LGPD)</h4><p>Tratamos dados com base no consentimento, na execução de medidas a seu pedido e no legítimo interesse de manter o site funcionando e seguro.</p><h4>4. Seus direitos (art. 18 da LGPD)</h4><p>Você pode pedir confirmação, acesso, correção, anonimização, bloqueio, eliminação e portabilidade dos seus dados, além de revogar o consentimento a qualquer momento. Fale com a equipe pelo Discord oficial do AOL.</p><h4>5. Autoridade Nacional de Proteção de Dados</h4><p>Você também pode apresentar petição à ANPD — Autoridade Nacional de Proteção de Dados — nos canais oficiais do órgão.</p>"},"cookies":{"title":"Política de Cookies","body":"<h4>1. O que são cookies</h4><p>Cookies são pequenos arquivos salvos no seu navegador para lembrar preferências, como a sua escolha no banner de consentimento.</p><h4>2. Quais cookies usamos</h4><p>Usamos apenas cookies essenciais ao funcionamento do site e à lembrança da sua escolha de consentimento. Não usamos cookies de rastreamento de terceiros sem o seu consentimento.</p><h4>3. Suas escolhas</h4><p>Você pode aceitar tudo, aceitar somente o essencial ou negar tudo no banner de consentimento. Dá para mudar a escolha quando quiser em “Gerenciar cookies”, no rodapé do site, ou nas configurações do seu navegador.</p>"},"termos":{"title":"Termos de Uso","body":"<h4>1. O projeto</h4><p>Este é o site oficial do AOL — Adventure of Liberty, um jogo em Alpha Fechado, em desenvolvimento. As informações do site podem mudar conforme o desenvolvimento avança.</p><h4>2. Conta e conduta</h4><p>Para participar do Alpha Fechado, siga as regras da comunidade no Discord oficial. É proibido trapacear, explorar falhas para obter vantagem ou desrespeitar outros jogadores.</p><h4>3. Conteúdo do site</h4><p>As imagens, textos e marcas do AOL pertencem ao projeto. Você pode compartilhar o site e o link do Discord, mas não pode copiar o conteúdo para fins comerciais sem autorização.</p><h4>4. Disponibilidade</h4><p>O site e o jogo podem ficar indisponíveis temporariamente para manutenção e atualizações, sem aviso prévio.</p>"},"lgpd":{"title":"LGPD — Seus Direitos","body":"<h4>Seus direitos (art. 18 da LGPD)</h4><p>Você tem direito a: confirmação da existência de tratamento; acesso aos seus dados; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários; portabilidade; informação sobre com quem seus dados foram compartilhados; e revogação do consentimento.</p><h4>Como exercer</h4><p>Para exercer qualquer direito, fale com a equipe do AOL pelo Discord oficial. Responderemos dentro dos prazos da LGPD.</p><h4>Reclamação à ANPD</h4><p>Você pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD) a qualquer momento.</p>"}}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('cookies', $aol${"title":"Sua privacidade, sua escolha","text":"Usamos cookies para manter o site funcionando, lembrar suas preferências e — somente com o seu consentimento — entender como o site é usado. Você pode aceitar todos, manter somente os essenciais ou negar todos. Sua escolha fica registrada e pode ser alterada a qualquer momento em “Gerenciar cookies”, no rodapé, conforme a Lei nº 13.709/2018 (LGPD)."}$aol$::jsonb) on conflict (key) do nothing;

-- Fim. Confira com: select key, updated_at from public.site_content order by key;
