#!/bin/sh
# Roda as partes duas a duas (cada uma abre um navegador com perfil temporário).
cd "$(dirname "$0")" || exit 1
printf '%s\n' ${*:-tempo salto bloqueios abas navegacao idiomas painel} |
  xargs -P 2 -I{} sh -c 's=$(timeout 150 node integracao.mjs {} 2>&1); r=$?; printf "== %s\n%s\n" {} "$s" | cut -c1-500; exit $r'
