import test from "node:test";
import assert from "node:assert/strict";
import "../extensao/lib/deteccao.js";
import "../extensao/lib/dados.js";
const M = globalThis.Mare;
const C = "UC" + "a".repeat(22), V = "abcdefghijk";
const reg = (ms, extra = {}) => ({ titulo: "t", canal: "c", canalId: C, ms, ...extra });

test("faixa ativa vence a legenda automática", () => {
  assert.equal(M.detectarIdioma({ faixa: "pt-BR.4", asr: ["es", "en", "pt"] }).idioma, "pt");
  assert.equal(M.detectarIdioma({ faixa: "en-US.10", asr: ["pt"] }).idioma, "en");
});
test("sem faixa, usa a asr só quando é única", () => {
  assert.equal(M.detectarIdioma({ faixa: "und", asr: ["en"] }).idioma, "en");
  assert.equal(M.detectarIdioma({ faixa: "und", asr: ["en", "pt"] }).idioma, null);
  assert.equal(M.detectarIdioma({ asr: [] }).idioma, null);
});
test("regras de canal", () => {
  assert.equal(M.decidir({ idioma: "en" }, "nunca").conta, false);
  assert.equal(M.decidir({ idioma: null }, "sempre").conta, true);
  assert.equal(M.decidir({ idioma: "pt" }, "sempre").conta, false);
  assert.equal(M.decidir({ idioma: null }).motivo, "indefinido");
});
test("totais: semana começa na segunda", () => {
  const dias = { "2026-12-27": { [V]: reg(1) }, "2026-12-28": { [V]: reg(10) }, "2027-01-01": { [V]: reg(100) } };
  assert.deepEqual(M.totais(dias, new Date(2027, 0, 1, 12)), { hoje: 100, semana: 110, mes: 100, geral: 111 });
  assert.equal(M.totais(dias, new Date(2026, 11, 27, 12)).semana, 1); // domingo
});
test("sequência ignora hoje vazio e exige 1 minuto", () => {
  const d = { "2026-12-30": { [V]: reg(60000) }, "2026-12-31": { [V]: reg(60000) } };
  assert.equal(M.sequencia(d, new Date(2027, 0, 1)), 2);
  assert.equal(M.sequencia({ ...d, "2026-12-31": { [V]: reg(59999) } }, new Date(2027, 0, 1)), 0);
});
test("formatar", () => assert.deepEqual([0, 59999, 60000, 3600000, 5400000].map(M.formatar), ["0s", "59s", "1min", "1h", "1h 30min"]));
test("backup vai e volta, e juntar duas vezes não dobra", () => {
  const a = { dias: { "2027-01-01": { [V]: reg(500) } }, regras: { [C]: { nome: "c", regra: "nunca" } } };
  const b = M.lerBackup(JSON.parse(JSON.stringify(M.criarBackup(a))));
  assert.deepEqual(b, a);
  assert.deepEqual(M.juntar(a, b), a);
});
test("backup inválido é recusado", () => {
  const f = (dias) => () => M.lerBackup({ formato: "mare", versao: 1, dias });
  assert.throws(() => M.lerBackup({}));
  assert.throws(f({ "2027-02-31": {} }));
  assert.throws(f({ "2027-01-01": { [V]: reg(-1) } }));
  assert.throws(f({ "2027-01-01": { [V]: reg("9") } }));
});
test("média conta só dias ativos", () => {
  assert.equal(M.mediaDiaria({ "2027-01-01": { [V]: reg(100) }, "2026-12-01": { [V]: reg(300) }, "2026-12-02": { [V]: reg(0) } }), 200);
  assert.equal(M.mediaDiaria({}), 0);
});
test("meses atravessam o ano, inclusive a partir do dia 31", () => {
  const m = M.meses({ "2026-12-31": { [V]: reg(5) }, "2027-01-01": { [V]: reg(7) } }, 3, new Date(2027, 0, 31));
  assert.deepEqual(m.map((x) => [M.chaveDia(x.inicio), x.ms]), [["2026-11-01", 0], ["2026-12-01", 5], ["2027-01-01", 7]]);
});
test("mapa: semanas de segunda a domingo, a atual até hoje", () => {
  const s = M.semanas({ "2027-01-01": { [V]: reg(9) } }, 2, new Date(2027, 0, 1, 12));
  assert.deepEqual(s.map((x) => x.length), [7, 5]);
  assert.equal(M.chaveDia(s[0][0].data), "2026-12-21");
  assert.equal(s[1][4].ms, 9);
  assert.deepEqual([0, 1, 900000, 1800000, 3600000].map(M.nivel), [0, 1, 2, 3, 4]);
});
