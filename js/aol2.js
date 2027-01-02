/* AOL 2 — Classes em lâminas sobre os dados oficiais (28/12/2026).
   Regras do Kaue: lâminas finas expandem no hover (desktop) / toque (mobile);
   dentro é o VÍDEO oficial da classe, autoplay; troca sozinho a cada 10s;
   clicou, fica aberto em loop sem auto-troca. Fechado: ícone oficial + nome.
   Nenhum asset novo: vídeo/ícone vêm de CLASSES (conteúdo oficial do painel).
   O markup antigo (.class-stage/#classGrid) fica oculto, não removido. */
(function () {
  "use strict";
  var section = document.getElementById("classes");
  if (!section) return;
  var stage = section.querySelector(".class-stage");
  var grid = document.getElementById("classGrid");
  if (!stage || !grid) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function mediaUrl(u) {
    var s = String(u || "").trim();
    return s.indexOf("assets/") === 0 ? "/" + s : s;
  }
  function iconHTML(c) {
    if (typeof classIconHTML === "function") return classIconHTML(c);
    if (c.icon_image) return '<img src="' + esc(mediaUrl(c.icon_image)) + '" alt="">';
    return "";
  }

  var built = false, idx = 0, locked = false, timer = null, blades = [];

  function openBlade(i, fromClick) {
    idx = (i + blades.length) % blades.length;
    blades.forEach(function (b, j) {
      var open = j === idx;
      b.el.classList.toggle("open", open);
      b.el.setAttribute("aria-expanded", open ? "true" : "false");
      if (b.video) {
        if (open) {
          b.video.loop = true; b.video.muted = true; b.video.playsInline = true;
          b.video.setAttribute("autoplay", "");
          if (!b.video.getAttribute("src") && b.video.dataset.src) {
            b.video.preload = "auto"; b.video.src = b.video.dataset.src; b.video.load();
          }
          var p = b.video.play();
          if (p && p.catch) p.catch(function () {});
        } else {
          b.video.pause();
        }
      }
    });
    if (fromClick) {
      locked = true;
      if (timer) { clearInterval(timer); timer = null; }
    }
  }

  function build(force) {
    if (built || typeof CLASSES === "undefined" || !CLASSES.length) return false;
    /* Espera o conteúdo vivo do painel (vídeos oficiais) chegar. */
    var ready = CLASSES.every(function (c) { return c && c.img; });
    if (!ready && !force) return false;
    built = true;

    var wrap = document.createElement("div");
    wrap.className = "class-blades";
    wrap.setAttribute("role", "list");
    CLASSES.forEach(function (c, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "class-blade";
      b.setAttribute("role", "listitem");
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-label", c.name);
      var isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(String(c.img));
      var poster = c.poster || c.thumb || c.cover || c.icon_image || "/assets/hero-mundo.webp";
      b.innerHTML =
        (isVideo
          ? '<video muted loop playsinline preload="metadata" poster="' + esc(mediaUrl(poster)) + '" src="' + esc(mediaUrl(c.img)) + '" data-src="' + esc(mediaUrl(c.img)) + '"></video>'
          : '<video muted loop playsinline preload="none" poster="' + esc(mediaUrl(poster)) + '"></video>') +
        '<span class="blade-shade" aria-hidden="true"></span>' +
        '<span class="blade-closed"><span aria-hidden="true">' + iconHTML(c) + '</span>' +
        '<span class="blade-name">' + esc(c.name) + "</span></span>" +
        '<span class="blade-info"><span class="blade-tag">' + esc(c.tag || "") + "</span>" +
        "<h3>" + esc(c.name) + "</h3><p>" + esc(c.desc || "") + "</p></span>";
      b.addEventListener("mouseenter", function () {
        if (window.matchMedia("(hover: hover) and (min-width: 761px)").matches && !locked) openBlade(i, false);
      });
      b.addEventListener("click", function () { openBlade(i, true); });
      b.addEventListener("focus", function () { if (!locked) openBlade(i, false); });
      wrap.appendChild(b);
      blades.push({ el: b, video: b.querySelector("video") });
    });

    stage.style.display = "none";
    grid.style.display = "none";
    grid.parentNode.insertBefore(wrap, grid);

    openBlade(0, false);
    timer = setInterval(function () {
      if (!locked) openBlade(idx + 1, false);
    }, 10000);
    return true;
  }

  if (!build()) {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (build(tries > 40) || tries > 40) clearInterval(iv);
    }, 500);
  }
})();

