import { entries } from './dex-data.mjs';

export const types = {
  normal:['Normal','#bbc5d2'], fire:['Fogo','#ff9b76'], water:['Água','#73c9ff'],
  electric:['Elétrico','#fbd568'], grass:['Planta','#9fe390'], ice:['Gelo','#94eee7'],
  fighting:['Lutador','#ff9689'], poison:['Veneno','#eaa9f5'], ground:['Terra','#efc28c'],
  flying:['Voador','#c5c5ff'], psychic:['Psíquico','#ff9dca'], bug:['Inseto','#c5df81'],
  rock:['Pedra','#e0cb9a'], ghost:['Fantasma','#c4a8ff'], dragon:['Dragão','#a8b1ff'], steel:['Aço','#b5ccdf'],
  dark:['Sombrio','#a89aa8'], fairy:['Fada','#f4b6e6'],
};

// Força 45–99 a partir da soma dos atributos base; o lance inicial acompanha a força.
export const dex = Object.fromEntries(entries.map(([id, name, group, bst]) => {
  const power = Math.min(99, Math.max(45, Math.round(45 + (bst - 180) / 500 * 50)));
  return [id, { id, name, power, types: group.split(' '), opening: Math.max(1, Math.round((power - 45) / 3)) }];
}));

// Each row gives weaknesses, resistances and immunities to the attacking type.
const chart = {
  normal:['','rock steel','ghost'], fire:['grass ice bug steel','fire water rock dragon',''],
  water:['fire ground rock','water grass dragon',''], electric:['water flying','electric grass dragon','ground'],
  grass:['water ground rock','fire grass poison flying bug dragon steel',''],
  ice:['grass ground flying dragon','fire water ice steel',''],
  fighting:['normal ice rock dark steel','poison flying psychic bug fairy','ghost'],
  poison:['grass fairy','poison ground rock ghost','steel'], ground:['fire electric poison rock steel','grass bug','flying'],
  flying:['grass fighting bug','electric rock steel',''], psychic:['fighting poison','psychic steel','dark'],
  bug:['grass psychic dark','fire fighting poison flying ghost steel fairy',''],
  rock:['fire ice flying bug','fighting ground steel',''], ghost:['psychic ghost','dark','normal'],
  dragon:['dragon','steel','fairy'], steel:['ice rock fairy','fire water electric steel',''],
  dark:['psychic ghost','fighting dark fairy',''], fairy:['fighting dragon dark','fire poison steel',''],
};

export function effectiveness(type, target) {
  const [strong, weak, immune] = chart[type].map(row => row.split(' '));
  return target.types.reduce((factor, defense) => factor * (
    immune.includes(defense) ? 0 : strong.includes(defense) ? 2 : weak.includes(defense) ? .5 : 1
  ), 1);
}
