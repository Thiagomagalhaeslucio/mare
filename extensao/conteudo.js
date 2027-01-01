// Lê o player do YouTube uma vez por segundo e avisa o fundo quanto tempo foi ouvido.
(() => {
  const PASSO = 1000;
  const SALTO_MAXIMO = 5000; // protege contra suspensão do computador
  let regras = {};
  let anterior = null;
  let recusa = null; // motivo dado pelo fundo para não contar (outra aba, aba silenciada)
  let estado = { motivo: "sem-video", conta: false };

  const acharPlayer = () =>
    document.querySelector(location.pathname.startsWith("/shorts/") ? "#shorts-player" : "#movie_player");

  function lerVideo(player) {
    // wrappedJSObject dá acesso à API que o YouTube pendura no elemento
    const api = player.wrappedJSObject;
    const resposta = api.getPlayerResponse?.();
    const d = resposta?.videoDetails;
    if (!d?.videoId || api.getVideoData?.()?.video_id !== d.videoId) return null;
    const legendas = Array.from(resposta.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []);
    return {
      id: String(d.videoId),
      titulo: String(d.title ?? ""),
      canal: String(d.author ?? ""),
      canalId: String(d.channelId ?? ""),
      ...Mare.detectarIdioma({
        faixa: api.getAudioTrack?.()?.getLanguageInfo?.()?.id,
        asr: legendas.filter((l) => l.kind === "asr").map((l) => String(l.languageCode)),
      }),
    };
  }

  function lerEstado() {
    const player = acharPlayer();
    const midia = player?.querySelector("video");
    if (!midia?.currentSrc) return { conta: false, motivo: "sem-video" };
    // Antes do idioma: durante o anúncio o player ainda não informa legendas nem faixa do vídeo.
    if (player.classList.contains("ad-showing")) return { conta: false, motivo: "anuncio" };
    let video = null;
    try { video = lerVideo(player); } catch { /* o YouTube pode trocar a API; sem dados, não conta */ }
    if (!video) return { conta: false, motivo: "carregando" };

    const regra = regras[video.canalId]?.regra;
    const base = { video, regra, midia };
    const decisao = Mare.decidir(video, regra);
    if (!decisao.conta) return { ...base, ...decisao };
    const bloqueio =
      midia.paused || midia.ended ? "pausado"
      : midia.muted || midia.volume === 0 ? "sem-som"
      : midia.seeking || midia.readyState < 3 ? "carregando"
      : null;
    return bloqueio ? { ...base, conta: false, motivo: bloqueio } : { ...base, ...decisao };
  }

  // Tempo real desde a última leitura, limitado ao que o vídeo de fato andou.
  function tempoOuvido(agora) {
    if (!anterior?.conta) return 0;
    const relogio = Math.min(agora - anterior.t, SALTO_MAXIMO);
    if (estado.video?.id !== anterior.id) return 0;
    const andou = (estado.midia.currentTime - anterior.posicao) / (anterior.velocidade || 1) * 1000;
    return Math.round(andou < 0 ? relogio : Math.min(relogio, andou)); // negativo: voltou ou repetiu
  }

  async function verificar() {
    estado = lerEstado();
    const agora = performance.now();
    const ms = tempoOuvido(agora);
    const contavaAntes = anterior?.conta;
    const videoAntes = anterior?.video;
    anterior = {
      t: agora, conta: estado.conta, id: estado.video?.id, video: estado.video,
      posicao: estado.midia?.currentTime, velocidade: estado.midia?.playbackRate,
    };
    try {
      if (estado.conta || ms > 0) {
        const { id, titulo, canal, canalId } = estado.video ?? videoAntes;
        const r = await browser.runtime.sendMessage({ tipo: "tique", ms, parou: !estado.conta, video: { id, titulo, canal, canalId } });
        recusa = r?.recusa ?? null;
      } else {
        recusa = null;
        if (contavaAntes) await browser.runtime.sendMessage({ tipo: "parou" });
      }
    } catch {
      if (!browser.runtime?.id) clearInterval(relogio); // extensão recarregada: este script ficou órfão
    }
  }

  browser.runtime.onMessage.addListener((m) => {
    if (m?.tipo !== "estado") return;
    const { midia, ...resto } = estado;
    return Promise.resolve(resto.conta && recusa ? { ...resto, conta: false, motivo: recusa } : resto);
  });
  browser.storage.onChanged.addListener((m) => { if (m.regras) { regras = m.regras.newValue ?? {}; verificar(); } });

  let relogio;
  browser.storage.local.get("regras").then((r) => {
    regras = r.regras ?? {};
    relogio = setInterval(verificar, PASSO);
    verificar();
  });
})();