/* ===== Reajustes 28/12 23:36 ===== */
(function(){
"use strict";
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
var img=function(u){var s=String(u||"").trim();return s.indexOf("assets/")===0?"/"+s:s};

/* Menu: clicar mantém dropdown aberto (pin); fora/Esc fecha */
document.querySelectorAll(".nav-drop,.nav-subgroup").forEach(function(drop){
  var btn=drop.querySelector(":scope > button"); if(!btn) return;
  btn.addEventListener("click",function(e){
    e.stopPropagation();
    var was=drop.classList.contains("pinned");
    document.querySelectorAll(".nav-drop.pinned,.nav-subgroup.pinned").forEach(function(d){if(d!==drop&&!d.contains(drop))d.classList.remove("pinned")});
    drop.classList.toggle("pinned",!was);
    btn.setAttribute("aria-expanded",String(!was));
  });
});
document.addEventListener("click",function(e){if(!e.target.closest(".nav-drop"))document.querySelectorAll(".pinned").forEach(function(d){d.classList.remove("pinned")})});
document.addEventListener("keydown",function(e){if(e.key==="Escape")document.querySelectorAll(".pinned").forEach(function(d){d.classList.remove("pinned")})});

/* Mundo: transição mapa/dungeon rolando o scroll */
var mapas=document.getElementById("mapas"),dun=document.getElementById("dungeons");
if(mapas||dun){
  var ticking=false;
  var onScroll=function(){
    if(ticking)return;ticking=true;
    requestAnimationFrame(function(){
      ticking=false;var vh=innerHeight||800;
      if(mapas){var r=mapas.getBoundingClientRect();var p=Math.min(1,Math.max(0,(vh-r.top)/(vh+r.height)));
        mapas.style.setProperty("--mundo-scale",(1.14-p*0.14).toFixed(3));
        mapas.style.setProperty("--mundo-op",(0.55+p*0.45).toFixed(3));}
      if(dun){var r2=dun.getBoundingClientRect();var p2=Math.min(1,Math.max(0,(vh-r2.top)/vh));
        dun.style.setProperty("--dun-y",((1-p2)*36).toFixed(1)+"px");}
    });
  };
  addEventListener("scroll",onScroll,{passive:true});onScroll();
}

/* Home: Última Novidade (automática) + evento, abaixo da Equipe; seção final */
var equipe=document.getElementById("equipe");
if(equipe&&typeof sbGet==="function"&&!document.getElementById("ultima-novidade")){
  var sec=document.createElement("section");
  sec.className="section aol2-latest";sec.id="ultima-novidade";sec.dataset.orderSection="ultima-novidade";
  sec.innerHTML='<div class="wrap"><p class="eyebrow">Última novidade</p><div class="aol2-latest-grid" id="aol2LatestGrid"><p>Carregando…</p></div></div>';
  equipe.parentNode.insertBefore(sec,equipe.nextSibling);
  Promise.all([
    sbGet("/rest/v1/news_posts?select=slug,title,excerpt,published_at,cover_image_url&status=eq.published&order=created_at.desc&limit=1").catch(function(){return[]}),
    sbGet("/rest/v1/events?select=slug,title,subtitle,excerpt,banner_image_url,starts_at,ends_at,status&order=starts_at.asc.nullsfirst").catch(function(){return[]})
  ]).then(function(res){
    var n=res[0]&&res[0][0],evs=res[1]||[],now=Date.now();
    var ev=evs.filter(function(e){return e.ends_at&&new Date(e.ends_at)>now})[0]||evs[evs.length-1];
    var grid=document.getElementById("aol2LatestGrid");if(!grid)return;
    if(!n){sec.remove();return}
    var href="/novidades/"+encodeURIComponent(n.slug||"");
    var date=n.published_at?new Date(n.published_at).toLocaleDateString("pt-BR"):"";
    var html='<article class="aol2-latest-card">'+(n.cover_image_url?'<img src="/assets/hero-mundo.webp" alt="'+esc(n.title)+'" loading="lazy">':"")+
      '<div class="aol2-latest-body"><p class="eyebrow">'+esc(date)+'</p><h3>'+esc(n.title)+'</h3><p>'+esc(n.excerpt||"")+'</p><a class="btn" href="'+href+'">Ler a notícia</a></div></article>';
    if(ev){
      var eh="/eventos/"+encodeURIComponent(ev.slug||"");
      html+='<article class="aol2-event-card"><p class="eyebrow">Evento</p><h3>'+esc(ev.title)+'</h3>'+
        (ev.banner_image_url?'<img src="'+esc(img(ev.banner_image_url))+'" alt="'+esc(ev.title)+'" loading="lazy">':"")+
        '<a class="btn" href="'+eh+'">Ver evento</a></article>';
    }
    grid.innerHTML=html;
  });
  var footer=document.querySelector("footer");
  if(footer&&!document.querySelector(".aol2-final")){
    var fin=document.createElement("section");fin.className="section aol2-final";fin.dataset.orderSection="final";
    fin.innerHTML='<div class="wrap"><p class="eyebrow">Adventure of Liberty</p><h2>Entre em Liberty</h2><p>Crie sua conta, baixe o jogo e encontre a comunidade no Discord oficial.</p><a class="btn" href="/conta">Criar conta</a><a class="btn" href="/#download">Download</a><a class="btn btn-ghost" href="https://discord.gg/CAfmBDkgA" target="_blank" rel="noopener">Discord oficial</a></div>';
    footer.parentNode.insertBefore(fin,footer);
  }
  /* As seções novas participam da ordenação do painel (data-order-section);
     reaplica a ordem conhecida para nunca ficarem sobre o hero. */
  if(typeof applySectionOrder==="function"&&typeof cachedSectionOrder==="function"){
    try{applySectionOrder(cachedSectionOrder())}catch(e){}
  }
}

/* Novidade: cards Anterior/Próxima grandes, título dentro do card */
var detailNav=document.getElementById("newsDetailNav");
if(detailNav&&typeof sbGet==="function"){
  var slug=decodeURIComponent(location.pathname.split("/").filter(Boolean).pop()||"");
  sbGet("/rest/v1/news_posts?select=slug,title&status=eq.published&order=created_at.desc").then(function(rows){
    if(!rows||!rows.length)return;
    var i=rows.findIndex(function(r){return r.slug===slug});if(i<0)return;
    var prev=rows[i+1],next=rows[i-1],html="";
    if(prev)html+='<a class="aol2-prevnext" href="/novidades/'+encodeURIComponent(prev.slug)+'"><small>Anterior</small><strong>'+esc(prev.title)+'</strong></a>';
    if(next)html+='<a class="aol2-prevnext" href="/novidades/'+encodeURIComponent(next.slug)+'"><small>Próxima</small><strong>'+esc(next.title)+'</strong></a>';
    html+='<a class="aol2-prevnext" href="/novidades"><small>Novidades</small><strong>Ver todas as novidades</strong></a>';
    detailNav.innerHTML=html;
  }).catch(function(){});
}

/* Apoiadores: nome só no selecionado à esquerda; Seja apoiador abaixo; PayPal fora do Brasil */
var supStage=document.getElementById("supStage"),supSupport=document.getElementById("supSupport");
if(supStage&&supSupport){
  var layout=document.getElementById("supLayout");
  var left=document.createElement("div");left.className="sup-left";
  var sel=document.createElement("div");sel.className="sup-selected";sel.id="supSelected";
  sel.innerHTML='<p class="eyebrow">Apoiador selecionado</p><h3>—</h3><p class="sup-sel-title"></p><p class="sup-sel-text"></p>';
  layout.insertBefore(left,layout.firstChild);left.appendChild(sel);left.appendChild(supSupport);
  var notice=document.getElementById("supSupportNotice");
  if(notice)
    notice.textContent="QR Code válido apenas para o Brasil.";
  var update=function(){
    var card=supStage.querySelector(".cf-pos-0");if(!card)return;
    var name=card.dataset.aol2Name||(card.querySelector(".cf-name")||{}).textContent||"";
    var title=card.dataset.aol2Title||(card.querySelector(".cf-title")||{}).textContent||"";
    var backEl=card.querySelector(".cf-back-desc,.cf-back p,.cf-back-text");
    var back=backEl?backEl.innerHTML.replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim():"";
    sel.querySelector("h3").textContent=name.trim()||"—";
    sel.querySelector(".sup-sel-title").textContent=title.trim();
    sel.querySelector(".sup-sel-text").textContent=back.trim();
  };
  new MutationObserver(update).observe(supStage,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
  setInterval(update,1200);update();
}
})();
(function(){
"use strict";
/* FAQ: busca sem acento (estilo espaço), conteúdo oficial */
var faq=document.getElementById("faqGrid");
if(faq&&!document.querySelector(".faq-search")){
  var input=document.createElement("input");input.className="faq-search";input.type="search";
  input.placeholder="Buscar nas perguntas frequentes…";input.setAttribute("aria-label","Buscar nas perguntas frequentes");
  faq.parentNode.insertBefore(input,faq);
  var norm=function(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()};
  input.addEventListener("input",function(){
    var q=norm(input.value);
    faq.querySelectorAll(".faq-card").forEach(function(c){c.style.display=!q||norm(c.textContent).indexOf(q)>-1?"":"none"});
  });
}
/* Equipe: selecionado em destaque (nome/cargo/texto do card central) */
var team=document.getElementById("teamStage");
if(team&&!document.querySelector(".team-selected")){
  var box=document.createElement("div");box.className="team-selected";
  box.innerHTML='<p class="sup-sel-title"></p><h3>—</h3><p class="team-sel-text"></p>';
  var intro=document.getElementById("equipeIntro"); if(intro&&intro.parentNode) intro.parentNode.insertBefore(box,intro.nextSibling); else team.parentNode.insertBefore(box,team);
  var upd=function(){
    var card=team.querySelector(".cf-pos-0");if(!card)return;
    box.querySelector("h3").textContent=((card.querySelector(".cf-name")||{}).textContent||"—").trim();
    box.querySelector(".sup-sel-title").textContent=((card.querySelector(".cf-title")||{}).textContent||"").trim();
    var descEl=card.querySelector(".cf-back-desc,.cf-back p,.cf-back-text");
    box.querySelector(".team-sel-text").textContent=descEl?descEl.innerHTML.replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim():"";
  };
  new MutationObserver(upd).observe(team,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
  setInterval(upd,1200);upd();
}
})();

/* ===== Fidelidade prints 23:49 + animação de scroll Mapas/Dungeons ===== */
(function(){
"use strict";
/* Ajustes do Kaue vencem os prints: Android, sem Crônicas.
   Loja: fora das seções continua fora, mas o MENU GECO tem Loja
   (Kaue 29/12) — links do menu/drawer nunca são removidos. */
document.querySelectorAll('a[href="/loja"],a[href^="/loja/"]').forEach(function(a){
  if(a.closest(".geco-nav,#mobilePanel")) return;
  var li=a.closest("li"); (li||a).remove();
});
var fix=function(root){
  (root||document).querySelectorAll("h1,h2,h3,p,span,a,button,small,strong,li").forEach(function(el){
    if(el.children.length) return;
    var t=el.textContent;
    var n=t.replace(/Versão para celular/gi,"Versão para Android")
           .replace(/Baixar para celular/gi,"Baixar para Android")
           .replace(/para celular/gi,"para Android")
           .replace(/Crônicas de Liberty/gi,"Novidades")
           .replace(/Ler as crônicas/gi,"Ler a notícia")
           .replace(/Ler a crônica/gi,"Ler a notícia")
           .replace(/Buscar nas crônicas/gi,"Buscar nas novidades")
           .replace(/crônicas encontradas/gi,"novidades encontradas")
           .replace(/Crônica oficial publicada/gi,"Notícia oficial publicada")
           .replace(/Conhecer a loja/gi,"Criar conta");
    if(n!==t) el.textContent=n;
    if(/conhecer a loja/i.test(t)) el.setAttribute("href","/conta");
  });
};
fix(document);
new MutationObserver(function(){fix(document)}).observe(document.body,{childList:true,subtree:true});
/* Seção final: título do print, sem Loja */
var fin=document.querySelector(".aol2-final h2");
if(fin) fin.textContent="Sua lenda começa agora";
/* Última novidade: título gigante como print */
var latest=document.getElementById("ultima-novidade");
if(latest&&!latest.querySelector("h2")){
  var h=document.createElement("h2");h.textContent="Última Novidade";
  var grid=document.getElementById("aol2LatestGrid");
  if(grid) grid.parentNode.insertBefore(h,grid);
}
/* ANIMAÇÃO DE SCROLL Mapas->Dungeon: progresso contínuo por seção,
   arte sticky + escala/opacidade/translação perceptíveis, rAF, sem travar */
var secs=[document.getElementById("mapas"),document.getElementById("dungeons")].filter(Boolean);
if(secs.length){
  var ticking=false;
  var update=function(){
    ticking=false;var vh=innerHeight||800;
    secs.forEach(function(sec){
      var r=sec.getBoundingClientRect();
      var total=r.height+vh;
      var p=Math.min(1,Math.max(0,(vh-r.top)/total));
      sec.style.setProperty("--scroll-p",p.toFixed(3));
      sec.dataset.scrollP=p.toFixed(3);
    });
  };
  var onScroll=function(){if(!ticking){ticking=true;requestAnimationFrame(update)}};
  addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll,{passive:true});
  update();
}
})();

/* ===== Correções navegador × prints 28/12 23:58 ===== */
(function(){
"use strict";
/* Popup Últimas Novidades: fechar persiste entre páginas */
var KEY="aol2-news-float-closed";
var IS_HOME=/^\/(index\.html|aol2\.html)?$/.test(location.pathname);
try{if(!IS_HOME&&localStorage.getItem(KEY)==="1")document.body.classList.add("aol2-float-closed")}catch(e){}
document.addEventListener("click",function(e){
  if(e.target.closest&&e.target.closest(".aol-news-float .float-close")){
    try{localStorage.setItem(KEY,"1")}catch(err){}
    document.body.classList.add("aol2-float-closed");
    var el=document.querySelector(".aol-news-float");if(el)el.remove();
  }
},true);
new MutationObserver(function(){
  try{if(!IS_HOME&&localStorage.getItem(KEY)==="1"){var el=document.querySelector(".aol-news-float");if(el)el.remove()}}catch(e){}
}).observe(document.body,{childList:true});
/* Youtubers/Apoiadores: remove carregando preso quando cards já existem */
setTimeout(function(){
  document.querySelectorAll(".loading,.carregando,[class*=loading]").forEach(function(el){
    if(document.querySelector(".yt-card,.cf-card"))el.remove();
  });
},2500);
/* Conta: data dd/mm/aaaa */
document.querySelectorAll('input[type="date"]').forEach(function(i){i.lang="pt-BR";i.setAttribute("placeholder","dd/mm/aaaa")});
/* Hero: poster imediato, sem tela vazia */
var hv=document.getElementById("heroVideo");
if(hv){hv.poster="/assets/hero-mundo.webp";hv.preload="metadata"}
})();

/* Visual espaço 29/12: títulos/composição dos prints */
(function(){
"use strict";
var mh=document.getElementById("mapasHeading");
if(mh)mh.textContent="Mapas & Dungeons";
var me=document.getElementById("mapasEyebrow");
if(me)me.textContent="Explore o mundo";
var cap=document.querySelector(".map-caption");
if(cap&&!cap.querySelector(".eyebrow")){
  var e=document.createElement("p");e.className="eyebrow";e.textContent="Mapa • O primeiro mapa";
  cap.insertBefore(e,cap.firstChild);
}
var dt=document.querySelector(".dungeon-text");
if(dt&&!dt.querySelector(".eyebrow")){
  var e2=document.createElement("p");e2.className="eyebrow";e2.textContent="Dungeon • 8 jogadores";
  dt.insertBefore(e2,dt.firstChild);
}
var fin=document.querySelector(".aol2-final h2");
if(fin)fin.innerHTML="Sua lenda<br>começa agora";
})();

/* ===== Iteração final navegador 00:18 ===== */
(function(){
"use strict";
/* Download Android/PC: arte eager + preload */
document.querySelectorAll("#downloadGrid .dl-card > img, #downloadGrid .dl-card > video").forEach(function(m){
  m.loading="eager"; if(m.tagName==="VIDEO")m.preload="auto";
});
["/assets/media/download-fundo-desktop.webp","/assets/media/download-fundo-mobile.webp","/assets/hero-mundo.webp"].forEach(function(u){
  var l=document.createElement("link");l.rel="preload";l.as="image";l.href=u;document.head.appendChild(l);
});
/* Classes: vídeo tocando perceptível */
document.querySelectorAll(".class-blade video").forEach(function(v){v.preload="auto";v.muted=true;v.playsInline=true});
/* Conta: máscara visual dd/mm/aaaa sem tocar js/conta.js do amigo.
   Camada separada: campo texto espelho formata exibição e sincroniza
   o input date original (valor ISO intacto para o formulário dele). */
document.querySelectorAll('input[type="date"]').forEach(function(inp){
  inp.lang="pt-BR";
  if(inp.dataset.aol2Mask)return; inp.dataset.aol2Mask="1";
  var mirror=document.createElement("input");
  mirror.type="text";mirror.inputMode="numeric";mirror.placeholder="dd/mm/aaaa";
  mirror.className=inp.className;mirror.setAttribute("aria-label","Data de nascimento (dia/mês/ano)");
  var syncFrom=function(){var v=inp.value;if(/^\d{4}-\d{2}-\d{2}$/.test(v)){var p=v.split("-");mirror.value=p[2]+"/"+p[1]+"/"+p[0]}};
  mirror.addEventListener("input",function(){
    var d=mirror.value.replace(/\D/g,"").slice(0,8);
    mirror.value=d.length>4?d.slice(0,2)+"/"+d.slice(2,4)+"/"+d.slice(4):d.length>2?d.slice(0,2)+"/"+d.slice(2):d;
    if(d.length===8){inp.value=d.slice(4)+"-"+d.slice(2,4)+"-"+d.slice(0,2);inp.dispatchEvent(new Event("change",{bubbles:true}))}
  });
  inp.addEventListener("change",syncFrom);
  inp.style.position="absolute";inp.style.opacity="0";inp.style.pointerEvents="none";inp.style.width="1px";inp.style.height="1px";
  inp.parentNode.insertBefore(mirror,inp.nextSibling);syncFrom();
});
/* Gerenciar: título único (remove duplicado visual, sem tocar gerenciar.js) */
var gt=document.getElementById("gerenciarTitle");
if(gt&&/sua conta/i.test(gt.textContent))gt.textContent="Gerenciar Conta";
document.querySelectorAll(".ger-hero h1,.ger-hero h2").forEach(function(h,i){if(i>0)h.style.display="none"});
/* Suporte: remove botão Jogue Agora deslocado do hero */
document.querySelectorAll("#supHero a,#supHero button").forEach(function(b){
  if(/jogue agora|jogar agora/i.test(b.textContent))b.style.display="none";
});
})();

/* ===== Iteração resíduos navegador 00:23 ===== */
(function(){
"use strict";
/* Download: artes oficiais distintas mesmo se o painel repetir a mesma */
var arts=["/assets/media/download-fundo-desktop.webp","/assets/media/download-fundo-mobile.webp"];
var fixDl=function(){
  var cards=document.querySelectorAll("#downloadGrid .dl-card");
  if(cards.length<2)return;
  var srcs=[].map.call(cards,function(c){var m=c.querySelector("img,video");return m?(m.currentSrc||m.src||""):""});
  cards.forEach(function(c,i){
    var m=c.querySelector("img,video");if(!m)return;
    if(srcs[0]&&srcs[0]===srcs[1]&&m.tagName==="IMG")m.src=arts[i%2];
    m.loading="eager";
  });
};
fixDl();setTimeout(fixDl,1200);setTimeout(fixDl,3500);
/* Classes: vídeo aberto tocando de verdade */
var playOpen=function(){
  document.querySelectorAll(".class-blade.open video").forEach(function(v){
    v.muted=true;v.playsInline=true;v.preload="auto";
    if(v.paused){var p=v.play();if(p&&p.catch)p.catch(function(){})}
  });
};
setInterval(playOpen,2000);playOpen();
/* Apoiadores: nome sai do card (qualquer elemento/estado), fica só à esquerda */
var stripSup=function(){
  document.querySelectorAll("#supStage .cf-card").forEach(function(card){
    var nameEl=card.querySelector(".cf-name");
    if(nameEl&&nameEl.textContent.trim())card.dataset.aol2Name=nameEl.textContent.trim();
    var titleEl=card.querySelector(".cf-title");
    if(titleEl&&titleEl.textContent.trim())card.dataset.aol2Title=titleEl.textContent.trim();
    /* Remove o nó da fonte: nome/título não existem no card (nem ocultos) */
    card.querySelectorAll(".cf-name,.cf-title,.cf-back-name,.cf-back-eyebrow").forEach(function(el){el.remove()});
  });
};
stripSup();setInterval(stripSup,1000);
/* Conta: máscara dd/mm/aaaa também no formulário renderizado depois
   (camada separada; js/conta.js do amigo intocado) */
var maskDate=function(inp){
  if(inp.dataset.aol2Mask)return;inp.dataset.aol2Mask="1";inp.lang="pt-BR";
  var mirror=document.createElement("input");
  mirror.type="text";mirror.inputMode="numeric";mirror.placeholder="dd/mm/aaaa";
  mirror.className=inp.className;mirror.setAttribute("aria-label","Data de nascimento (dia/mês/ano)");
  mirror.addEventListener("input",function(){
    var d=mirror.value.replace(/\D/g,"").slice(0,8);
    mirror.value=d.length>4?d.slice(0,2)+"/"+d.slice(2,4)+"/"+d.slice(4):d.length>2?d.slice(0,2)+"/"+d.slice(2):d;
    if(d.length===8){inp.value=d.slice(4)+"-"+d.slice(2,4)+"-"+d.slice(0,2);
      inp.dispatchEvent(new Event("input",{bubbles:true}));
      inp.dispatchEvent(new Event("change",{bubbles:true}))}
  });
  inp.style.display="none";mirror.classList.add("aol2-date-mirror");
  mirror.style.display="block";
  inp.parentNode.insertBefore(mirror,inp.nextSibling);
};
var scanDates=function(){document.querySelectorAll('input[type="date"]').forEach(maskDate)};
scanDates();
new MutationObserver(scanDates).observe(document.body,{childList:true,subtree:true});
/* Gerenciar: sem "carregando" preso — se o estado não resolver,
   mostra a entrada (o gerenciar.js continua dono do estado real) */
setTimeout(function(){
  var ger=document.querySelector(".ger");if(!ger)return;
  if(ger.dataset.state&&ger.dataset.state!=="entrando")return;
  document.querySelectorAll("[data-show]").forEach(function(el){
    el.hidden=!el.dataset.show.split(" ").includes("fora");
  });
},7000);
})();

/* ===== Resíduos visual navegador 00:27 ===== */
(function(){
"use strict";
/* Menu encolhe e fica opaco ao rolar: nunca cobre título de seção */
var onScrollNav=function(){document.body.classList.toggle("aol2-scrolled",(window.scrollY||0)>40)};
addEventListener("scroll",onScrollNav,{passive:true});onScrollNav();
/* Hero: arte que já traz a logo embutida não recebe título tipográfico
   por cima (LUTE PELA LIBERDADE sobre a logo). Título só em arte limpa;
   subtítulo/CTA ficam livres embaixo. */
var heroBg=document.getElementById("heroBg"),heroTitle=document.getElementById("heroTitle");
if(heroBg&&heroTitle&&document.body.dataset.page!=="novidades"){
  var checkHero=function(){
    var bg=(heroBg.style.backgroundImage||"")+" "+(heroBg.className||"");
    var vid=document.getElementById("heroVideo");
    var videoOn=vid&&vid.style.display!=="none"&&vid.getAttribute("src");
    var logoArt=/hero-mundo|logo-aol|hero-cta|conta-hero/i.test(bg);
    document.body.classList.toggle("aol2-hero-logo-art",!!logoArt&&!videoOn);
  };
  checkHero();
  new MutationObserver(checkHero).observe(heroBg,{attributes:true,attributeFilter:["style","class"]});
  setInterval(checkHero,900);
}
/* Conta home: botão não repete o título do card (print: ABRIR →) */
var pinConta=function(){
  ["contaBtnLabel","contaRecoverLabel","contaManageLabel"].forEach(function(id){
    var el=document.getElementById(id);
    if(el&&el.textContent.trim()!=="Abrir →")el.textContent="Abrir →";
  });
};
pinConta();setInterval(pinConta,1200);
/* Youtubers/Apoiadores: arte do selecionado carrega já (sem preto inicial) */
var eagerCards=function(){
  document.querySelectorAll("#ytStage .cf-media img,#supStage .cf-media img,#teamStage .cf-media img").forEach(function(m){
    m.loading="eager";m.decoding="sync";m.style.opacity="1";
  });
};
eagerCards();setInterval(eagerCards,1500);
/* Conta: espelho da data sempre visível como dd/mm/aaaa */
var pinMirror=function(){
  document.querySelectorAll('input[type="date"][data-aol2-mask]').forEach(function(inp){
    var mirror=inp.nextElementSibling;
    if(mirror&&mirror.tagName==="INPUT"){
      mirror.classList.add("aol2-date-mirror");
      mirror.placeholder="dd/mm/aaaa";
      mirror.style.display="block";
    }
  });
};
pinMirror();setInterval(pinMirror,1000);
})();

/* ===== Login épico no menu GECO das páginas estáticas =====
   Mesmo ícone/painel do SPA (aol2-src core AccountMenu), injetado
   em .geco-account (depois de Criar conta · ou). Reusa EXATAMENTE a
   sessão do sistema do amigo (js/gerenciar.js): cookie HttpOnly em
   contas.* e POST /conta/{dados,entrar,sair} com credentials include.
   Só o nick fica em cache local (conferido no servidor). */
(function () {
  "use strict";
  var inner = document.querySelector(".geco-account") ||
    document.querySelector(".nav .nav-inner");
  if (!inner || document.querySelector(".aol2-login")) return;
  var API = location.hostname === "localhost"
    ? "http://localhost:7781"
    : "https://contas.adventureofliberty.com";
  var NICK_KEY = "aol2-conta-nick";
  /* Sair é decisão do jogador: mesmo se o servidor de contas limitar (429)
     ou falhar ao invalidar, o site desloga localmente e NÃO restaura a
     sessão sozinho no próximo conferir() — só um login novo limpa a marca. */
  var SAIU_KEY = "aol2-conta-saiu";
  function saiuLocal() { try { return localStorage.getItem(SAIU_KEY) === "1"; } catch (e) { return false; } }
  function limparCookiesSite() {
    try {
      document.cookie.split(";").forEach(function (par) {
        var nome = par.split("=")[0].trim();
        if (!nome) return;
        var base = nome + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
        document.cookie = base;
        document.cookie = base + ";domain=" + location.hostname;
        if (/adventureofliberty\.com$/.test(location.hostname)) {
          document.cookie = base + ";domain=.adventureofliberty.com";
        }
      });
    } catch (e) { /* cookie HttpOnly do servidor não é alcançável daqui */ }
  }
  var ICON =
    '<svg class="aol-user-ico" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="aol-user-gold" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#fff3c4"/><stop offset=".38" stop-color="#f0c75e"/>' +
    '<stop offset=".72" stop-color="#c99327"/><stop offset="1" stop-color="#7c5514"/></linearGradient>' +
    '<linearGradient id="aol-user-dark" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#2e2417"/><stop offset="1" stop-color="#100b07"/></linearGradient>' +
    '<radialGradient id="aol-user-gem" cx=".38" cy=".3" r=".9">' +
    '<stop offset="0" stop-color="#e8fbff"/><stop offset=".45" stop-color="#57c8ff"/>' +
    '<stop offset="1" stop-color="#1166c9"/></radialGradient></defs>' +
    /* asas em camadas */
    '<g class="aol-user-wing aol-user-wing-l">' +
    '<path d="M15 17C10.5 12.5 6 10.5 1.8 11.2c2 1.5 3.2 3.2 3.7 5.1-1.6-.1-3 .2-4.3 1 3 2.8 7 4.2 11.4 3.9Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M14.6 22.5c-3.4-2.4-7-3.4-10.6-3 1.7 1.3 2.7 2.8 3.1 4.4-1.3 0-2.5.3-3.6 1 2.7 2.2 6.2 3.2 10 2.8Z" fill="url(#aol-user-gold)" opacity=".75"/></g>' +
    '<g class="aol-user-wing aol-user-wing-r">' +
    '<path d="M33 17c4.5-4.5 9-6.5 13.2-5.8-2 1.5-3.2 3.2-3.7 5.1 1.6-.1 3 .2 4.3 1-3 2.8-7 4.2-11.4 3.9Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M33.4 22.5c3.4-2.4 7-3.4 10.6-3-1.7 1.3-2.7 2.8-3.1 4.4 1.3 0 2.5.3 3.6 1-2.7 2.2-6.2 3.2-10 2.8Z" fill="url(#aol-user-gold)" opacity=".75"/></g>' +
    /* escudo */
    '<path d="M24 3.5 36 7.4v11.4c0 9.6-5.2 17.4-12 21.4-6.8-4-12-11.8-12-21.4V7.4Z" fill="url(#aol-user-dark)" stroke="url(#aol-user-gold)" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M24 7.4 32.6 10.2v8.6c0 7.4-3.8 13.6-8.6 16.9-4.8-3.3-8.6-9.5-8.6-16.9v-8.6Z" fill="none" stroke="rgba(240,199,94,.5)" stroke-width="1.1"/>' +
    /* elmo: cúpula + crista + viseira em T */
    '<path d="M24 9.8c4.6 0 7.8 3.2 7.8 7.8v6.2c0 3.4-1.4 6-3.6 7.8H19.8c-2.2-1.8-3.6-4.4-3.6-7.8v-6.2c0-4.6 3.2-7.8 7.8-7.8Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M24 6.2c1.8 1.6 2.7 3.4 2.7 5.4H21.3c0-2 .9-3.8 2.7-5.4Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M16.4 17.2c2.2-1 4.8-1.5 7.6-1.5s5.4.5 7.6 1.5l-.6 2.6c-2-.9-4.4-1.3-7-1.3s-5 .4-7 1.3Z" fill="#8a6420"/>' +
    '<path d="M18.9 20.6h10.2v2.4h-3.9v6.2h-2.4v-6.2h-3.9Z" fill="#171106"/>' +
    '<path d="M17.2 24.5c.4 2.4 1.5 4.4 3.2 5.9M30.8 24.5c-.4 2.4-1.5 4.4-3.2 5.9" stroke="#8a6420" stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M16.2 27.4c2.3 2.2 5 3.3 7.8 3.3s5.5-1.1 7.8-3.3l-1.5 3.4c-1.9 1.3-4 2-6.3 2s-4.4-.7-6.3-2Z" fill="url(#aol-user-gold)" opacity=".92"/>' +
    /* gema azul do AOL na testa */
    '<path class="aol-user-gem" d="M24 12.2l2.5 3.1L24 18.4l-2.5-3.1Z" fill="url(#aol-user-gem)" stroke="#d9f4ff" stroke-width=".8"/>' +
    '<path class="aol-user-shine" d="M17.5 10.5c-1.8 2.4-2.7 5.4-2.6 8.8" stroke="rgba(255,243,196,.85)" stroke-width="1.6" stroke-linecap="round"/></svg>';
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var wrap = document.createElement("div");
  wrap.className = "aol2-login";
  wrap.innerHTML =
    '<button type="button" class="aol2-login-btn" aria-haspopup="menu" aria-expanded="false">' +
    ICON + '<span class="aol2-login-nick">Entrar</span></button>' +
    '<div class="aol2-login-panel" role="menu" aria-label="Conta" hidden></div>';
  /* GECO: Entrar/nick depois de "Criar conta · ou" no topo. */
  inner.appendChild(wrap);
  var btn = wrap.querySelector(".aol2-login-btn");
  var nickEl = wrap.querySelector(".aol2-login-nick");
  var panel = wrap.querySelector(".aol2-login-panel");
  var info = null, busy = false;
  try {
    var cached = localStorage.getItem(NICK_KEY);
    if (cached && !saiuLocal()) info = { nick: cached, login: cached, sub: "" };
  } catch (e) { /* sem armazenamento */ }

  function post(action, body) {
    var stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 15000);
    var payload = Object.assign({}, body || {}, { idioma: "pt" });
    return fetch(API + "/conta/" + action, {
      method: "POST", credentials: "include", cache: "no-store",
      referrerPolicy: "origin", signal: stop.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (res.status === 401) return { ok: false, fora: true };
      if (res.status === 429) return { ok: false, erro: "Muitas tentativas. Espere alguns minutos." };
      if (!res.ok) return { ok: false, rede: true, erro: "Não foi possível falar com o servidor. Tente de novo daqui a pouco." };
      return res.json();
    }).catch(function () {
      return { ok: false, rede: true, erro: "Não foi possível falar com o servidor. Tente de novo daqui a pouco." };
    }).finally(function () { clearTimeout(timer); });
  }
  function infoDe(d) {
    var sub = d.personagem
      ? ("Level " + (d.level || "") + (d.classe ? " · " + d.classe : "")).trim()
      : (d.login || "");
    return { nick: d.personagem || d.login || "", login: d.login || "", sub: sub };
  }
  function guardar(next) {
    info = next;
    try {
      if (next) localStorage.setItem(NICK_KEY, next.nick);
      else localStorage.removeItem(NICK_KEY);
    } catch (e) { /* vale só nesta visita */ }
    render();
  }
  var ultimoConferir = 0, pausaAte = 0;
  function conferir() {
    /* Freio: conferir roda no load, ao abrir o painel e a cada foco da
       janela — sem pausa isso martela /conta/dados e alimenta o 429 do
       servidor. No máximo 1x a cada 30s; em 429, silêncio por 5 minutos. */
    var agora = Date.now();
    if (saiuLocal() || agora < pausaAte || agora - ultimoConferir < 30000) return Promise.resolve();
    ultimoConferir = agora;
    return post("dados").then(function (r) {
      if (r.ok) guardar(infoDe(r));
      else if (r.fora) guardar(null);
      else if (r.erro && /Muitas tentativas/.test(r.erro)) pausaAte = Date.now() + 300000;
    });
  }
  function render(erro) {
    btn.classList.toggle("on", !!info);
    nickEl.textContent = info ? info.nick : "Entrar";
    btn.setAttribute("aria-label", info ? "Conta de " + info.nick + " — opções da conta" : "Fazer login ou registrar");
    btn.title = info ? info.nick : "Fazer login";
    var erroHtml = erro ? '<p class="aol2-login-erro" role="alert">' + esc(erro) + "</p>" : "";
    if (info) {
      panel.innerHTML =
        '<div class="aol2-login-head">' + ICON + "<div>" +
        '<p class="aol2-login-title">' + esc(info.nick) + "</p>" +
        '<p class="aol2-login-sub">' + esc(info.sub || info.login) + "</p></div></div>" +
        '<div class="aol2-login-rule"></div>' +
        '<a class="aol2-login-cta gold" href="/gerenciar-conta">Gerenciar Conta</a>' +
        '<a class="aol2-login-cta ghost aol2-login-personagem" href="/personagem">Página do Personagem</a>' +
        '<p class="aol2-login-sub" style="text-align:center;margin-top:12px">Personagem, conquistas, inventário, amigos e segurança da conta.</p>' +
        erroHtml +
        '<button type="button" class="aol2-login-sair"' + (busy ? " disabled" : "") + ">" +
        (busy ? "Saindo…" : "Sair da conta") + "</button>";
      panel.querySelector(".aol2-login-sair").addEventListener("click", function () {
        if (busy) return;
        busy = true; render();
        /* Uma chamada só ao servidor, sem travar a saída: 429/erro de rede
           nunca mostra "muitas tentativas" nem mantém o jogador logado. */
        post("sair").then(function () {
          busy = false;
          try { localStorage.setItem(SAIU_KEY, "1"); } catch (e) {}
          limparCookiesSite();
          guardar(null);
        });
      });
    } else {
      panel.innerHTML =
        '<div class="aol2-login-head">' + ICON + "<div>" +
        '<p class="aol2-login-title">Fazer login</p>' +
        '<p class="aol2-login-sub">A mesma conta do jogo e do site.</p></div></div>' +
        '<form class="aol2-login-form" novalidate>' +
        '<div><label for="aol2-login-usuario">Login</label>' +
        '<input id="aol2-login-usuario" name="login" type="text" maxlength="16" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Seu login do jogo"></div>' +
        '<div><label for="aol2-login-senha">Senha</label>' +
        '<input id="aol2-login-senha" name="senha" type="password" maxlength="128" autocomplete="current-password" placeholder="Sua senha"></div>' +
        erroHtml +
        '<button type="submit" class="aol2-login-cta gold"' + (busy ? " disabled" : "") + ">" +
        (busy ? "Entrando…" : "Entrar") + "</button></form>" +
        '<div class="aol2-login-rule"></div>' +
        '<a class="aol2-login-cta ghost" href="/conta">Registrar — criar conta</a>' +
        '<a class="aol2-login-cta ghost aol2-login-personagem" href="/personagem">Página do Personagem</a>' +
        '<a class="aol2-login-link" href="/conta#senha">Esqueci a senha</a>';
      panel.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        if (busy) return;
        var login = panel.querySelector('[name="login"]').value.trim();
        var senha = panel.querySelector('[name="senha"]').value;
        if (!login || !senha) { render("Digite o login e a senha."); return; }
        busy = true; render();
        post("entrar", { login: login, senha: senha }).then(function (r) {
          if (!r.ok) {
            busy = false;
            render(r.erro || "Não foi possível entrar. Confira o login e a senha.");
            return null;
          }
          try { localStorage.removeItem(SAIU_KEY); } catch (e) {}
          return post("dados");
        }).then(function (d) {
          if (!d) return;
          busy = false;
          if (d.ok) {
            guardar(infoDe(d));
            try {
              if (sessionStorage.getItem("aol-loja-voltar-checkout") === "1") {
                sessionStorage.removeItem("aol-loja-voltar-checkout");
                if (/^\/loja/.test(location.pathname) || location.pathname === "/carrinho") {
                  location.href = "/loja#checkout";
                }
              }
            } catch (e) {}
          }
          else if (d.fora) render("O navegador bloqueou a sessão. Libere os cookies deste site e entre de novo.");
          else render(d.erro || "Não foi possível falar com o servidor.");
        });
      });
    }
  }
  btn.addEventListener("click", function () {
    var abrir = panel.hidden;
    panel.hidden = !abrir;
    btn.setAttribute("aria-expanded", String(abrir));
    if (abrir) conferir();
  });
  document.addEventListener("pointerdown", function (e) {
    if (!panel.hidden && !wrap.contains(e.target)) {
      panel.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) {
      panel.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
  });
  window.addEventListener("focus", conferir);
  render();
  conferir();
})();

/* Menu padronizado: marca o item da página atual no dropdown
   (mesmo destaque dourado do AOL 2 / Gerenciar Conta). */
(function () {
  var path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
  function mark() {
    document.querySelectorAll(".nav-links > a, .nav-drop-menu a, .nav-sub-menu a, .mobile-panel > a, .mobile-drop-menu a").forEach(function (a) {
      try {
        var p = new URL(a.href, location.origin).pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
        if (p === path && path !== "/") a.classList.add("active");
      } catch (e) {}
    });
  }
  mark();
  /* Menu é (re)montado pelo main.js quando o banco responde. */
  var tries = 0;
  var iv = setInterval(function () { mark(); if (++tries > 20) clearInterval(iv); }, 500);
})();
