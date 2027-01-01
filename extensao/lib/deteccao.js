// Regras de idioma. Sem acesso ao navegador, para poder testar em Node.
globalThis.Mare ??= {};

// "en-US.10" -> "en"; "und" ou vazio -> null
Mare.codigoIdioma = (id) => {
  const codigo = String(id ?? "").split(/[.\-_]/)[0].toLowerCase();
  return codigo && codigo !== "und" ? codigo : null;
};

// faixa: id da faixa de áudio ativa; asr: idiomas das legendas automáticas
Mare.detectarIdioma = ({ faixa, asr = [] }) => {
  const daFaixa = Mare.codigoIdioma(faixa);
  if (daFaixa) return { idioma: daFaixa, fonte: "faixa" };
  const idiomas = [...new Set(asr.map(Mare.codigoIdioma).filter(Boolean))];
  if (idiomas.length === 1) return { idioma: idiomas[0], fonte: "asr" };
  return { idioma: null, fonte: null };
};

// regra: "sempre" | "nunca" | undefined
Mare.decidir = ({ idioma }, regra) => {
  if (regra === "nunca") return { conta: false, motivo: "canal-nunca" };
  if (idioma === "en") return { conta: true, motivo: "ingles" };
  if (idioma) return { conta: false, motivo: "outro-idioma" };
  if (regra === "sempre") return { conta: true, motivo: "canal-sempre" };
  return { conta: false, motivo: "indefinido" };
};
