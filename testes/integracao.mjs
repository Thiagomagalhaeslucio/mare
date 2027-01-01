// Usa o YouTube de verdade. Rodar com: NAVEGADOR=zen-browser npm run test:navegador
// Cada parte abre o próprio navegador: node testes/integracao.mjs tempo|salto|bloqueios|abas|navegacao|idiomas|painel
import { abrir, espera } from "./navegador.mjs";
import { mkdirSync } from "node:fs";
const UUID = "11111111-2222-4333-8444-555555555555", BASE = `moz-extension://${UUID}/`;
const fotos = process.env.FOTOS; if (fotos) mkdirSync(fotos, { recursive: true });
const nav = await abrir({ prefs: { "extensions.webextensions.uuids": JSON.stringify({ "mare@theks.local": UUID }) } });
let falhas = 0;
const parte = process.argv[2];
const ok = (nome, cond, info = "") => { if (!cond) falhas++; console.log(cond ? "ok   " : "FALHA", nome, info); };
const EN = "CAB7RZuv37Y", PT = "oHB7A_9tuQY", SEM = "n9Y2Eb4BaSg", DUB = "CT6vkRnX8rM";
try {
  console.log(nav.versao);
  await nav.instalar(new URL("../extensao", import.meta.url).pathname);
  const painel = await nav.aba(); await nav.ir(painel, BASE + "painel.html");
  const popup = await nav.aba(); await nav.ir(popup, BASE + "popup.html");
  const yt = await nav.aba();
  await nav.js(painel, `window.abasYt=async()=>{const r=[];for(const t of await browser.tabs.query({}))if(await browser.tabs.sendMessage(t.id,{tipo:'estado'}).catch(()=>null))r.push(t);return r}`);
  const pedir = (m) => nav.js(painel, `return (await browser.runtime.sendMessage(${JSON.stringify(m)})) ?? null`);
  const ms = async (id) => { const { dias } = await pedir({ tipo: "dados" }); return Object.values(dias).reduce((s, d) => s + (d[id]?.ms ?? 0), 0); };
  const estado = async () => (await nav.js(painel, `const r=[];for(const t of await browser.tabs.query({})){const e=await browser.tabs.sendMessage(t.id,{tipo:'estado'}).catch(()=>null);if(e)r.push(e)}return r`));
  const V = `const p=document.getElementById('movie_player'),v=p.querySelector('video');`;
  const tocar = async (c, id) => {
    await nav.ir(c, `https://www.youtube.com/watch?v=${id}`);
    for (let i = 0; i < 75; i++) { await espera(1000); await nav.pularAnuncio(c); if (await nav.js(c, `const p=document.getElementById('movie_player'),v=p?.querySelector('video');if(!v)return false;if(v.paused)v.play().catch(()=>{});p.unMute?.();return !p.classList.contains('ad-showing')&&v.readyState>2&&!v.paused&&v.currentTime>0.5`)) return; }
    throw new Error("não tocou: " + id + " " + JSON.stringify(await nav.js(c, `const p=document.getElementById("movie_player"),v=p?.querySelector("video");return [p?.className.match(/ad-\\w+/g),v?.readyState,v?.paused,v?.currentTime,document.visibilityState,document.querySelector(".ytp-error")?.innerText]`)));
  };
  // mede quanto foi creditado em comparação ao relógio
  const medir = async (id, s, f) => { await espera(1200); const a = await ms(id), t = Date.now(); await f?.(); await espera(s * 1000); const b = await ms(id); return [b - a, Date.now() - t]; };
  const perto = ([c, r]) => Math.abs(c - r) < 1700;

  let m, e;
  const semAnuncio = async () => { for (let i = 0; i < 75 && await nav.js(yt, `return document.getElementById('movie_player').classList.contains('ad-showing')`); i++) { await nav.pularAnuncio(yt); await espera(1000); } };
  if (parte === "tempo") {
await tocar(yt, EN);
  m = await medir(EN, 10); ok("inglês conta em tempo real", perto(m), m);
  m = await medir(EN, 10, () => nav.js(yt, V + `p.setPlaybackRate(2)`)); ok("2x conta tempo real", perto(m), m);
  m = await medir(EN, 10, () => nav.js(yt, V + `p.setPlaybackRate(1.5)`)); ok("1,5x conta tempo real", perto(m), m);
}
  if (parte === "salto") {
  await tocar(yt, EN); await espera(11000);
  m = await medir(EN, 8, () => nav.js(yt, V + `p.seekTo(Math.max(0,v.currentTime-10))`)); ok("voltar o vídeo segue contando", perto(m), m);
  m = await medir(EN, 8, () => nav.js(yt, V + `p.seekTo(v.currentTime+5)`)); ok("avançar não infla", m[0] <= m[1] + 300 && m[0] > 4000, m);
  }
  if (parte === "bloqueios") {
  await tocar(yt, EN);
  const parado = async (nome, liga, desliga, motivo) => { await nav.js(yt, V + liga); await espera(1500); const r = await medir(EN, 5); const e = (await estado())[0]; ok(nome, r[0] === 0 && e.motivo === motivo, [r[0], e.motivo]); await nav.js(yt, V + desliga); await espera(1500); };
  await parado("pausado não conta", "v.pause()", "v.play().catch(()=>{})", "pausado");
  await parado("mudo não conta", "v.muted=true", "v.muted=false", "sem-som");
  await parado("anúncio não conta", "p.classList.add('ad-showing')", "p.classList.remove('ad-showing')", "anuncio");

  await nav.js(painel, `const t=(await abasYt())[0];await browser.tabs.update(t.id,{muted:true})`); await espera(1500);
  m = await medir(EN, 5); ok("aba silenciada não conta", m[0] === 0, [m[0], (await estado())[0].motivo]);
  await nav.js(painel, `const t=(await abasYt())[0];await browser.tabs.update(t.id,{muted:false})`);

  }
  if (parte === "abas") {
  await tocar(yt, EN);
  await nav.js(painel, `await browser.tabs.update((await browser.tabs.getCurrent()).id,{active:true})`);
  m = await medir(EN, 10); ok("segundo plano conta", perto(m), m);

  await nav.js(yt, V + "v.pause()"); const yt2 = await nav.aba(); await tocar(yt2, "CAB7RZuv37Y"); await nav.js(yt, V + "v.play().catch(()=>{})");
  await espera(1500); const total = async () => (await pedir({ tipo: "resumo" })).totais.hoje;
  let a = await total(), t = Date.now(); await espera(10000); m = [await total() - a, Date.now() - t];
  ok("duas abas não contam em dobro", perto(m), [...m, (await estado()).map((e) => e.motivo)]);
  await nav.js(yt, V + "v.pause()"); await espera(2500); m = await medir(EN, 6); ok("a outra aba assume", perto(m), m);
  await nav.fechar(yt2);

  }
  if (parte === "navegacao") {
  await tocar(yt, EN); await nav.js(yt, "window.__marca=1");
  let novo = null;
  for (let i = 0; i < 20 && !novo; i++) { novo = await nav.js(yt, `const a=[...document.querySelectorAll('ytd-watch-next-secondary-results-renderer a[href*="/watch?v="]')].find(a=>!a.href.includes('${EN}'));a?.click();return a?new URL(a.href).searchParams.get('v'):null`); await espera(1000); }
  await espera(4000); await semAnuncio(); await espera(1500); e = (await estado())[0];
  ok("navegação interna troca o vídeo", await nav.js(yt, "return window.__marca===1") && e.video?.id === novo, [novo, e.video?.id, e.motivo]);

  }
  if (parte === "idiomas") {
await tocar(yt, PT); await espera(4000); e = (await estado())[0]; ok("português não conta", await ms(PT) === 0 && e.motivo === "outro-idioma", e.motivo);
  // Este vídeo costuma abrir com anúncio real: aproveita para conferir que ele não conta.
  await nav.ir(yt, "https://www.youtube.com/watch?v=" + DUB);
  for (let i = 0, real = false; i < 15 && !real; i++) { await espera(1000); real = await nav.js(yt, V.replace("p.query", "p?.query") + `return !!(p?.classList.contains('ad-showing')&&v.currentTime>3)`); if (real) { e = (await estado())[0]; ok("anúncio real não conta", e.motivo === "anuncio" && await ms(DUB) === 0, e.motivo); } }
  await semAnuncio();
  await espera(1500);
  for (const [l, conta] of [["en", true], ["pt", false]]) { await nav.js(yt, V + `p.setAudioTrack(p.getAvailableAudioTracks().find(a=>a.getLanguageInfo().id.startsWith('${l}')))`); await espera(3000); await semAnuncio(); await espera(1500); e = (await estado())[0]; ok(`dublado, faixa ${l}`, e.conta === conta, e.motivo); }

  await tocar(yt, SEM); await espera(3000); e = (await estado())[0]; ok("sem legenda não conta", await ms(SEM) === 0 && e.motivo === "indefinido", e.motivo);
  // o popup real mira a aba ativa; aberto como aba, simula a resposta da aba do vídeo
  await nav.js(popup, `let alvo;for(const t of await browser.tabs.query({}))if(await browser.tabs.sendMessage(t.id,{tipo:'estado'}).catch(()=>null))alvo=t;browser.tabs.query=async()=>[alvo]`).catch((x) => console.log(x.message));
  await espera(2500);
  const textoPopup = () => nav.js(popup, `return document.querySelector('main').innerText.replace(/\\n+/g,' | ')`);
  console.log("     popup:", await textoPopup()); if (fotos) await nav.foto(popup, fotos + "/popup-indefinido.png");
  await nav.js(popup, `[...document.querySelectorAll('button')].find(b=>b.textContent==='Sempre inglês').click()`);
  await espera(6000); ok("botão sempre inglês passa a contar", await ms(SEM) > 2000, await ms(SEM));
  console.log("     popup:", await textoPopup()); if (fotos) await nav.foto(popup, fotos + "/popup-contando.png");
  await nav.fechar(yt);

  }
  if (parte === "painel") {
// painel, com dados fictícios
  await espera(4000); const real = await pedir({ tipo: "dados" });
  const dias = {}; for (let i = 0; i < 75; i++) { if (i === 23 || i === 31) continue; const d = new Date(); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`; dias[k] = { aaaaaaaaaaa: { titulo: "Exemplo de vídeo em inglês com um título razoavelmente comprido para testar o corte", canal: "Canal A", canalId: "UC" + "a".repeat(22), ms: (20 + (i * 37) % 90) * 60000 }, bbbbbbbbbbb: { titulo: "<img src=x onerror=alert(1)>", canal: "Canal B", canalId: "UC" + "b".repeat(22), ms: (5 + (i * 13) % 30) * 60000 } }; }
  await pedir({ tipo: "importar", substituir: true, backup: { formato: "mare", versao: 1, dias, regras: real.regras } });
  await nav.ir(painel, BASE + "painel.html"); await espera(1200);
  ok("título não vira HTML", await nav.js(painel, `return !document.querySelector('img[src=x]')`));
  const soma = () => nav.js(painel, `return document.querySelector('#geral').textContent+' / '+document.querySelector('#sequencia').textContent+' / barras '+document.querySelectorAll('.dia i').length`);
  console.log("     painel:", await soma());
  if (fotos) { await nav.cmd("browsingContext.setViewport", { context: painel, viewport: { width: 1000, height: 1300 } }); await nav.foto(painel, fotos + "/painel.png"); }
  const B = (t) => `[...document.querySelectorAll('.registro button')].find(b=>b.textContent==='${t}')`;
  await nav.js(painel, B("Corrigir") + `.click();await new Promise(f=>setTimeout(f,100));const i=document.querySelector('.registro input');i.value='12.5';i.form.requestSubmit()`); await espera(700);
  const hoje = Object.keys(dias)[0]; let d = (await pedir({ tipo: "dados" })).dias[hoje]; ok("corrigir registro", Object.values(d).some((r) => r.ms === 750000));
  await nav.js(painel, B("Apagar") + `.click();` + B("Confirmar") + `.click()`); await espera(700);
  d = (await pedir({ tipo: "dados" })).dias[hoje]; ok("apagar registro", Object.keys(d).length === 1);
  const antes = await pedir({ tipo: "dados" });
  const bk = await nav.js(painel, `let b;const o=URL.createObjectURL;URL.createObjectURL=x=>{b=x;return o.call(URL,x)};document.getElementById('exportar').click();await new Promise(f=>setTimeout(f,800));return JSON.parse(await b.text())`);
  await pedir({ tipo: "importar", substituir: true, backup: { formato: "mare", versao: 1, dias: {} } });
  ok("substituir limpa", Object.keys((await pedir({ tipo: "dados" })).dias).length === 0);
  await nav.js(painel, `const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(JSON.stringify(bk))}],'b.json'));const i=document.getElementById('arquivo');i.files=dt.files;i.dispatchEvent(new Event('change'));await new Promise(f=>setTimeout(f,400));document.getElementById('juntar').click()`); await espera(900);
  const ordenar = (x) => JSON.stringify(x, (_, v) => v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort()) : v);
  ok("exportar e importar devolve tudo", ordenar(await pedir({ tipo: "dados" })) === ordenar(antes));
}
  } catch (x) { falhas++; console.log("ERRO", x); } finally { await nav.encerrar(); }
console.log(falhas ? `${falhas} falha(s)` : "tudo passou"); process.exit(falhas ? 1 : 0);
