// Regras puras da copa: sorteio de grupos, rodadas, classificação e cruzamentos.

export function groupSizes(count) {
  if (count < 3) return [];
  if (count <= 4) return [count];
  return [Math.ceil(count / 2), Math.floor(count / 2)];
}

function shuffle(list, random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    [result[i], result[other]] = [result[other], result[i]];
  }
  return result;
}

// Humanos são distribuídos em rodízio entre os grupos antes dos bots.
export function drawGroups(players, random = Math.random) {
  const sizes = groupSizes(players.length);
  if (!sizes.length) return [];
  const groups = sizes.map(() => []);
  const ordered = [...shuffle(players.filter(player => !player.bot), random), ...shuffle(players.filter(player => player.bot), random)];
  let turn = 0;
  for (const player of ordered) {
    while (groups[turn % sizes.length].length >= sizes[turn % sizes.length]) turn++;
    groups[turn % sizes.length].push(player.id);
    turn++;
  }
  return groups;
}

// Método do círculo: cada rodada reúne as partidas de todos os grupos.
export function groupRounds(groups) {
  const schedules = groups.map(group => {
    const ids = group.length % 2 ? [...group, null] : [...group];
    const rounds = [];
    for (let round = 0; round < ids.length - 1; round++) {
      const pairs = [];
      for (let i = 0; i < ids.length / 2; i++) {
        const pair = [ids[i], ids[ids.length - 1 - i]];
        if (pair.every(Boolean)) pairs.push(pair);
      }
      rounds.push(pairs);
      ids.splice(1, 0, ids.pop());
    }
    return rounds;
  });
  const total = Math.max(0, ...schedules.map(rounds => rounds.length));
  return Array.from({ length: total }, (_, round) => schedules.flatMap((rounds, group) =>
    (rounds[round] ?? []).map(players => ({ group, players }))));
}

export function standings(matches, order) {
  const table = new Map(order.map(id => [id, { points: 0, diff: 0 }]));
  for (const { players, winner, hp } of matches) {
    if (!winner) continue;
    table.get(winner).points += 3;
    if (hp) players.forEach((id, side) => { table.get(id).diff += hp[side] - hp[1 - side]; });
  }
  return [...order].sort((a, b) => table.get(b).points - table.get(a).points
    || table.get(b).diff - table.get(a).diff || order.indexOf(a) - order.indexOf(b));
}

export function knockoutRound(groups, standingsByGroup) {
  if (groups.length === 1) return { name: 'Final', pairs: [[standingsByGroup[0][0], standingsByGroup[0][1]]] };
  const [first, second] = standingsByGroup;
  return { name: 'Semifinal', pairs: [[first[0], second[1]], [second[0], first[1]]] };
}
