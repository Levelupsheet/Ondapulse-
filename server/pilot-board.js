// Rank Google accounts, independent of which hull earned each score.
// Google sign-in can store the email as display_name when the claim is absent.
// Never return that fallback or a raw provider identifier to the public board.
export function playerName(row) {
  const name = typeof row.display_name === 'string'
    ? row.display_name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/\s+/gu,' ').trim()
    : '';
  const label = Array.from(name).slice(0,48).join('').trim();
  if (!label || /[@<>]|google\s*:/iu.test(name) || /^\d+$/u.test(label)) return 'Pilot ' + String(row.pilot).padStart(3,'0');
  return label;
}
export const awards = Object.freeze([
  { days: 1, name: 'First light' },
  { days: 3, name: 'Pathfinder' },
  { days: 7, name: 'Starfarer' }
]);

// Rank on the server before limiting results. A signed-in pilot below the
// first ten still sees their own record. Join profile names after aggregation and ranking.
const query = `
WITH pilots AS (
  SELECT p.subject
  FROM sheet_identity_profiles p
  WHERE p.subject ~ '^google:[A-Za-z0-9_-]+$' AND p.email <> ''
    AND NOT EXISTS (SELECT 1 FROM sheet_community_exclusions e WHERE e.subject = p.subject)
), days AS (
  SELECT a.subject, count(DISTINCT activity_day)::int AS visits
  FROM sheet_community_activity a JOIN pilots USING (subject)
  WHERE app IN ('portal','abyss') AND activity_day <= (now() AT TIME ZONE 'UTC')::date
  GROUP BY a.subject
), best AS (
  SELECT r.subject, max(server_score) AS score
  FROM sheet_abyss_authoritative_runs r JOIN pilots USING (subject)
  WHERE status IN ('death','timeout','completed') AND server_score > 0 AND finished_at IS NOT NULL
  GROUP BY r.subject
), stats AS (
  SELECT subject, coalesce(visits,0) AS visits, coalesce(score,0) AS score
  FROM days FULL JOIN best USING (subject)
), ranked AS (
  SELECT subject, visits, score,
    dense_rank() OVER (ORDER BY visits DESC)::int AS day_rank,
    dense_rank() OVER (ORDER BY score DESC)::int AS score_rank,
    row_number() OVER (ORDER BY visits DESC, subject)::int AS day_place,
    row_number() OVER (ORDER BY score DESC, subject)::int AS score_place,
    row_number() OVER (ORDER BY subject)::int AS pilot
  FROM stats
)
SELECT visits, score, day_rank, score_rank, day_place, score_place, pilot, p.display_name,
       coalesce(subject = $1::text,false) AS mine
FROM ranked JOIN sheet_identity_profiles p USING (subject)
WHERE day_place <= 10 OR score_place <= 10 OR subject = $1::text`;

// The signed-out board is the same for every visitor: build it at most once in 30 s.
const shared = new WeakMap();
export async function pilotBoard(pool, subject, now = Date.now()) {
  if (!subject) {
    const kept = shared.get(pool);
    if (kept && now - kept.at < 30000) return kept.board;
    const board = await build(pool, null);
    shared.set(pool, {at: now, board});
    return board;
  }
  return build(pool, subject);
}
async function build(pool, subject) {
  const {rows} = await pool.query(query, [subject || null]);
  const mine = subject ? rows.find(row => row.mine) : null;
  const days = mine?.visits || 0;
  const table = (prefix, field) => rows
    .filter(row => row[field] > 0 && row[prefix+'_place'] <= 10)
    .sort((a,b) => a[prefix+'_place'] - b[prefix+'_place'])
    .map(row => ({
      rank: row[prefix+'_rank'], value: row[field],
      pilot: playerName(row), mine: Boolean(subject && row.mine)
    }));
  return {
    days: table('day','visits'), scores: table('score','score'),
    awards: awards.map(item => ({...item, earned: Boolean(subject && days >= item.days)})),
    me: subject ? {
      days, dayRank: days ? mine.day_rank : null,
      score: mine?.score || 0, scoreRank: mine?.score ? mine.score_rank : null
    } : null
  };
}
