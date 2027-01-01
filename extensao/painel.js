import { el, pedir } from "./lib/tela.js";

const $ = (id) => document.getElementById(id);
const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });
const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const dataLonga = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const nomeMes = (d) => mesCurto.format(d).replace(".", "");
let dados = { dias: {}, regras: {} };
let periodo = 30;
let diasVisiveis = 7;
let editando = null; // "dia|id"

const botao = (texto, onclick, className = "link") => el("button", { type: "button", className, textContent: texto, onclick });
const vazio = (texto) => el("p", { className: "suave", textContent: texto });

function avisar(texto, erro = false) { $("aviso").textContent = texto; $("aviso").className = erro ? "erro" : ""; }

function desenharGrafico() {
  for (const b of $("periodos").children) b.setAttribute("aria-pressed", String(Number(b.dataset.dias) === periodo));
  const hoje = new Date();
  const pontos = Array.from({ length: periodo }, (_, i) => {
    const d = Mare.somarDias(hoje, i - periodo + 1);
    return { d, ms: Mare.totalDia(dados.dias[Mare.chaveDia(d)]) };
  });
  const maior = Math.max(...pontos.map((p) => p.ms));
  // Topo da escala: o primeiro valor redondo, em minutos, que cabe o maior dia
  const maiorMin = maior / 60_000;
  const topoMin = [10, 20, 30, 60, 120, 180, 240, 360, 480, 720, 1080, 1440].find((m) => m >= maiorMin) ?? 1440;
  const passoRotulo = { 7: 1, 30: 7, 90: 21 }[periodo];
  $("grafico").replaceChildren(
    ...[1, .5, 0].map((f) => el("div", { className: "guia", style: `bottom:${f * 100}%` }, el("span", { textContent: f ? Mare.formatar(topoMin * f * 60_000) : "0" }))),
    el("div", { className: "barras" }, ...pontos.map(({ d, ms }, i) => {
      const texto = `${dataCurta.format(d)}: ${ms ? Mare.formatar(ms) : "nada"}`;
      const alvo = el("div", { className: "dia", tabIndex: 0, role: "img", "aria-label": texto });
      if (ms) alvo.append(el("i", { style: `height:max(2px, ${ms / (topoMin * 600)}%)` }));
      if ((periodo - 1 - i) % passoRotulo === 0) alvo.append(el("small", { textContent: dataCurta.format(d) }));
      alvo.append(el("b", { textContent: texto }));
      return alvo;
    })),
  );
}

function desenharMapa() {
  const semanas = Mare.semanas(dados.dias, 26);
  const ativos = semanas.flat().filter((d) => d.ms > 0).length;
  $("mapa").setAttribute("aria-label", `${ativos} ${ativos === 1 ? "dia" : "dias"} com inglês nas últimas 26 semanas. Os valores de cada dia estão em Registros.`);
  $("mapa").replaceChildren(...semanas.map((dias, i) => {
    const coluna = el("div", {}, ...dias.map(({ data, ms }) => el("span", {},
      el("i", { "data-nivel": Mare.nivel(ms) }),
      el("b", { textContent: `${dataCurta.format(data)}: ${ms ? Mare.formatar(ms) : "nada"}` }))));
    // Nome do mês na semana em que ele começa; na última coluna não caberia.
    const primeiro = dias.find((d) => d.data.getDate() === 1);
    if (primeiro && i < semanas.length - 1) coluna.append(el("small", { textContent: nomeMes(primeiro.data) }));
    return coluna;
  }));
}

const linhasRanking = (itens) => {
  const maior = Math.max(...itens.map((x) => x.ms));
  return itens.map((x) => el("li", {},
    el("span", { className: "corta", textContent: x.nome }),
    el("span", { className: x.ms ? "" : "suave", textContent: x.ms ? Mare.formatar(x.ms) : "nada" }),
    x.ms ? el("i", { style: `width:${x.ms / maior * 100}%` }) : null));
};

function desenharRankings() {
  $("meses").replaceChildren(...linhasRanking(Mare.meses(dados.dias, 6).map((m) => ({ nome: nomeMes(m.inicio), ms: m.ms }))));
  const canais = Mare.canais(dados.dias).slice(0, 6).map((c) => ({ nome: c.canal || "Canal sem nome", ms: c.ms }));
  $("canais").replaceChildren(...(canais.length ? linhasRanking(canais) : [vazio("Nenhum canal ainda. Assista a um vídeo em inglês com a aba tocando.")]));
}

