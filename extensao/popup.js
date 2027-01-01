import { el, pedir } from "./lib/tela.js";

const $ = (id) => document.getElementById(id);
const nomes = new Intl.DisplayNames("pt-BR", { type: "language" });
const nomeIdioma = (c) => { try { return nomes.of(c); } catch { return c; } };

const motivos = {
  "ingles": () => "Áudio em inglês.",
  "canal-sempre": () => "Canal marcado como sempre inglês.",
  "canal-nunca": () => "Canal marcado como nunca contar.",
  "outro-idioma": (e) => `Áudio em ${nomeIdioma(e.video.idioma)}.`,
  "indefinido": () => "Não deu para detectar o idioma.",
  "anuncio": () => "Anúncio em exibição.",
  "pausado": () => "Vídeo pausado.",
  "sem-som": () => "Vídeo sem som.",
  "aba-silenciada": () => "Aba silenciada.",
  "carregando": () => "Vídeo carregando.",
  "outra-aba": () => "Outra aba já está contando.",
  "sem-video": () => "Abra um vídeo no YouTube.",
};

const estadoDaAba = (id) => browser.tabs.sendMessage(id, { tipo: "estado" }).catch(() => null);

function acoesDoCanal(e) {
  const marcar = (texto, regra, classe = "") => el("button", {
    type: "button", className: classe, textContent: texto,
    onclick: async () => { await pedir("regra", { canalId: e.video.canalId, nome: e.video.canal, regra }); atualizar(); },
  });
  if (!Mare.canalValido(e.video.canalId)) return [];
  if (e.regra) return [el("span", { className: "suave", textContent: e.regra === "sempre" ? "Sempre inglês" : "Nunca contar" }), marcar("Desfazer", null, "link")];
  if (!e.video.idioma) return [marcar("Sempre inglês", "sempre", "principal"), marcar("Nunca contar", "nunca")];
  if (e.video.idioma === "en") return [marcar("Nunca contar este canal", "nunca", "link")];
  return [];
}

let desenhoAnterior = "";
async function atualizar() {
  const { totais, aba } = await pedir("resumo");
  const [ativa] = await browser.tabs.query({ active: true, currentWindow: true });
  let e = ativa && await estadoDaAba(ativa.id);
  if (!e?.video && aba != null) e = await estadoDaAba(aba);
  e ??= { conta: false, motivo: "sem-video" };

  for (const k of ["hoje", "semana", "mes"]) $(k).textContent = Mare.formatar(totais[k]);
  const desenho = JSON.stringify(e);
  if (desenho === desenhoAnterior) return; // não recria botões à toa: preserva o foco do teclado
  desenhoAnterior = desenho;
  document.body.classList.toggle("contando", e.conta);
  $("status").textContent = e.conta ? "Contando" : "Não está contando";
  $("motivo").textContent = (motivos[e.motivo] ?? motivos.carregando)(e);
  $("video").hidden = !e.video;
  if (e.video) {
    $("titulo").textContent = $("titulo").title = e.video.titulo;
    $("canal").textContent = e.video.canal;
    $("acoes").replaceChildren(...acoesDoCanal(e));
  }
}

$("painel").onclick = async () => { await browser.tabs.create({ url: browser.runtime.getURL("painel.html") }); window.close(); };
atualizar();
setInterval(atualizar, 1000);
