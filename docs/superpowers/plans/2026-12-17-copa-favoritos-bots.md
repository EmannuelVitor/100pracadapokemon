# Copa, favoritos, bots fáceis e Pokédex completa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar bots fáceis, 6 favoritos por jogador que entram no leilão, torneio em formato de copa e a Pokédex gerações 1–9 sem lendários/míticos.

**Architecture:** Regras puras em `public/*.mjs` (rodam no navegador e na Cloud Function). Novo módulo puro `public/cup.mjs` para grupos/classificação. Dados da dex gerados por script a partir dos CSVs do PokeAPI e commitados. UI em `public/app.mjs`.

**Tech Stack:** Node ≥22 ES modules, `node:test`, ImageMagick (`convert`) e `curl` só no script de geração. Sem novas dependências.

**Spec:** `docs/superpowers/specs/2026-12-17-copa-favoritos-bots-design.md`

## Global Constraints
- Textos da UI em português (pt-BR). Sem framework; HTML por template string, escapar texto com `escapeHtml`.
- `public/game.mjs`, `pokemon.mjs`, `avatars.mjs` e novos módulos importados por eles devem ser copiados por `build.mjs` para `functions/shared/`.
- Constantes: `TEAM_SIZE=3`, `MAX_PLAYERS=8`, `FAVORITES=6`, `GROUP_TURN_LIMIT=10`, `KNOCKOUT_TURN_LIMIT=24`, `FILLER_LOTS=12`, `BOT_DAMAGE=0.75`, `BOT_CEILING=0.30`.
- Testes: `npm test` = `node --test`; arquivos em `test/`. Testes com aleatoriedade usam PRNG com semente que substitui `Math.random`.
- Não fazer deploy nem mexer em `firebase.json`/`firestore.rules`.

## Review Focus
1. Dois jogadores com o mesmo favorito → um único lote (sem duplicar).
2. Humano sem 6 favoritos válidos (ids repetidos, inexistentes, lendário, 5 ou 7 ids) → ação recusada; início bloqueado.
3. 3 e 5 jogadores (grupo ímpar com folga em cada rodada; grupos 3+2) → todos jogam, sem partida contra `null`.
4. Empate de pontos e de saldo de PV na classificação → ordem determinística.
5. Partida salva no `sessionStorage` com formato antigo → não quebrar ao retomar.
6. Nomes com símbolos (`Farfetch'd`, `Nidoran♀`, `Mr. Mime`) e seletor de avatar com ~900 Pokémon → render sem quebrar HTML, imagens com `loading="lazy"`.

---

### Task 1: Pokédex geração 1–9 e tipos Sombrio/Fada

**Files:**
- Create: `scripts/build-dex.mjs`, `public/dex-data.mjs` (gerado), `public/pokemon/<id>.webp` (gerados), `test/dex.test.mjs`
- Modify: `public/pokemon.mjs`, `package.json` (script `test`, script `dex`), `build.mjs` (copiar `public/dex-data.mjs`, `public/cup.mjs`)
- Delete: imagens de lendários que sobrarem em `public/pokemon/` (Articuno, Zapdos, Moltres, Mewtwo)

**Interfaces:**
- Produces: `public/dex-data.mjs` exporta `entries: Array<[id:number, name:string, types:string, bst:number]>` (types separados por espaço). `public/pokemon.mjs` mantém exports `dex`, `types`, `effectiveness(type, target)`; `dex[id]` = `{id,name,types:string[],power,opening}` com `power` e `opening` pelas fórmulas da spec; `types` ganha `dark:['Sombrio','#a89aa8']` e `fairy:['Fada','#f4b6e6']`.

