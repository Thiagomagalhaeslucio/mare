// Único lugar que grava. Cada dia fica em uma chave própria: "dia:AAAA-MM-DD".
const PREFIXO = "dia:";
const VALIDADE_DONO = 3500;
const INTERVALO_GRAVACAO = 5000;

let dono = null; // aba que está contando: { aba, em }
let pendentes = new Map();
let gravacao = null;
let fila = Promise.resolve();

// Uma operação por vez, para nenhuma sobrescrever a outra.
const emFila = (f) => { const r = fila.then(f); fila = r.catch(() => {}); return r; };

function tique({ ms, parou, video }, aba) {
  const agora = Date.now();
  if (aba.mutedInfo?.muted) { if (dono?.aba === aba.id) dono = null; return { recusa: "aba-silenciada" }; }
  if (dono && dono.aba !== aba.id) {
    if (!dono.livre && agora - dono.em < VALIDADE_DONO) return { recusa: "outra-aba" };
    ms = Math.min(ms, agora - dono.em); // ao assumir, não repete o trecho já contado
  }
  dono = { aba: aba.id, em: agora, livre: parou };
  if (!(ms > 0) || !Mare.videoValido(video.id)) return {};
  const dia = Mare.chaveDia();
  const chave = dia + "|" + video.id;
  const p = pendentes.get(chave) ?? { dia, video, ms: 0 };
  p.ms += Math.min(ms, VALIDADE_DONO * 2);
  p.video = video;
  pendentes.set(chave, p);
  gravacao ??= setTimeout(gravar, INTERVALO_GRAVACAO);
  return {};
}

function gravar() {
  clearTimeout(gravacao);
  gravacao = null;
  return emFila(async () => {
    if (!pendentes.size) return;
    const lote = pendentes;
    pendentes = new Map();
    try {
      const chaves = [...new Set([...lote.values()].map((p) => PREFIXO + p.dia))];
      const dados = await browser.storage.local.get(chaves);
      for (const { dia, video, ms } of lote.values()) {
        const registros = (dados[PREFIXO + dia] ??= {});
        const { id, titulo, canal, canalId } = video;
        registros[id] = { titulo, canal, canalId, ms: (registros[id]?.ms ?? 0) + ms };
      }
      await browser.storage.local.set(dados);
    } catch (e) {
      // Falhou (disco cheio, por exemplo): devolve o lote para tentar de novo.
      for (const [k, p] of lote) { const q = pendentes.get(k); q ? (q.ms += p.ms) : pendentes.set(k, p); }
      gravacao ??= setTimeout(gravar, INTERVALO_GRAVACAO);
      throw e;
    }
  });
}

async function lerTudo() {
  await gravar();
  const tudo = await browser.storage.local.get(null);
  const dias = {};
  for (const [k, v] of Object.entries(tudo)) if (k.startsWith(PREFIXO)) dias[k.slice(PREFIXO.length)] = v;
  return { dias, regras: tudo.regras ?? {} };
}

const mudarDia = (dia, f) => gravar().then(() => emFila(async () => {
  const chave = PREFIXO + dia;
  const registros = (await browser.storage.local.get(chave))[chave] ?? {};
  f(registros);
  if (Object.keys(registros).length) await browser.storage.local.set({ [chave]: registros });
  else await browser.storage.local.remove(chave);
}));

const acoes = {
  tique: (m, aba) => tique(m, aba),
  parou: (_, aba) => { if (dono?.aba === aba.id) dono.livre = true; },
  resumo: async () => ({
    totais: Mare.totais((await lerTudo()).dias),
    aba: dono && !dono.livre && Date.now() - dono.em < VALIDADE_DONO ? dono.aba : null,
  }),
  dados: lerTudo,
  apagar: ({ dia, id }) => mudarDia(dia, (r) => { delete r[id]; }),
  corrigir: ({ dia, id, ms }) => {
    if (!Number.isFinite(ms) || ms < 0 || ms > Mare.DIA_MS) throw new Error("Tempo inválido.");
    return mudarDia(dia, (r) => { if (r[id]) r[id].ms = Math.round(ms); });
  },
  regra: ({ canalId, nome, regra }) => emFila(async () => {
    if (!Mare.canalValido(canalId)) throw new Error("Canal inválido.");
    const { regras = {} } = await browser.storage.local.get("regras");
    if (regra) regras[canalId] = { nome, regra }; else delete regras[canalId];
    await browser.storage.local.set({ regras });
  }),
  importar: async ({ backup, substituir }) => {
    const novo = Mare.lerBackup(backup);
    const atual = await lerTudo();
    return emFila(async () => {
      const final = substituir ? novo : Mare.juntar(atual, novo);
      const gravarIsto = { regras: final.regras };
      for (const [dia, r] of Object.entries(final.dias)) gravarIsto[PREFIXO + dia] = r;
      await browser.storage.local.set(gravarIsto); // grava antes de remover: uma falha não apaga nada
      const sobras = Object.keys(atual.dias).filter((d) => !(d in final.dias)).map((d) => PREFIXO + d);
      if (sobras.length) await browser.storage.local.remove(sobras);
    });
  },
};

browser.runtime.onMessage.addListener((m, remetente) => {
  const acao = Object.hasOwn(acoes, m?.tipo) && acoes[m.tipo];
  if (acao) return (async () => acao(m, remetente.tab))();
});
browser.runtime.onSuspend?.addListener(() => { gravar(); });
