// Gera as imagens do README com dados fictícios: NAVEGADOR=zen-browser node testes/capturas.mjs
import { abrir, espera } from "./navegador.mjs";
const UUID = "11111111-2222-4333-8444-555555555555", BASE = `moz-extension://${UUID}/`;
const IMG = new URL("../docs/img/", import.meta.url).pathname;
const nav = await abrir({ prefs: { "extensions.webextensions.uuids": JSON.stringify({ "mare@theks.local": UUID }), "ui.systemUsesDarkTheme": Number(process.env.ESCURO ?? 0), "layout.css.prefers-color-scheme.content-override": process.env.ESCURO ? 0 : 1 } });
const videos = [["How Tides Actually Work", "Harbor Science"], ["A Calm Guide to Linux Permissions", "Terminal Tales"], ["Cooking Bread With My Grandmother", "Slow Kitchen"], ["Why Bridges Hum in the Wind", "Harbor Science"], ["Networking Basics, Explained Simply", "Terminal Tales"]];
const canais = [...new Set(videos.map((v) => v[1]))];
const canalId = (c) => "UC" + String(canais.indexOf(c)).repeat(22);
const dias = {};
for (let i = 0; i < 170; i++) {
  if (i % 19 === 17 || (i > 60 && i % 4 === 1)) continue;
  const d = new Date(); d.setDate(d.getDate() - i);
  const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`;
  dias[k] = {};
  for (const n of [i % 5, (i * 2 + 1) % 5]) dias[k]["exemplo000" + n] = { titulo: videos[n][0], canal: videos[n][1], canalId: canalId(videos[n][1]), ms: (3 + (i * 29 + n * 17) % 47) * 60000 };
}
try {
  await nav.instalar(new URL("../extensao", import.meta.url).pathname);
  const c = await nav.aba();
  const tela = (width, height) => nav.cmd("browsingContext.setViewport", { context: c, viewport: { width, height } });
  await nav.ir(c, BASE + "painel.html");
  await nav.js(c, `await browser.runtime.sendMessage(${JSON.stringify({ tipo: "importar", substituir: true, backup: { formato: "mare", versao: 1, dias } })})`);
  await tela(860, 1240); await espera(1200); await nav.foto(c, IMG + "painel.png");
  if (process.env.EXTRA) { await tela(430, 1500); await espera(500); await nav.foto(c, process.env.EXTRA); }
  await nav.ir(c, BASE + "popup.html"); await tela(320, 312);
  const estado = { conta: true, motivo: "ingles", video: { titulo: videos[0][0], canal: videos[0][1], canalId: canalId(videos[0][1]), idioma: "en" } };
  await nav.js(c, `browser.tabs.query=async()=>[{id:1}];browser.tabs.sendMessage=async()=>(${JSON.stringify(estado)})`);
  await espera(2200); await nav.foto(c, IMG + "popup.png");
} finally { await nav.encerrar(); }
