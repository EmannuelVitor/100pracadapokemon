# Copa, favoritos, bots fáceis e Pokédex completa — design

**Aprovado pelo usuário em 2026-12-17** ("faça o sugerido", Pokédex de Kanto a Paldea).

## Intenção
O jogo é um leilão de Pokémon seguido de torneio. O usuário quer que a **final seja entre jogadores humanos**, que cada jogador **veja seus 6 favoritos no leilão** e que o torneio tenha **cara de Copa do Mundo**, com uma Pokédex muito maior.

## Metas
- Bots perdem para humanos de forma consistente (leilão e batalha).
- Cada humano escolhe 6 favoritos no lobby; todos entram no leilão.
- Torneio em fase de grupos + mata-mata.
- Dex: espécies das gerações 1–9 (Kanto a Paldea), forma base, **sem lendários e míticos** (flags `is_legendary`/`is_mythical` do PokeAPI).

## Não metas
Persistir favoritos na conta Google; formas regionais/Mega; mudar o ranking (`functions/leaderboard.mjs`); publicar/deploy.

## Decisões (todas minhas, salvo a pergunta do formato, aprovada como "A")
- **Formato da copa:** 2 jogadores → só a final. 3–4 → um grupo todos contra todos, 2 melhores vão à final. 5–8 → dois grupos (⌈n/2⌉ e ⌊n/2⌋), 2 melhores de cada vão às semifinais (1ºA×2ºB, 1ºB×2ºA) e depois final. Vitória = 3 pontos; desempate por saldo de PV restante somado, depois ordem do sorteio.
- **Sorteio:** humanos são distribuídos em grupos diferentes antes dos bots.
- **Fase de grupos mais curta:** limite de 10 turnos (mata-mata: 24); vence quem tiver mais PV restante.
- **Bots fáceis:** teto de lance `power*.30` (antes `.39`), no máx. 2 lances por lote, golpes aleatórios (sem escolher o mais eficaz, nunca trocam), dano ×0,75.
- **Baralho do leilão:** todos os favoritos (sem repetição) + 12 sorteados, embaralhados. Sem "âncora".
- **Poder:** `clamp(round(45 + (BST-180)/500*50), 45, 99)`; lance inicial `max(1, round((power-45)/3))`.
- **Tipos novos:** Sombrio e Fada (tabela de efetividade da geração 6+).
- **Imagens:** arte oficial do PokeAPI convertida para WebP 320×320.
- Começar exige que todo humano tenha 6 favoritos. No modo solo o jogador passa pelo lobby para escolhê-los.

## Abordagens consideradas (formato)
A) grupos + mata-mata (escolhida); B) pontos corridos (partidas demais com 8 jogadores); C) manter mata-mata semeado (não é "copa").
