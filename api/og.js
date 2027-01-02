/* AOL — serve as imagens de compartilhamento (og:image/twitter:image)
   de Youtubers, Mini Jogos e Apoiadores (artes do Kaue, 2027-01-02,
   JPEG 1200x630 otimizados e embutidos em base64 nos _og-*.js).
   URLs públicas (rewrite no vercel.json):
     /assets/og/youtubers.jpg
     /assets/og/mini-jogos.jpg
     /assets/og/apoiadores.jpg */
"use strict";

const IMAGENS = {
  "youtubers": require("./_og-youtubers.js"),
  "mini-jogos": require("./_og-mini-jogos.js"),
  "apoiadores": require("./_og-apoiadores.js"),
};

const emblemaMestre = require("./_emblema-mestre.js");
module.exports = (req, res) => {
  const _u = new URL(req.url, "https://www.adventureofliberty.com");
  if (_u.searchParams.get("img") === "emblema-mestre") return emblemaMestre(req, res);
  const url = new URL(req.url, "https://www.adventureofliberty.com");
  const nome = String(url.searchParams.get("img") || "").replace(/\.jpg$/, "");
  const b64 = IMAGENS[nome];
  if (!b64) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end("Imagem não encontrada.");
  }
  const buf = Buffer.from(b64, "base64");
  res.statusCode = 200;
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Content-Length", buf.length);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.end(buf);
};
