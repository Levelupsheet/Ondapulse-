import { create, tick, heroes } from './rules.mjs'
for (let i = 0; i < Number(process.argv[2] || 3); i++) {
  let g = create(
    [0, 1, 2, 3].map((k) => (i + k) % heroes.length),
    i % 3,
  )
  while (g.winner < 0 && g.time < 1100) tick(g)
  console.log(
    i,
    g.winner,
    Math.round(g.time),
    g.units.slice(0, 4).map((v) => [v.kills, v.deaths, v.captures]),
    g.units.slice(4, 10).map((v) => Math.round(v.hp)),
  )
}
