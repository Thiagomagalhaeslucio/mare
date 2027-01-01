// Cria elementos sem innerHTML, para títulos de vídeo nunca virarem código.
export const el = (tag, props = {}, ...filhos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...filhos.filter((f) => f != null));
  return e;
};
export const pedir = (tipo, dados = {}) => browser.runtime.sendMessage({ tipo, ...dados });
