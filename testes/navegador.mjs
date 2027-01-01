// Dirige um Firefox de verdade por WebDriver BiDi, com perfil temporário e sem dependências.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const espera = (ms) => new Promise((f) => setTimeout(f, ms));

export async function abrir({ binario = process.env.NAVEGADOR || "firefox", prefs = {} } = {}) {
  const perfil = mkdtempSync(join(tmpdir(), "mare-"));
  const todas = { "media.autoplay.default": 0, "media.volume_scale": "0.0", "intl.accept_languages": "pt-BR, pt", ...prefs };
  writeFileSync(join(perfil, "user.js"), Object.entries(todas).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join("\n"));
  const proc = spawn(binario, ["--headless", "--no-remote", "--remote-allow-system-access", "--profile", perfil, "--remote-debugging-port", "0"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((ok, erro) => {
    let txt = "";
    const t = setTimeout(() => erro(new Error("navegador não abriu: " + txt.slice(-500))), 40000);
    proc.stderr.on("data", (d) => { txt += d; const m = txt.match(/WebDriver BiDi listening on (ws:\S+)/); if (m) { clearTimeout(t); ok(m[1]); } });
  });
  const ws = new WebSocket(url + "/session");
  await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro; });
  let n = 0; const pend = new Map();
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); const p = pend.get(m.id); if (!p) return; pend.delete(m.id); m.type === "error" ? p.erro(new Error(m.error + ": " + m.message)) : p.ok(m.result); };
  const cmd = (method, params = {}) => new Promise((ok, erro) => { const id = ++n; const t = setTimeout(() => { pend.delete(id); erro(new Error("sem resposta: " + method)); }, 20000); const fim = (f) => (x) => { clearTimeout(t); f(x); }; pend.set(id, { ok: fim(ok), erro: fim(erro) }); ws.send(JSON.stringify({ id, method, params })); });
  const sessao = await cmd("session.new", { capabilities: {} });
  const js = async (context, codigo) => {
    const r = await cmd("script.evaluate", { target: { context }, awaitPromise: true, userActivation: true, expression: `(async()=>JSON.stringify(await (async()=>{${codigo}})()))()` });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text);
    return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
  };
  // Clique de mouse real: o botão "Pular" ignora cliques por script.
  const pularAnuncio = async (context) => {
    const pos = await js(context, `const r=document.querySelector('.ytp-skip-ad-button')?.getBoundingClientRect();return r?.width?[Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]:null`);
    if (pos) await cmd("input.performActions", { context, actions: [{ type: "pointer", id: "rato", actions: [{ type: "pointerMove", x: pos[0], y: pos[1] }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] }).catch(() => {});
  };
  return {
    js, pularAnuncio, cmd, versao: sessao.capabilities.browserName + " " + sessao.capabilities.browserVersion,
    instalar: (path) => cmd("webExtension.install", { extensionData: { type: "path", path } }),
    aba: async () => (await cmd("browsingContext.create", { type: "tab" })).context,
    ir: (context, url) => cmd("browsingContext.navigate", { context, url, wait: "interactive" }),
    fechar: (context) => cmd("browsingContext.close", { context }),
    foto: async (context, arquivo) => writeFileSync(arquivo, Buffer.from((await cmd("browsingContext.captureScreenshot", { context })).data, "base64")),
    encerrar: async () => { await cmd("browser.close").catch(() => {}); await espera(1500); proc.kill(); rmSync(perfil, { recursive: true, force: true }); },
  };
}
