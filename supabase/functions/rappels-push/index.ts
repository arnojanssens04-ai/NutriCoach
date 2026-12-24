// Cap Santé — Edge Function "rappels-push"
// Envoie les rappels (pesée, déjeuner, souper, jour du bilan) par
// notification sur le téléphone, et par e-mail en secours pour ceux qui
// n'ont pas activé les notifications (pesée et bilan uniquement).
//
// Appelée chaque heure par pg_cron (en-tête x-cron-secret).
// Peut aussi être appelée par un utilisateur connecté avec {"test":true}
// pour s'envoyer une notification d'essai.
//
// Secrets à définir (Edge Functions > Secrets) :
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET
//   Resend_API_KEY (déjà présent) + RESEND_FROM (optionnel, ex. "Cap Santé <rappels@mycapsante.be>")
// "Verify JWT" doit être DÉSACTIVÉ : la fonction vérifie elle-même le secret ou le jeton.
//
// Résumé de la semaine pour les admins : le lundi à 8 h (heure belge), chaque
// compte admin reçoit une notification + un e-mail (messages en attente, bilans
// à traiter, patients à surveiller, aliments à vérifier, activité de la semaine).
// Réglable par les secrets RESUME_DAY (ex. "lundi") et RESUME_HOUR (ex. "8").
// Un admin connecté peut s'envoyer un aperçu avec {"resume_test":true}.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const RESEND_KEY = Deno.env.get("Resend_API_KEY") ?? Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://nutricoach.arnojanssens04.workers.dev").replace(/\/$/, "");
const TZ = "Europe/Brussels";
// Heure (belge) du rappel de pesée. Modifiable sans toucher au code via le secret PESEE_HOUR.
const PESEE_HOUR = parseInt(Deno.env.get("PESEE_HOUR") ?? "6", 10);
// Jour et heure (belges) du résumé hebdomadaire envoyé aux admins.
const RESUME_DAY = (Deno.env.get("RESUME_DAY") ?? "lundi").toLowerCase();
const RESUME_HOUR = parseInt(Deno.env.get("RESUME_HOUR") ?? "8", 10);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

webpush.setVapidDetails(APP_URL, VAPID_PUBLIC, VAPID_PRIVATE);
const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

type Msg = { kind: string; title: string; body: string; url: string; email?: boolean };

function localNow() {
  const parts = new Intl.DateTimeFormat("fr-BE", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "long",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: parseInt(get("hour"), 10),
    weekday: get("weekday").toLowerCase(),
  };
}
function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}
function shiftDate(d: string, n: number) {
  const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);
}
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function sendPush(subs: any[], msg: Msg) {
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: msg.title, body: msg.body, url: msg.url, tag: msg.kind }),
        { TTL: 4 * 3600, urgency: "normal" },
      );
      ok++;
      await sb.from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).eq("id", s.id);
    } catch (e: any) {
      const code = e?.statusCode;
      if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("id", s.id);
      else console.error("push error", code, e?.body ?? e?.message);
    }
  }
  return ok;
}

async function sendEmail(to: string, prenom: string, msg: Msg) {
  if (!RESEND_KEY || !RESEND_FROM || !to) return false;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1a1916">
    <h2 style="color:#2d4f1c">${msg.title}</h2>
    <p>Bonjour ${prenom || ""},</p><p>${msg.body}</p>
    <p><a href="${msg.url}" style="display:inline-block;background:#2d4f1c;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">Ouvrir Cap Santé</a></p>
    <p style="font-size:12px;color:#888">Vous pouvez désactiver ces rappels dans votre profil Cap Santé.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: RESEND_FROM, to, subject: msg.title, html }),
  });
  if (!r.ok) console.error("resend", r.status, await r.text());
  return r.ok;
}

async function logSent(userId: string, kind: string, canal: string, today: string) {
  const r = await sb.from("rappels_log").insert({ user_id: userId, kind, canal, sent_on: today });
  return !r.error; // false = déjà envoyé aujourd'hui (contrainte unique)
}


