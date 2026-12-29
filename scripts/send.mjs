import webpush from "web-push";
import fs from "fs";

const pub = (process.env.VAPID_PUBLIC_KEY || "").trim();
const priv = (process.env.VAPID_PRIVATE_KEY || "").trim();
const subRaw = (process.env.PUSH_SUBSCRIPTION || "").trim();
if (!pub || !priv || !subRaw) {
  console.log("Secrets manquants (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTION) : rien à envoyer.");
  process.exit(0);
}
webpush.setVapidDetails("https://clementsportif-cpu.github.io/Paris-Foot/", pub, priv);
const sub = JSON.parse(subRaw);

const test = process.env.TEST === "true";
async function push(title, body, tag) {
  try {
    await webpush.sendNotification(sub, JSON.stringify({ title, body, tag }));
    console.log("Envoyé :", title, "-", body);
    return true;
  } catch (e) {
    console.log("Échec d'envoi :", e.statusCode, e.body || e.message);
    return false;
  }
}

if (test) {
  const ok = await push("⚽ Test de rappel", "Si tu vois ceci, les notifications fonctionnent.", "test");
  process.exit(ok ? 0 : 1);
}

const fx = JSON.parse(fs.readFileSync("fixtures.json", "utf8")).matches;
let sent = {};
try { sent = JSON.parse(fs.readFileSync("sent.json", "utf8")); } catch {}
const now = Date.now();
const MIN = 60000;
// fenêtre : coup d'envoi entre 40 et 75 minutes (le planificateur GitHub peut avoir du retard)
const due = fx.filter(m => !m.noTime && !m.approx && !sent[m.key]
  && Date.parse(m.t) - now > 40 * MIN && Date.parse(m.t) - now <= 75 * MIN);
const fmt = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
for (const m of due) {
  const mins = Math.round((Date.parse(m.t) - now) / MIN);
  const title = `⚽ Dans ${mins} min : ${m.team}`;
  const body = `${m.home ? m.team + " – " + m.opp : m.opp + " – " + m.team} (${m.comp}, ${fmt(m.t)}). Pense à saisir les cotes.`;
  if (await push(title, body, m.key)) sent[m.key] = new Date().toISOString();
}
for (const k of Object.keys(sent)) if (Date.parse(sent[k]) < now - 7 * 864e5) delete sent[k];
fs.writeFileSync("sent.json", JSON.stringify(sent, null, 1));
console.log(due.length ? `${due.length} rappel(s) traité(s).` : "Aucun match dans la fenêtre.");
