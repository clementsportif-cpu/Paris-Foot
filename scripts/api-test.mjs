// Test de couverture API-Football : lit seulement, n'écrit rien.
const KEY = (process.env.API_FOOTBALL_KEY || "").trim();
if (!KEY) { console.log("Secret API_FOOTBALL_KEY manquant."); process.exit(1); }
const BASE = "https://v3.football.api-sports.io";
async function get(path) {
  const r = await fetch(BASE + path, { headers: { "x-apisports-key": KEY } });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
}
const st = await get("/status");
const acc = st.j.response || {};
console.log("Compte :", acc.subscription ? `plan ${acc.subscription.plan}, actif=${acc.subscription.active}` : JSON.stringify(st.j.errors || st.j));
if (acc.requests) console.log("Requêtes aujourd'hui :", acc.requests.current, "/", acc.requests.limit_day);

const targets = [
  ["Belgium", /pro league/i], ["Turkey", /s[uü]per lig/i], ["Portugal", /primeira|liga portugal/i],
  ["Switzerland", /super league/i], ["Mexico", /liga mx/i], ["Finland", /veikkausliiga/i],
  ["Norway", /eliteserien/i], ["Germany", /^bundesliga$/i],
];
for (const [country, re] of targets) {
  const l = await get(`/leagues?country=${encodeURIComponent(country)}&type=league&current=true`);
  const hit = (l.j.response || []).find(x => re.test(x.league.name));
  if (!hit) { console.log(`\n${country} : championnat introuvable`, JSON.stringify(l.j.errors || "")); continue; }
  const cur = (hit.seasons || []).find(s => s.current) || hit.seasons?.[0];
  console.log(`\n${country} : ${hit.league.name} (id ${hit.league.id}), saison ${cur?.year}, calendrier=${cur?.coverage?.fixtures?.events !== undefined ? "oui" : "?"}`);
  const f = await get(`/fixtures?league=${hit.league.id}&season=${cur?.year}&next=3`);
  const errs = f.j.errors && Object.keys(f.j.errors).length ? JSON.stringify(f.j.errors) : "";
  console.log(`  prochains matchs : ${(f.j.response || []).length} trouvés ${errs}`);
  for (const m of (f.j.response || [])) console.log(`   ${m.fixture.date}  ${m.teams.home.name} - ${m.teams.away.name}`);
}