function linhaRegistro(dia, id, r) {
  const info = el("div", {},
    el("p", { className: "corta" }, el("a", { href: `https://www.youtube.com/watch?v=${id}`, target: "_blank", rel: "noreferrer", textContent: r.titulo || id })),
    el("p", { className: "suave corta", textContent: r.canal }));
  if (editando === `${dia}|${id}`) {
    const campo = el("input", { type: "number", min: 0, max: 1440, step: "any", required: true, value: Math.round(r.ms / 6000) / 10, "aria-label": "Minutos" });
    const form = el("form", {
      onsubmit: async (ev) => {
        ev.preventDefault();
        await pedir("corrigir", { dia, id, ms: campo.valueAsNumber * 60_000 });
        editando = null; await carregar();
      },
    }, campo, "min", el("button", { className: "principal", textContent: "Salvar" }), botao("Cancelar", () => { editando = null; desenharRegistros(); }));
    queueMicrotask(() => campo.select());
    return el("div", { className: "registro" }, info, form);
  }
  const apagar = botao("Apagar", async () => {
    if (!apagar.dataset.certeza) {
      apagar.dataset.certeza = "1"; apagar.textContent = "Confirmar";
      apagar.onblur = () => { delete apagar.dataset.certeza; apagar.textContent = "Apagar"; };
      return;
    }
    await pedir("apagar", { dia, id }); await carregar();
  });
  return el("div", { className: "registro" }, info, el("span", { textContent: Mare.formatar(r.ms) }),
    botao("Corrigir", () => { editando = `${dia}|${id}`; desenharRegistros(); }), apagar);
}

function desenharRegistros() {
  const todos = Object.keys(dados.dias).sort().reverse();
  $("registros").replaceChildren(...(todos.length ? todos.slice(0, diasVisiveis).flatMap((dia) => [
    el("h3", {}, el("span", { textContent: dataLonga.format(Mare.deChave(dia)) }), el("span", { textContent: Mare.formatar(Mare.totalDia(dados.dias[dia])) })),
    ...Object.entries(dados.dias[dia]).sort((a, b) => b[1].ms - a[1].ms).map(([id, r]) => linhaRegistro(dia, id, r)),
  ]) : [vazio("Nada registrado ainda.")]));
  $("mais").hidden = todos.length <= diasVisiveis;
}

function desenharRegras() {
  const lista = Object.entries(dados.regras).sort((a, b) => a[1].nome.localeCompare(b[1].nome));
  $("bloco-regras").hidden = !lista.length;
  $("regras").replaceChildren(...lista.map(([canalId, r]) => el("li", {},
    el("span", { className: "corta", textContent: r.nome || canalId }),
    el("span", { className: "suave", textContent: r.regra === "sempre" ? "Sempre inglês" : "Nunca contar" }),
    botao("Remover", async () => { await pedir("regra", { canalId, regra: null }); await carregar(); }))));
}

async function carregar() {
  dados = await pedir("dados");
  const n = Mare.sequencia(dados.dias);
  const totais = Mare.totais(dados.dias);
  for (const k of ["hoje", "semana", "mes", "geral"]) $(k).textContent = Mare.formatar(totais[k]);
  $("media").textContent = Mare.formatar(Mare.mediaDiaria(dados.dias));
  $("sequencia").textContent = n === 1 ? "1 dia" : `${n} dias`;
  desenharMapa(); desenharGrafico(); desenharRankings(); desenharRegras();
  if (!editando) desenharRegistros();
}

$("periodos").onclick = (ev) => { if (ev.target.dataset.dias) { periodo = Number(ev.target.dataset.dias); desenharGrafico(); } };
$("mais").onclick = () => { diasVisiveis += 14; desenharRegistros(); };

$("exportar").onclick = async () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(Mare.criarBackup(await pedir("dados")), null, 2)], { type: "application/json" }));
  el("a", { href: url, download: `mare-${Mare.chaveDia()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  avisar("Backup exportado.");
};

let backup = null;
const fecharEscolha = () => { backup = null; $("escolha").hidden = true; $("arquivo").value = ""; };
$("importar").onclick = () => $("arquivo").click();
$("cancelar").onclick = fecharEscolha;
$("arquivo").onchange = async () => {
  const arquivo = $("arquivo").files[0];
  if (!arquivo) return;
  avisar("");
  try {
    let bruto;
    try { bruto = JSON.parse(await arquivo.text()); } catch { throw new Error("Este arquivo não é um JSON válido."); }
    const lido = Mare.lerBackup(bruto);
    backup = bruto;
    $("resumo-backup").textContent = `${Object.keys(lido.dias).length} dia(s) e ${Mare.formatar(Mare.totais(lido.dias).geral)} no arquivo. Substituir apaga o que está aqui agora.`;
    $("escolha").hidden = false;
  } catch (e) { fecharEscolha(); avisar(e.message, true); }
};
const importar = async (substituir) => {
  try { await pedir("importar", { backup, substituir }); fecharEscolha(); await carregar(); avisar("Backup importado."); }
  catch (e) { avisar(e.message, true); }
};
$("juntar").onclick = () => importar(false);
$("substituir").onclick = () => importar(true);

// Atualiza sozinho enquanto um vídeo conta em outra aba, sem atrapalhar uma confirmação aberta
browser.storage.onChanged.addListener(() => { if (!editando && !document.querySelector("[data-certeza]")) carregar(); });
carregar();
