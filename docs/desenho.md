# Maré: desenho (aprovado em 2027-01-01)

Extensão para Zen/Firefox que conta o tempo de conteúdo em inglês no YouTube.

## Detecção, nesta ordem
1. Canal marcado como "nunca contar": não conta.
2. Faixa de áudio ativa no player (`getAudioTrack`): vale o idioma dela.
3. Faixa `und`: vale a legenda automática (`asr`), se houver um só idioma.
4. Sem resposta: conta só se o canal estiver como "sempre inglês".

Por que não só a asr: vídeo em português com dublagem automática também traz `en:asr`.
Dublagem em inglês por IA conta. Música detectada em inglês conta.

## Contagem
- Tempo real, não tempo de vídeo: 15 min a 1,5x valem 10.
- Exige vídeo tocando, com som, carregado e fora de anúncio. Aba silenciada não conta; segundo plano conta.
- Duas abas: uma é dona da contagem; a outra só assume quando a primeira para.
- Semana começa na segunda, dia vira à meia-noite local, sequência pede 1 min no dia.
- Shorts contam. YouTube Music e vídeos embutidos ficam fora.

## Técnica
- Manifest V3, JavaScript puro, permissão `storage` e acesso só a `www.youtube.com`.
- `conteudo.js` lê o player via `wrappedJSObject` (só existe no Firefox e dispensa injetar script na página).
- `fundo.js` é o único que grava, em uma chave por dia (`dia:AAAA-MM-DD`).
- Alternativas descartadas: só asr (erra com dublagem) e analisar o áudio (pesado e impreciso).
