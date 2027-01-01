import { abrir, espera } from "./navegador.mjs";
const nav = await abrir(); console.log(nav.versao);
try {
  await nav.instalar(new URL("../extensao", import.meta.url).pathname);
  const c = await nav.aba();
  const casos = [["inglês", "CAB7RZuv37Y"], ["português sem dublagem", process.argv[2] || "oHB7A_9tuQY"], ["dublado (pt com dublagem auto)", "CT6vkRnX8rM"], ["várias dublagens", "_c2e1NcI3Sc"], ["sem legenda", "n9Y2Eb4BaSg"]];
  const ler = () => nav.js(c, `return document.documentElement.dataset.mareProva ?? null`);
  for (const [nome, id] of casos) {
    await nav.ir(c, "https://www.youtube.com/watch?v=" + id); await espera(9000);
    console.log(nome, "=>", await ler(), await nav.js(c, `return location.href.slice(0,60)`));
    if (id === "CT6vkRnX8rM") for (const l of ["en", "pt"]) {
      await nav.js(c, `const p=document.getElementById('movie_player');const t=p.getAvailableAudioTracks().find(a=>a.getLanguageInfo().id.startsWith('${l}'));if(t)p.setAudioTrack(t);return !!t`);
      await espera(3000); console.log("   trocado para", l, "=>", await ler());
    }
  }
} finally { await nav.encerrar(); }
