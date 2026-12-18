// Gera public/dex-data.mjs e public/pokemon/*.webp a partir dos CSVs e da arte do PokeAPI.
// Requer `curl` e ImageMagick (`convert`). Uso: npm run dex
import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const csvBase = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const artBase = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/';
const out = new URL('../public/', import.meta.url).pathname;

async function csv(name) {
  const { stdout } = await run('curl', ['-fsS', '--max-time', '120', `${csvBase}${name}.csv`], { maxBuffer: 1 << 26 });
  const [head, ...lines] = stdout.trim().split('\n');
  const keys = head.split(',');
  return lines.map(line => {
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(cell => cell.replace(/,$/, '').replace(/^"|"$/g, '').replaceAll('""', '"'));
    return Object.fromEntries(keys.map((key, index) => [key, cells[index]]));
  });
}

const [species, names, pokemon, pokemonTypes, typeList, stats] = await Promise.all(
  ['pokemon_species', 'pokemon_species_names', 'pokemon', 'pokemon_types', 'types', 'pokemon_stats'].map(csv));
const typeName = Object.fromEntries(typeList.map(row => [row.id, row.identifier]));
const english = Object.fromEntries(names.filter(row => row.local_language_id === '9').map(row => [row.pokemon_species_id, row.name]));
const form = Object.fromEntries(pokemon.filter(row => row.is_default === '1').map(row => [row.species_id, row.id]));

const entries = species
  .filter(row => Number(row.generation_id) <= 9 && row.is_legendary === '0' && row.is_mythical === '0')
  .map(row => {
    const id = Number(form[row.id]);
    const own = pokemonTypes.filter(item => item.pokemon_id === String(id)).sort((a, b) => a.slot - b.slot);
    const bst = stats.filter(item => item.pokemon_id === String(id)).reduce((sum, item) => sum + Number(item.base_stat), 0);
    return [Number(row.id), english[row.id], own.map(item => typeName[item.type_id]).join(' '), bst, id];
  })
  .sort((a, b) => a[0] - b[0]);
if (entries.some(([id, , , , image]) => id !== image)) throw new Error('Forma padrão com id diferente da espécie.');

await writeFile(`${out}dex-data.mjs`, `// Gerado por scripts/build-dex.mjs. [Pokédex nacional, nome, tipos, soma dos atributos base]\nexport const entries = [\n${
  entries.map(([id, name, group, bst]) => `  [${id},${JSON.stringify(name)},'${group}',${bst}],`).join('\n')}\n];\n`);

await mkdir(`${out}pokemon`, { recursive: true });
const wanted = new Set(entries.map(([id]) => `${id}.webp`));
for (const file of await readdir(`${out}pokemon`)) if (!wanted.has(file)) await rm(`${out}pokemon/${file}`);

const exists = path => stat(path).then(() => true, () => false);
const queue = entries.map(([id]) => id);
async function worker() {
  for (let id = queue.shift(); id; id = queue.shift()) {
    const target = `${out}pokemon/${id}.webp`;
    if (await exists(target)) continue;
    const png = `${out}pokemon/${id}.png.tmp`;
    await run('curl', ['-fsS', '--max-time', '60', '--retry', '3', '-o', png, `${artBase}${id}.png`]);
    await run('convert', [png, '-background', 'none', '-resize', '320x320', '-gravity', 'center', '-extent', '320x320', '-quality', '80', target]);
    await rm(png);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`${entries.length} Pokémon gerados.`);
