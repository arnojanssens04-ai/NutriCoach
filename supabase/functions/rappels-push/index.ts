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

  // ── Passage horaire (pg_cron) ──
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "interdit" }, 403);

  const H = now.hour, today = now.date;
  const relevant = [PESEE_HOUR, 10, 14, 21];
  if (!relevant.includes(H) && body?.force_hour === undefined) return json({ skipped: true, hour: H });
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

  const report = { hour, push: 0, email: 0 };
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
