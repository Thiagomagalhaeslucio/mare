# Maré

[English](README.md)

Extensão para Firefox e Zen que conta sozinha o tempo que você passa ouvindo inglês no YouTube. Tudo fica no navegador.

![Painel do Maré com dados fictícios](docs/img/painel.png)

## Testar temporariamente
1. Abrir `about:debugging#/runtime/this-firefox`.
2. "Carregar extensão temporária" e escolher `extensao/manifest.json`.
3. Recarregar as abas do YouTube que já estavam abertas.

Ela some ao fechar o navegador, e os dados podem ir junto: exporte um backup antes.

## Instalar de forma permanente
1. `npm run pacote` gera `dist/mare.zip`.
2. Em https://addons.mozilla.org/developers/, enviar com a opção "On your own" (unlisted).
3. Baixar o `.xpi` assinado e abri-lo no Zen.

Para atualizar, aumentar `version` no manifest e repetir. Não mudar o `id`: é ele que liga a extensão aos dados.
Desinstalar apaga os dados.

## Testes
Precisa de Node 22 ou mais novo.
- `npm test`: regras e contas.
- `NAVEGADOR=zen-browser npm run test:navegador`: YouTube real, perfil temporário, alguns minutos. Sem login, o YouTube corta o vídeo após uns 40 s e mostra anúncios longos, então uma parte pode falhar por isso; repita com `sh testes/todas.sh abas`.

Como funciona: [docs/desenho.md](docs/desenho.md).

## Limites conhecidos
- Só conta inglês e só no YouTube.
- Depende de partes internas do player, que podem mudar sem aviso.
- Vídeo sem fala pode trazer legenda automática em inglês e ser contado. Use "Nunca contar este canal".

## Como foi feito
Defini os requisitos e as decisões, testei no meu navegador e usei o Claude Code para programar e escrever os testes.

Licença [MIT](LICENSE).