- [ ] **Step 1: Teste (`test/dex.test.mjs`)** — falha primeiro:
  - `Object.keys(dex).length` entre 850 e 1000; `dex[25].name==='Pikachu'`; nenhum de `[144,145,146,150,151,251,384,483,1007]` presente; `dex[1008]` ausente.
  - Para todo id: `power` inteiro em [45,99], `opening >= 1`, cada tipo existe em `types`, e existe `public/pokemon/<id>.webp` (`fs.existsSync`).
  - `effectiveness('fairy',{types:['dragon']})===2`, `effectiveness('dragon',{types:['fairy']})===0`, `effectiveness('ghost',{types:['normal']})===0`, `effectiveness('psychic',{types:['dark']})===0`, `effectiveness('steel',{types:['fairy']})===2`, `effectiveness('fire',{types:['grass','steel']})===4`.
- [ ] **Step 2: Rodar** `node --test test/dex.test.mjs` → FALHA.
- [ ] **Step 3: `scripts/build-dex.mjs`** (usa `curl` e `convert` via `execFile`, 8 downloads paralelos; Node `fetch` não passa pelo proxy do ambiente). Fontes em `https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/`: `pokemon_species.csv` (manter `generation_id<=9`, `is_legendary=0`, `is_mythical=0`), `pokemon_species_names.csv` (`local_language_id=9`), `pokemon.csv` (`is_default=1`), `pokemon_types.csv` + `types.csv`, `pokemon_stats.csv` (somar os 6 `base_stat` = BST). Imagem: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/<pokemon_id>.png` → `convert -resize 320x320 -background none -gravity center -extent 320x320 -quality 82 …webp`. Pular imagens já existentes. Escrever `public/dex-data.mjs` ordenado por id e remover do disco `.webp` que não estão na lista.
- [ ] **Step 4: Rodar** `node scripts/build-dex.mjs`; conferir que `du -sh public/pokemon` fica abaixo de ~25 MB (senão reduzir qualidade).
- [ ] **Step 5: `public/pokemon.mjs`** — importar `entries`, calcular `power`/`opening`, estender `types` e `chart` com Sombrio/Fada (linhas: `dark`: forte `psychic ghost`, fraco `fighting dark fairy`; `fairy`: forte `fighting dragon dark`, fraco `fire poison steel`; ajustar `fighting` (+forte `dark`, +fraco `fairy`), `poison` (+forte `fairy`), `bug` (+fraco `fairy`), `ghost` (fraco passa a `dark`, mantém imune `normal`), `psychic` (+imune `dark`), `steel` (resiste `fire water electric steel`, forte `ice rock fairy`), `dragon` (+imune `fairy`)). Remover `['fighting']`-style comentários obsoletos do cabeçalho.
- [ ] **Step 6:** `package.json` ganha `"test": "node --test"` e `"dex": "node scripts/build-dex.mjs"`; `build.mjs` copia também `public/dex-data.mjs` e `public/cup.mjs`.
- [ ] **Step 7: Rodar** `npm test` → PASSA. **Commit** (`git add scripts public package.json build.mjs test`; mensagem "Expande a Pokédex para Kanto–Paldea sem lendários").

### Task 2: Módulo da copa (`public/cup.mjs`)

**Files:** Create `public/cup.mjs`, `test/cup.test.mjs`.

**Interfaces — Produces (funções puras, sem estado global):**
- `groupSizes(count: number): number[]` — 2→`[]` (sem grupos), 3→`[3]`, 4→`[4]`, 5→`[3,2]`, 6→`[3,3]`, 7→`[4,3]`, 8→`[4,4]`.
- `drawGroups(players: {id:string,bot:boolean}[], random=Math.random): string[][]` — humanos embaralhados e distribuídos em rodízio pelos grupos antes dos bots; tamanhos respeitam `groupSizes`.
- `groupRounds(groups: string[][]): Array<Array<{group:number, players:[string,string]}>>` — método do círculo; cada jogador joga contra todos do grupo uma vez; sem partidas com `null`; grupo ímpar tem folga.
- `standings(matches: Array<{players:[string,string], winner:string|null, hp?:[number,number]}>, order: string[]): string[]` — ids ordenados por pontos (3/vitória), saldo de PV (`hp` somado a favor − contra), depois posição em `order`. Ignora partidas sem vencedor.
- `knockoutRound(groups: string[][], standingsByGroup: string[][]): {name:string, pairs:[string,string][]}` — um grupo → `{name:'Final', pairs:[[1º,2º]]}`; dois → `{name:'Semifinal', pairs:[[1ºA,2ºB],[1ºB,2ºA]]}`.

- [ ] **Step 1: Testes** (falham antes): para n=3..8, `drawGroups` gera exatamente os `groupSizes` e cada id uma vez; com 2 humanos e 8 jogadores os humanos ficam em grupos diferentes; `groupRounds` de grupos de 3 e 4 cobre todos os pares exatamente uma vez e ninguém joga duas vezes na mesma rodada; `standings` com 3 vitórias→1º, desempate por `hp`, depois `order`; `knockoutRound` cruza 1ºA×2ºB.
- [ ] **Step 2:** rodar → FALHA. **Step 3:** implementar. **Step 4:** rodar → PASSA. **Step 5:** commit.

### Task 3: Regras do jogo (`public/game.mjs`)

**Files:** Modify `public/game.mjs`; Create `test/game.test.mjs`.

**Interfaces:**
- Consumes: `dex`, `effectiveness` (Task 1); `groupSizes, drawGroups, groupRounds, standings, knockoutRound` (Task 2).
- Produces: exports novas `FAVORITES=6`, `GROUP_TURN_LIMIT`, `KNOCKOUT_TURN_LIMIT`; `createPlayer` ganha `favorites: number[]`; ação `act(game,id,'favorites',{ids:number[]},now)` válida só no lobby, exige 6 inteiros distintos presentes em `dex`, caso contrário retorna `'Escolha 6 Pokémon diferentes.'`; `startGame` retorna `'Todos os treinadores precisam escolher 6 favoritos.'` se algum humano tiver menos de 6; `addBot` já atribui 6 favoritos aleatórios. `game.tournament = {groups:string[][], rounds:Array<{name:string, stage:'group'|'knockout', matches:Match[]}>}` com `Match = {players:[string,string], group?:number, winner:string|null, contested?:boolean, hp?:[number,number]}`; `game.battle` ganha `round:number` (índice em `tournament.rounds`) e `limit:number`; `act(...'move')` valida `body.round === battle.round` (não mais `rounds.length`).

- [ ] **Step 1: Testes** (com PRNG semeado substituindo `Math.random`):
  - `favorites`: aceita 6 válidos; recusa 5, 7, repetidos, id inexistente, id 150; recusa fora do lobby.
  - `startGame`: bloqueia sem favoritos; com favoritos, `game.auction.deck` contém todos os favoritos de todos (sem repetição, dois jogadores com o mesmo → 1) e tem `únicos + 12` itens (≤ dex); `deck.length >= players*TEAM_SIZE`.
  - Lance inicial `opening >= 1`.
  - Bots: em 200 duelos humano (usando `autoMove`) × bot com times iguais, o humano vence ≥ 65%; teto de lance do bot: em lote de power 90 nunca passa de `ceil(90*.30+5+3)`.
  - Copa: simular partidas completas (`advance` com relógio avançando e humanos usando `act` 'attack') para n=2..8 jogadores: termina em `phase==='finished'`, `champion` definido, ninguém joga contra si, nenhuma partida com `null`; n=2 tem 1 rodada "Final"; n=8 tem rodadas de grupo, "Semifinal" e "Final"; partidas de grupo respeitam `limit===10`, mata-mata `24`.
  - Com 2 humanos + 6 bots, em 30 torneios com semente a final é humano×humano em ≥ 60% (meta do usuário; se falhar, ajustar `BOT_DAMAGE`/`BOT_CEILING`, não o teste).
- [ ] **Step 2:** rodar → FALHA.
- [ ] **Step 3: Implementar** em `game.mjs`: (a) favoritos e baralho (remover `anchor`); (b) `nextLot` usa `opening` com mínimo 1 (já garantido pela dex) e mantém o preenchimento por `passed`; (c) `botBid` com `BOT_CEILING` e máx. 2 lances; (d) `botMove(game, side)` escolhe aleatoriamente entre `attack` e golpes de tipo (10% `guard`, nunca troca) e `battleTurn` usa `choice ?? (bot ? botMove : autoMove)`, aplicando `BOT_DAMAGE` ao dano de bots; (e) `startTournament`/`nextMatch` reescritos: N=2 → só "Final"; senão `drawGroups`, rodadas "Fase de grupos · Rodada k" (`stage:'group'`) pré-criadas, ao concluí-las `knockoutRound(...)` adiciona "Semifinal"/"Final" (`stage:'knockout'`), depois da semifinal adiciona "Final"; `battle.round`/`battle.limit` preenchidos; ao fim da partida guardar `match.hp` com PV restante somado de cada lado; mantém `contested` e o laço que resolve instantaneamente duelos bot×bot.
- [ ] **Step 4:** rodar → PASSA (`npm test`). **Step 5:** commit.

### Task 4: API, leaderboard e build

**Files:** Create `test/api.test.mjs`; Modify `build.mjs` se faltar algo.

- [ ] **Step 1: Testes** usando `roomsApi` com um store em memória (copiar o de `server.mjs`): criar sala, entrar, enviar `action:'favorites'` pelo POST `/api/rooms/<code>/action` (200 válido; 409 com `error` inválido); `start` bloqueado até todos terem favoritos; `snapshot` de outro jogador expõe `favorites` (público) mas nunca `auction.deck`. Teste em `tournamentScores(game, accounts)` com um jogo terminado (Task 3) mostrando que vitórias de grupo contam 1 ponto e o título 3.
- [ ] **Step 2:** rodar → ajustar o que falhar (esperado: nada em `api.mjs`; só a cópia de módulos). **Step 3:** `node build.mjs` e conferir que `functions/shared/public/{game,pokemon,dex-data,cup,avatars}.mjs` existem. **Step 4:** commit.

### Task 5: Interface

**Files:** Modify `public/app.mjs`, `public/style.css`, `public/index.html` (texto, se citar Kanto/42).

- [ ] **Step 1:** `storeKey` → `'100-pokemon-partida-v2'`; `resume()` descarta sessão cujo `game.tournament` tenha formato antigo (sem `groups`) e mostra aviso.
- [ ] **Step 2 — Lobby:** painel "Meus 6 favoritos" (6 vagas com miniatura) e botão que abre `dialog` com busca por nome/número, grade de cartas com `loading="lazy"` limitada às primeiras 120 correspondências por vez ("mostrar mais"), seleção até 6, botão "Salvar favoritos" → `gameAction('favorites',{ids})`. Mostrar na lista de treinadores quem já escolheu. Botão "Começar leilão" desabilitado enquanto algum humano não tiver 6 (mensagem do servidor continua valendo).
- [ ] **Step 3 — Solo:** `submitSetup` em modo solo não chama `startGame`; entra no lobby como host `'local'` (bots via "Adicionar bot").
- [ ] **Step 4 — Torneio:** `bracketPanel()` mostra tabelas dos grupos (nome, pontos, V) via `standings(...)` + rodadas do mata-mata; `battleView` título = `game.tournament.rounds[game.battle.round].name`; botão de movimento envia `round: game.battle.round`; `finishedView` usa o novo painel.
- [ ] **Step 5 — Textos:** botão do Pokédex "Ver todos os N Pokémon" (N = `Object.keys(dex).length`), kicker "KANTO A PALDEA"; seção da Pokédex só carrega 60 cartas por vez ("Carregar mais"); seletor de avatar do perfil limita a 120 com busca.
- [ ] **Step 6 — Verificar no navegador** (Playwright, `npm start` em outra porta, `viewport 390×844` e `1280×800`): fluxo solo completo (lobby → escolher 6 → bots → leilão passa os 6 favoritos → copa → final) sem erros no console; screenshots do lobby, leilão, grupos. **Step 7:** commit.

### Task 6: Fechamento
- [ ] `npm test` verde; `git status` limpo; resumir ao usuário o que mudou e lembrar que **nada foi publicado**.
