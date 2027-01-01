// Contas sobre os registros. Sem acesso ao navegador, para poder testar em Node.
// dias: { "AAAA-MM-DD": { [videoId]: { titulo, canal, canalId, ms } } }
globalThis.Mare ??= {};

Mare.MINIMO_SEQUENCIA = 60_000;
Mare.DIA_MS = 86_400_000;

Mare.chaveDia = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
Mare.deChave = (chave) => { const [a, m, d] = chave.split("-").map(Number); return new Date(a, m - 1, d); };
Mare.somarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

Mare.totalDia = (registros = {}) => Object.values(registros).reduce((s, r) => s + r.ms, 0);

Mare.totais = (dias, hoje = new Date()) => {
  const chaveHoje = Mare.chaveDia(hoje);
  const segunda = Mare.chaveDia(Mare.somarDias(hoje, -((hoje.getDay() + 6) % 7)));
  const mes = chaveHoje.slice(0, 7);
  const t = { hoje: 0, semana: 0, mes: 0, geral: 0 };
  for (const [dia, registros] of Object.entries(dias)) {
    const ms = Mare.totalDia(registros);
    t.geral += ms;
    if (dia === chaveHoje) t.hoje += ms;
    if (dia >= segunda && dia <= chaveHoje) t.semana += ms;
    if (dia.startsWith(mes)) t.mes += ms;
  }
  return t;
};

// O dia de hoje ainda vazio não quebra a sequência.
Mare.sequencia = (dias, hoje = new Date()) => {
  const vale = (d) => Mare.totalDia(dias[Mare.chaveDia(d)]) >= Mare.MINIMO_SEQUENCIA;
  let d = vale(hoje) ? hoje : Mare.somarDias(hoje, -1);
  let n = 0;
  while (vale(d)) { n++; d = Mare.somarDias(d, -1); }
  return n;
};

// Média só dos dias em que houve registro.
Mare.mediaDiaria = (dias) => {
  const ativos = Object.values(dias).map(Mare.totalDia).filter((ms) => ms > 0);
  return ativos.length ? ativos.reduce((s, ms) => s + ms, 0) / ativos.length : 0;
};

// Últimos n meses, do mais antigo ao atual.
Mare.meses = (dias, n, hoje = new Date()) => Array.from({ length: n }, (_, i) => {
  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - n + 1 + i, 1);
  const prefixo = Mare.chaveDia(inicio).slice(0, 7);
  const ms = Object.entries(dias).reduce((s, [dia, r]) => dia.startsWith(prefixo) ? s + Mare.totalDia(r) : s, 0);
  return { inicio, ms };
});

// Últimas n semanas, começando na segunda. A semana atual vai só até hoje.
Mare.semanas = (dias, n, hoje = new Date()) => {
  const diaSemana = (hoje.getDay() + 6) % 7;
  return Array.from({ length: n }, (_, s) => Array.from({ length: s === n - 1 ? diaSemana + 1 : 7 }, (_, d) => {
    const data = Mare.somarDias(hoje, (s - n + 1) * 7 + d - diaSemana);
    return { data, ms: Mare.totalDia(dias[Mare.chaveDia(data)]) };
  }));
};

// Tom do mapa: 0 vazio, depois até 15 min, 30 min, 1 h e acima.
Mare.nivel = (ms) => ms <= 0 ? 0 : ms < 900_000 ? 1 : ms < 1_800_000 ? 2 : ms < 3_600_000 ? 3 : 4;

Mare.canais = (dias) => {
  const mapa = new Map();
  for (const registros of Object.values(dias))
    for (const r of Object.values(registros)) {
      const c = mapa.get(r.canalId) ?? { canalId: r.canalId, canal: r.canal, ms: 0 };
      c.ms += r.ms;
      mapa.set(r.canalId, c);
    }
  return [...mapa.values()].filter((c) => c.ms > 0).sort((a, b) => b.ms - a.ms);
};

Mare.formatar = (ms) => {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min}min`;
  return min % 60 ? `${Math.floor(min / 60)}h ${min % 60}min` : `${min / 60}h`;
};

Mare.canalValido = (id) => /^UC[\w-]{22}$/.test(id);
Mare.videoValido = (id) => /^[\w-]{11}$/.test(id);

Mare.criarBackup = ({ dias, regras }) => ({ formato: "mare", versao: 1, criadoEm: new Date().toISOString(), dias, regras });

// Devolve só campos conhecidos e válidos, ou lança um erro legível.
Mare.lerBackup = (b) => {
  if (b?.formato !== "mare" || b.versao !== 1 || typeof b.dias !== "object" || !b.dias) throw new Error("Este arquivo não é um backup do Maré.");
  const dias = {}, regras = {};
  for (const [dia, registros] of Object.entries(b.dias)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || Mare.chaveDia(Mare.deChave(dia)) !== dia) throw new Error(`Data inválida no backup: ${dia.slice(0, 20)}`);
    dias[dia] = {};
    for (const [id, r] of Object.entries(registros ?? {})) {
      if (!Mare.videoValido(id) || !Number.isFinite(r?.ms) || r.ms < 0 || r.ms > Mare.DIA_MS) throw new Error(`Registro inválido no backup, em ${dia}.`);
      dias[dia][id] = { titulo: String(r.titulo ?? "").slice(0, 300), canal: String(r.canal ?? "").slice(0, 200), canalId: Mare.canalValido(r.canalId) ? r.canalId : "", ms: Math.round(r.ms) };
    }
  }
  for (const [id, r] of Object.entries(b.regras ?? {}))
    if (Mare.canalValido(id) && ["sempre", "nunca"].includes(r?.regra)) regras[id] = { nome: String(r.nome ?? "").slice(0, 200), regra: r.regra };
  return { dias, regras };
};

// Importar duas vezes o mesmo backup não pode dobrar o tempo: vale o maior valor de cada registro.
Mare.juntar = (atual, novo) => {
  const dias = structuredClone(atual.dias);
  for (const [dia, registros] of Object.entries(novo.dias)) {
    dias[dia] ??= {};
    for (const [id, r] of Object.entries(registros)) if (!dias[dia][id] || dias[dia][id].ms < r.ms) dias[dia][id] = r;
  }
  return { dias, regras: { ...novo.regras, ...atual.regras } };
};