// ═══════════ Résumé hebdomadaire pour les admins ═══════════
// (début des calculs du résumé : fonctions sans accès réseau, testables seules)
function escHtml(s: unknown) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function nomCourt(p: any) { return ((p?.prenom || "Sans nom") + (p?.nom ? " " + String(p.nom).charAt(0) + "." : "")).trim(); }
function plural(n: number, a: string, b: string) { return n > 1 ? b : a; }
function attenteLbl(iso: string, nowMs: number) {
  const h = Math.max(0, (nowMs - Date.parse(/[Zz]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z")) / 3600000);
  return h < 1 ? "moins d'1 h" : h < 48 ? Math.round(h) + " h" : Math.round(h / 24) + " jours";
}

// Mêmes contrôles que la page Contenus (valeurs pour 100 g).
// Même empreinte que la page admin-contenus : « C'est correct » vaut tant que les valeurs ne changent pas.
function numV(v: any) { return v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v); }
function signatureAliment(f: any) {
  return JSON.stringify([String(f.nom || "").trim().toLowerCase(), numV(f.kcal), numV(f.prot), numV(f.gluc), numV(f.lip), numV(f.fibres), numV(f.sucres), numV(f.ags), f.code_barres || null]);
}
function alimentAVerifier(f: any, tous: any[]) {
  if (f.verifie_valeurs && f.verifie_valeurs === signatureAliment(f)) return false;
  const n = (k: string) => numV(f[k]);
  const kcal = n("kcal"), p = n("prot"), g = n("gluc"), l = n("lip"), fi = n("fibres"), su = n("sucres"), ags = n("ags");
  if (kcal === null || p === null || g === null || l === null) return true;
  if (kcal > 900) return true;
  if (kcal > 20 && !p && !g && !l) return true;
  if (kcal > 30 && Math.abs(kcal - (4 * p + 4 * g + 9 * l + 2 * (fi || 0))) / kcal > 0.2) return true;
  if (p + g + l + (fi || 0) > 105) return true;
  if (su !== null && su > g + 0.5) return true;
  if (ags !== null && ags > l + 0.5) return true;
  if (/complet|intégral|integral|son d|avoine/i.test(f.nom || "") && !fi) return true;
  const nm = String(f.nom || "").trim().toLowerCase();
  if (nm && tous.some((o) => o.id !== f.id && String(o.nom || "").trim().toLowerCase() === nm)) return true;
  if (f.code_barres && tous.some((o) => o.id !== f.id && o.code_barres === f.code_barres)) return true;
  return false;
}

type ResumeData = { profiles: any[]; messages: any[]; bilans: any[]; journal: any[]; pesees: any[]; aliments: any[]; changelog: any[] };

export function calculerResume(D: ResumeData, today: string, nowMs: number) {
  const pat = D.profiles.filter((p) => p.role !== "admin");
  const byId: Record<string, any> = {}; pat.forEach((p) => { byId[p.id] = p; });

  // Messages : conversations dont le dernier message visible vient du patient.
  const conv: Record<string, any[]> = {};
  D.messages.filter((m) => !m.deleted_at && byId[m.user_id]).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    .forEach((m) => { (conv[m.user_id] ??= []).push(m); });
  const attente = Object.keys(conv).filter((u) => !conv[u][conv[u].length - 1].is_admin_sender).map((u) => {
    const l = conv[u]; let i = l.length - 1; while (i > 0 && !l[i - 1].is_admin_sender) i--;
    return { uid: u, nom: nomCourt(byId[u]), depuis: l[i].created_at };
  }).sort((a, b) => String(a.depuis).localeCompare(String(b.depuis)));

  // Bilans : « souhaite en parler » non traité (dernier bilan) et ajustements kcal en attente.
  const dernierBilan: Record<string, any> = {};
  D.bilans.filter((b) => byId[b.user_id]).forEach((b) => { const x = dernierBilan[b.user_id]; if (!x || String(b.date) > String(x.date)) dernierBilan[b.user_id] = b; });
  const parler = Object.values(dernierBilan).filter((b: any) => b.souhaite_en_parler && !b.parler_traite).map((b: any) => nomCourt(byId[b.user_id]));
  const ajust = D.bilans.filter((b) => byId[b.user_id] && b.kcal_ajustement_status === "pending").map((b) => nomCourt(byId[b.user_id]));

  // Patients à surveiller (mêmes règles que l'espace admin).
  const surveil: { uid: string; nom: string; type: string }[] = [];
  const pw: Record<string, any[]> = {};
  D.pesees.filter((p) => byId[p.user_id] && String(p.date) >= shiftDate(today, -21)).sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .forEach((p) => { (pw[p.user_id] ??= []).push(p); });
  Object.keys(pw).forEach((u) => {
    const l = pw[u]; if (l.length < 2) return;
    const a = l[0], b = l[l.length - 1], d = daysBetween(String(a.date).slice(0, 10), String(b.date).slice(0, 10)), drop = Number(a.poids) - Number(b.poids);
    if (d >= 7 && drop >= 1.5 && drop / d * 7 > 1) surveil.push({ uid: u, nom: nomCourt(byId[u]), type: "verifier" });
  });
  const jours: Record<string, { kcal: number; repas: Set<string> }> = {};
  const last: Record<string, string> = {};
  D.journal.filter((e) => byId[e.user_id]).forEach((e) => {
    const dt = String(e.date).slice(0, 10), k = e.user_id + "|" + dt;
    const x = jours[k] ??= { kcal: 0, repas: new Set() }; x.kcal += Number(e.kcal) || 0; x.repas.add(e.repas);
    if (!last[e.user_id] || dt > last[e.user_id]) last[e.user_id] = dt;
  });
  Object.keys(byId).forEach((u) => {
    let run = 0, best = 0;
    for (let i = 6; i >= 1; i--) { const x = jours[u + "|" + shiftDate(today, -i)]; if (x && x.repas.size >= 2 && x.kcal < 1000) { run++; best = Math.max(best, run); } else run = 0; }
    if (best >= 3 && !surveil.some((s) => s.uid === u)) surveil.push({ uid: u, nom: nomCourt(byId[u]), type: "verifier" });
  });
  Object.keys(last).forEach((u) => {
    const gap = daysBetween(last[u], today), p = byId[u];
    if (gap >= 5 && p.created_at && daysBetween(String(p.created_at).slice(0, 10), today) > 7 && !surveil.some((s) => s.uid === u)) surveil.push({ uid: u, nom: nomCourt(p), type: "relancer" });
  });

  // Activité : personnes ayant noté au moins un repas, cette semaine contre la précédente.
  const actifs = (a: number, b: number) => new Set(D.journal.filter((e) => { const dt = String(e.date).slice(0, 10); return byId[e.user_id] && dt >= shiftDate(today, -b) && dt <= shiftDate(today, -a); }).map((e) => e.user_id)).size;
  const semaine = actifs(0, 6), avant = actifs(7, 13);
  const nouveaux = pat.filter((p) => p.created_at && String(p.created_at).slice(0, 10) >= shiftDate(today, -6)).length;
  const bilansRecus = D.bilans.filter((b) => byId[b.user_id] && String(b.date).slice(0, 10) >= shiftDate(today, -6)).length;

  const aliments = D.aliments.filter((f) => alimentAVerifier(f, D.aliments)).length;
  const brouillons = D.changelog.filter((c) => !c.published).length;
  const aTraiter = attente.length + parler.length + ajust.length + surveil.filter((s) => s.type === "verifier").length;
  return { attente, parler, ajust, surveil, semaine, avant, nouveaux, bilansRecus, aliments, brouillons, aTraiter, total: pat.length, nowMs };
}

export function resumeTextes(R: ReturnType<typeof calculerResume>, prenom: string, appUrl: string) {
  const v = R.surveil.filter((s) => s.type === "verifier"), rl = R.surveil.filter((s) => s.type === "relancer");
  const morceaux: string[] = [];
  if (R.attente.length) morceaux.push(R.attente.length + " message" + plural(R.attente.length, "", "s") + " en attente");
  if (R.parler.length + R.ajust.length) morceaux.push((R.parler.length + R.ajust.length) + " bilan" + plural(R.parler.length + R.ajust.length, "", "s") + " à traiter");
  if (v.length) morceaux.push(v.length + " patient" + plural(v.length, "", "s") + " à vérifier");
  if (rl.length) morceaux.push(rl.length + " à relancer");
  const titre = "Votre semaine Cap Santé" + (R.aTraiter ? " · " + R.aTraiter + " chose" + plural(R.aTraiter, "", "s") + " à traiter" : "");
  const push = morceaux.length ? morceaux.join(" · ") : `Rien d'urgent. ${R.semaine} personne${plural(R.semaine, "", "s")} active${plural(R.semaine, "", "s")} cette semaine.`;

  const evo = R.semaine - R.avant;
  const liste = (noms: string[], max = 5) => noms.length ? escHtml(noms.slice(0, max).join(", ")) + (noms.length > max ? " et " + (noms.length - max) + " autre" + plural(noms.length - max, "", "s") : "") : "";
  const ligne = (n: number, txt: string, detail: string, lien: string, bouton: string) => n ? `<tr><td style="padding:12px 16px;border-top:1px solid #ece7dd">
      <div style="font-size:15px"><b style="font-size:20px;color:#2d4f1c">${n}</b>&nbsp; ${txt}</div>
      ${detail ? `<div style="font-size:13px;color:#5c5852;margin-top:3px">${detail}</div>` : ""}
      <a href="${appUrl}/${lien}" style="font-size:13px;color:#2d4f1c;font-weight:bold">${bouton} →</a></td></tr>` : "";
  const att = R.attente.map((a) => a.nom + " (depuis " + attenteLbl(String(a.depuis), R.nowMs) + ")");
  const rows = [
    ligne(R.attente.length, "message" + plural(R.attente.length, "", "s") + " en attente de réponse", liste(att), "admin-messages.html", "Répondre"),
    ligne(R.parler.length, "patient" + plural(R.parler.length, " veut", "s veulent") + " en parler après son bilan", liste(R.parler), "bilan_recap.html", "Voir les bilans"),
    ligne(R.ajust.length, "ajustement" + plural(R.ajust.length, "", "s") + " de calories à valider", liste(R.ajust), "bilan_recap.html", "Valider"),
    ligne(v.length, "patient" + plural(v.length, "", "s") + " à vérifier dans l’espace admin", liste(v.map((s) => s.nom)), "admin-patients.html", "Voir les signaux"),
    ligne(rl.length, "patient" + plural(rl.length, "", "s") + " à relancer (plus de repas notés depuis 5 jours)", liste(rl.map((s) => s.nom)), "admin-patients.html", "Voir les patients"),
    ligne(R.aliments, "aliment" + plural(R.aliments, "", "s") + " ajouté" + plural(R.aliments, "", "s") + " aux valeurs à vérifier", "", "admin-contenus.html#aliments", "Contrôler"),
    ligne(R.brouillons, "mise" + plural(R.brouillons, "", "s") + " à jour en brouillon", "", "admin-contenus.html", "Reprendre"),
  ].join("");
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1a1916;background:#fbf9f4;padding:24px;border-radius:16px">
    <h2 style="color:#2d4f1c;margin:0 0 4px">Votre semaine Cap Santé</h2>
    <p style="margin:0 0 16px;color:#5c5852">Bonjour ${escHtml(prenom || "")}, voici le point du lundi.</p>
    <table style="width:100%;border-collapse:collapse;background:#fff;border-radius:12px" cellpadding="0">
      <tr><td style="padding:14px 16px">
        <div style="font-size:15px"><b style="font-size:20px">${R.semaine}</b>&nbsp; personne${plural(R.semaine, "", "s")} active${plural(R.semaine, "", "s")} cette semaine
        <span style="color:${evo > 0 ? "#2d4f1c" : evo < 0 ? "#8b2a2a" : "#5c5852"}">(${evo > 0 ? "+" + evo : evo < 0 ? "−" + Math.abs(evo) : "±0"} par rapport à la semaine dernière)</span></div>
        <div style="font-size:13px;color:#5c5852;margin-top:3px">${R.nouveaux} nouvelle${plural(R.nouveaux, "", "s")} inscription${plural(R.nouveaux, "", "s")} · ${R.bilansRecus} bilan${plural(R.bilansRecus, "", "s")} reçu${plural(R.bilansRecus, "", "s")} · ${R.total} compte${plural(R.total, "", "s")} au total</div>
      </td></tr>
      ${rows || `<tr><td style="padding:12px 16px;border-top:1px solid #ece7dd;font-size:15px">Rien à traiter cette semaine. 🌿</td></tr>`}
    </table>
    <p style="margin:20px 0 0"><a href="${appUrl}/admin-accueil.html" style="display:inline-block;background:#2d4f1c;color:#fff;padding:11px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Ouvrir l'espace admin</a></p>
    <p style="font-size:12px;color:#888;margin-top:18px">Signaux calculés automatiquement, à confirmer avec la personne. Cet e-mail est envoyé chaque lundi aux comptes administrateurs.</p></div>`;
  return { titre, push, html };
}
// (fin des calculs du résumé)

async function fetchAllRows(build: () => any) {
  let out: any[] = [];
  for (let from = 0; from < 60000; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw new Error(error.message);
    out = out.concat(data ?? []);
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function envoyerResume(today: string, seulement?: string) {
  const [profiles, messages, bilans, journal, pesees, aliments, changelog] = await Promise.all([
    fetchAllRows(() => sb.from("profiles").select("id,prenom,nom,email,role,created_at").order("id")),
    fetchAllRows(() => sb.from("messages").select("id,user_id,is_admin_sender,created_at,deleted_at").order("id")),
    fetchAllRows(() => sb.from("bilans").select("id,user_id,date,souhaite_en_parler,parler_traite,kcal_ajustement_status").gte("date", shiftDate(today, -120)).order("id")),
    fetchAllRows(() => sb.from("journal").select("id,user_id,date,repas,kcal").gte("date", shiftDate(today, -34)).order("id")),
    fetchAllRows(() => sb.from("pesees").select("user_id,date,poids").gte("date", shiftDate(today, -21)).order("date")),
    // verifie_valeurs n'existe qu'après le SQL « 5 - aliments verifies » : sinon on relit sans.
    fetchAllRows(() => sb.from("aliments_custom").select("id,nom,code_barres,kcal,prot,gluc,lip,fibres,sucres,ags,verifie_valeurs").order("id"))
      .catch(() => fetchAllRows(() => sb.from("aliments_custom").select("id,nom,code_barres,kcal,prot,gluc,lip,fibres,sucres,ags").order("id"))),
    fetchAllRows(() => sb.from("changelog").select("id,published").order("id")),
  ]);
  const R = calculerResume({ profiles, messages, bilans, journal, pesees, aliments, changelog }, today, Date.now());
  const admins = profiles.filter((p) => p.role === "admin" && (!seulement || p.id === seulement));
  const sansEmail = admins.filter((a) => !a.email).map((a) => a.id);
  const emails: Record<string, string> = {};
  admins.forEach((a) => { if (a.email) emails[a.id] = a.email; });
  if (sansEmail.length) {
    for (let page = 1; page <= 10; page++) {
      const { data } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
      (data?.users ?? []).forEach((u: any) => { if (u.email && sansEmail.includes(u.id)) emails[u.id] = u.email; });
      if (!data || data.users.length < 1000) break;
    }
  }
  const out = { admins: admins.length, push: 0, email: 0, a_traiter: R.aTraiter };
  for (const a of admins) {
    const T = resumeTextes(R, a.prenom ?? "", APP_URL);
    const { data: subs } = await sb.from("push_subscriptions").select("*").eq("user_id", a.id);
    if (subs?.length && (seulement || await logSent(a.id, "resume_admin_push", "push", today))) {
      if ((await sendPush(subs, { kind: "resume_admin", title: T.titre, body: T.push, url: APP_URL + "/admin-accueil.html" })) > 0) out.push++;
    }
    if (RESEND_KEY && RESEND_FROM && emails[a.id] && (seulement || await logSent(a.id, "resume_admin_email", "email", today))) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: RESEND_FROM, to: emails[a.id], subject: T.titre, html: T.html }),
      });
      if (r.ok) out.email++; else console.error("resend résumé", r.status, await r.text());
    }
  }
  return out;
}

// ── Encourager son binôme ──
// Messages fixes (jamais de texte libre envoyé par l'app). Les clés doivent
// rester identiques à celles de defis-ui.js.
const ENCOURAGEMENTS: Record<string, string> = {
  ensemble: "On lâche rien, on y arrive ensemble ! 💪",
  bravo: "Bravo pour aujourd’hui ! 👏",
  sommet: "Encore un effort, le sommet est tout près ! 🏔️",
  coucou: "Petit coucou pour la motivation 😊",
};
const ENCOURAGEMENTS_PAR_JOUR = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function encourager(moi: string, e: any, today: string) {
  const kind = e?.kind === "duel" ? "duel" : "defi";
  const id = String(e?.id ?? "");
  const cle = ENCOURAGEMENTS[e?.message] ? String(e.message) : "ensemble";
  if (!UUID.test(id)) return json({ error: "défi inconnu" }, 400);
  const table = kind === "duel" ? "duo_combats" : "duo_challenges";
  const { data: d } = await sb.from(table).select("id,status,creator_id,partner_id").eq("id", id).maybeSingle();
  if (!d || d.status !== "active" || !d.partner_id) return json({ error: "défi introuvable ou terminé" }, 404);
  if (moi !== d.creator_id && moi !== d.partner_id) return json({ error: "vous ne participez pas à ce défi" }, 403);
  const dest = moi === d.creator_id ? d.partner_id : d.creator_id;

  // 3 encouragements par jour et par défi au maximum (anti-spam).
  let place = 0;
  for (let i = 1; i <= ENCOURAGEMENTS_PAR_JOUR && !place; i++) if (await logSent(moi, `encourage_${id}_${i}`, "push", today)) place = i;
  if (!place) return json({ sent: 0, reason: "limite du jour atteinte" }, 429);

  const [fromR, destR, subsR] = await Promise.all([
    sb.from("profiles").select("prenom").eq("id", moi).maybeSingle(),
    sb.from("profiles").select("rappels").eq("id", dest).maybeSingle(),
    sb.from("push_subscriptions").select("*").eq("user_id", dest),
  ]);
  const prenom = String(fromR.data?.prenom ?? "").trim() || "Votre binôme";
  const veut = destR.data?.rappels?.encouragements !== false;
  let sent = 0;
  if (veut && subsR.data?.length) {
    sent = await sendPush(subsR.data, {
      kind: "encourage", title: `${prenom} vous encourage`,
      body: `« ${ENCOURAGEMENTS[cle]} » Ouvrez votre ${kind === "duel" ? "duel" : "défi"} pour voir où vous en êtes.`,
      url: APP_URL + (kind === "duel" ? "/combat.html" : "/defis.html"),
    });
  }
  const ins = await sb.from("defi_encouragements").insert({ kind, defi_id: id, from_id: moi, to_id: dest, message_key: cle, pushed: sent > 0 });
  if (ins.error) console.error("defi_encouragements", ins.error.message);
  return json({ sent, reason: sent ? undefined : (veut ? "pas de notifications" : "désactivé"), restants: ENCOURAGEMENTS_PAR_JOUR - place });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const now = localNow();
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* vide */ }

  // ── Notification d'essai, demandée par l'utilisateur connecté ──
  if (body?.test === true) {
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error } = await sb.auth.getUser(jwt);
    if (error || !u?.user) return json({ error: "non authentifié" }, 401);
    const { data: subs } = await sb.from("push_subscriptions").select("*").eq("user_id", u.user.id);
    if (!subs?.length) return json({ sent: 0, reason: "aucun abonnement" });
    const okLog = await logSent(u.user.id, "test_" + now.hour, "push", now.date);
    if (!okLog) return json({ sent: 0, reason: "un essai par heure maximum" }, 429);
    const sent = await sendPush(subs, { kind: "test", title: "Cap Santé 🧭", body: "Les rappels fonctionnent sur cet appareil.", url: APP_URL + "/dashboard.html" });
    return json({ sent });
  }

  // ── Encouragement d'un binôme (défi à deux ou duel), envoyé par l'utilisateur connecté ──
  if (body?.encourager) {
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error } = await sb.auth.getUser(jwt);
    if (error || !u?.user) return json({ error: "non authentifié" }, 401);
    try { return await encourager(u.user.id, body.encourager, now.date); } catch (e: any) { console.error("encourager", e); return json({ error: "erreur" }, 500); }
  }

  // ── Aperçu du résumé hebdomadaire, demandé par un admin connecté ──
  if (body?.resume_test === true) {
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error } = await sb.auth.getUser(jwt);
    if (error || !u?.user) return json({ error: "non authentifié" }, 401);
    const { data: me } = await sb.from("profiles").select("role").eq("id", u.user.id).maybeSingle();
    if (me?.role !== "admin") return json({ error: "réservé aux administrateurs" }, 403);
    if (!(await logSent(u.user.id, "resume_test_" + now.hour, "push", now.date))) return json({ sent: 0, reason: "un aperçu par heure maximum" }, 429);
    try { return json(await envoyerResume(now.date, u.user.id)); } catch (e: any) { return json({ error: e?.message ?? String(e) }, 500); }
  }

  // ── Passage horaire (pg_cron) ──
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "interdit" }, 403);

  const H = now.hour, today = now.date;
  // Résumé hebdomadaire des admins (une seule fois par jour grâce à rappels_log).
  let resume: unknown = null;
  if ((now.weekday === RESUME_DAY && H === RESUME_HOUR) || body?.force_resume === true) {
    try { resume = await envoyerResume(today); } catch (e: any) { console.error("résumé admin", e); resume = { error: e?.message ?? String(e) }; }
  }
  const relevant = [PESEE_HOUR, 10, 14, 21];
  if (!relevant.includes(H) && body?.force_hour === undefined) return json({ skipped: true, hour: H, resume });
  const hour = typeof body?.force_hour === "number" ? body.force_hour : H;

  const [profR, subsR, peseesR, bilansR, journalR, logR] = await Promise.all([
    sb.from("profiles").select("id,prenom,objectif,jour_bilan,rappels,created_at"),
    sb.from("push_subscriptions").select("*"),
    sb.from("pesees").select("user_id,date").gte("date", shiftDate(today, -120)),
    sb.from("bilans").select("user_id,date,poids").gte("date", shiftDate(today, -120)),
    sb.from("journal").select("user_id,date,repas").gte("date", shiftDate(today, -7)),
    sb.from("rappels_log").select("user_id,kind,sent_on").gte("sent_on", shiftDate(today, -14)),
  ]);
  if (profR.error) return json({ error: profR.error.message }, 500);

  const subsBy: Record<string, any[]> = {};
  (subsR.data ?? []).forEach((s) => { (subsBy[s.user_id] ??= []).push(s); });
  const lastWeight: Record<string, string> = {};
  const bump = (u: string, d: string) => { d = String(d).slice(0, 10); if (!lastWeight[u] || d > lastWeight[u]) lastWeight[u] = d; };
  (peseesR.data ?? []).forEach((r) => bump(r.user_id, r.date));
  (bilansR.data ?? []).forEach((r) => { if (r.poids) bump(r.user_id, r.date); });
  const bilanToday = new Set((bilansR.data ?? []).filter((r) => String(r.date).slice(0, 10) === today).map((r) => r.user_id));
  const activeUsers = new Set((journalR.data ?? []).map((r) => r.user_id));
  const mealsToday: Record<string, Set<string>> = {};
  (journalR.data ?? []).filter((r) => String(r.date).slice(0, 10) === today).forEach((r) => { (mealsToday[r.user_id] ??= new Set()).add(r.repas); });
  const lastSent: Record<string, string> = {};
  (logR.data ?? []).forEach((r) => { const k = r.user_id + "|" + r.kind; if (!lastSent[k] || r.sent_on > lastSent[k]) lastSent[k] = r.sent_on; });

  // E-mails (secours) : seulement si nécessaire, on récupère les adresses.
  let emails: Record<string, string> = {};
  const needEmails = RESEND_KEY && RESEND_FROM && (hour === PESEE_HOUR || hour === 10);
  if (needEmails) {
    for (let page = 1; page <= 10; page++) {
      const { data } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
      (data?.users ?? []).forEach((u: any) => { if (u.email) emails[u.id] = u.email; });
      if (!data || data.users.length < 1000) break;
    }
  }

  const report = { hour, push: 0, email: 0, resume };
  for (const p of profR.data ?? []) {
    const prefs = Object.assign({ pesee: true, repas: true, bilan: true, email: true }, p.rappels ?? {});
    const subs = subsBy[p.id] ?? [];
    const hasPush = subs.length > 0;
    let msg: Msg | null = null;

    const refDate = lastWeight[p.id] ?? (p.created_at ? String(p.created_at).slice(0, 10) : null);
    const ageW = refDate ? daysBetween(refDate, today) : 0;
    const lastPeseeRappel = lastSent[p.id + "|pesee"];
    const peseeDue = prefs.pesee && ageW >= 7 && (!lastPeseeRappel || daysBetween(lastPeseeRappel, today) >= 6);

    if (hour === PESEE_HOUR) {
      if (peseeDue) {
        msg = ageW >= 30
          ? { kind: "pesee", title: "Un poids récent, s'il vous plaît ⚖️", body: `Votre dernier poids date de ${ageW} jours. Pesez-vous ce matin, à jeun, après les toilettes : c'est ce qui garde vos objectifs justes.`, url: APP_URL + "/dashboard.html", email: true }
          : { kind: "pesee", title: "Petite pesée ce matin ? ⚖️", body: "À jeun, après les toilettes, sur la même balance. C'est la tendance qui compte, pas le chiffre du jour.", url: APP_URL + "/dashboard.html", email: true };
      }
    } else if (hour === 10) {
      if (prefs.bilan && (p.jour_bilan || "dimanche") === now.weekday && !bilanToday.has(p.id)) {
        msg = { kind: "bilan", title: "C'est le jour de votre bilan 📊", body: "Quelques minutes pour faire le point sur votre semaine et ajuster votre plan avec votre diététicien.", url: APP_URL + "/bilan.html", email: true };
      }
    } else if (hour === 14 && hasPush) {
      if (prefs.repas && activeUsers.has(p.id) && !(mealsToday[p.id]?.has("lunch"))) {
        msg = { kind: "dejeuner", title: "Votre déjeuner 🍽️", body: "Vous ne l'avez pas encore noté. 30 secondes suffisent (ou « Copier hier » si c'est le même).", url: APP_URL + "/dashboard.html" };
      }
    } else if (hour === 21 && hasPush) {
      if (prefs.repas && activeUsers.has(p.id) && !(mealsToday[p.id]?.has("dinner"))) {
        msg = { kind: "souper", title: "Votre souper 🌙", body: "Notez-le pour que votre journée soit complète. Bonne soirée !", url: APP_URL + "/dashboard.html" };
      }
    }
    if (!msg) continue;

    if (hasPush) {
      if (!(await logSent(p.id, msg.kind, "push", today))) continue;
      report.push += (await sendPush(subs, msg)) > 0 ? 1 : 0;
    } else if (msg.email && prefs.email && emails[p.id]) {
      if (!(await logSent(p.id, msg.kind, "email", today))) continue;
      if (await sendEmail(emails[p.id], p.prenom ?? "", msg)) report.email++;
    }
  }
  return json(report);
});
