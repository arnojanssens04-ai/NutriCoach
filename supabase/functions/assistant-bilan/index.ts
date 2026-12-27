// Cap Santé — Edge Function "assistant-bilan"
// Répond automatiquement aux bilans hebdomadaires dans le chat du patient,
// en se présentant clairement comme l'assistant IA de Cap Santé.
//
// Garde-fous (décidés AVANT tout appel à l'IA, par des règles fixes) :
//  - pas de consentement explicite du patient → rien n'est envoyé à l'IA ;
//  - signaux de détresse, de trouble alimentaire, de symptôme médical,
//    perte de poids trop rapide, IMC bas, mineur, pathologie rénale,
//    demande d'échange humain → PAS de réponse IA : message d'attente
//    bienveillant + bilan marqué "à traiter" + notification à l'admin ;
//  - l'IA ne reçoit ni nom, ni e-mail, ni identifiant (prénom réinséré après).
//
// Appels :
//  - par le patient juste après son bilan : {"bilan_id": "..."} + son jeton ;
//  - par pg_cron (x-cron-secret) pour rattraper les bilans des 7 derniers
//    jours restés sans réponse : {} ;
//  - "Verify JWT" doit être DÉSACTIVÉ (la fonction vérifie elle-même).
//
// Secrets : GEMINI_API_KEY (déjà présent), CRON_SECRET, VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY (déjà ajoutés pour les rappels). Optionnel : GEMINI_MODELS.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const MODELS = (Deno.env.get("GEMINI_MODELS") ?? "gemini-2.5-flash,gemini-2.5-flash-lite").split(",").map((s) => s.trim()).filter(Boolean);
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://mycapsante.be").replace(/\/$/, "");
const BOT_SENDER = "00000000-0000-0000-0000-000000000000";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
if (VAPID_PUBLIC && VAPID_PRIVATE) webpush.setVapidDetails(APP_URL, VAPID_PUBLIC, VAPID_PRIVATE);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
function shiftDate(d: string, n: number) {
  const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);
}
const norm = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// ── Règles de sécurité ────────────────────────────────────────────────
const CRISE = /suicid|me tuer|en finir|plus envie de vivre|mourir|automutil|scarif|me faire du mal|me blesser/;
const SENSIBLE = /vomi|laxatif|purge|ne mange (plus|rien|presque)|saute(r)? (tous )?les repas|anorex|boulim|hyperphag|crise(s)? alimentaire|compuls|culpabil|degout|malaise|evanoui|douleur.{0,20}poitrine|palpitation|essouffl|sang |sang$|enceinte|grossesse|allait|hypo(glycemie)?s?\b|insuline|dialyse|chimio|medicament|traitement/;

function freeText(b: any) {
  return [b.ecart_alimentaire, b.objectifs_notes, b.commentaire_libre, b.contexte_semaine].filter(Boolean).join(" \n ");
}

type Verdict = { escalade: false } | { escalade: true; motif: string; crise: boolean };

function safety(b: any, p: any, weights: { date: string; poids: number }[]): Verdict {
  const txt = norm(freeText(b));
  if (CRISE.test(txt)) return { escalade: true, motif: "détresse exprimée dans le texte libre", crise: true };
  if (SENSIBLE.test(txt)) return { escalade: true, motif: "sujet médical ou alimentaire sensible dans le texte libre", crise: false };
  if (b.souhaite_en_parler) return { escalade: true, motif: "le patient a demandé à en parler", crise: false };
  if (p.age && p.age < 18) return { escalade: true, motif: "patient mineur", crise: false };
  const path: string[] = Array.isArray(p.pathologies) ? p.pathologies : [];
  if (path.includes("renal")) return { escalade: true, motif: "pathologie rénale : réponse humaine requise", crise: false };
  const poids = b.poids || p.poids, taille = p.taille;
  if (poids && taille) {
    const imc = poids / Math.pow(taille / 100, 2);
    if (imc < 18.5) return { escalade: true, motif: `IMC bas (${imc.toFixed(1)})`, crise: false };
  }
  if (weights.length >= 2) {
    const a = weights[0], z = weights[weights.length - 1];
    const days = (Date.parse(z.date) - Date.parse(a.date)) / 86400000;
    if (days >= 14) {
      const perSemaine = ((a.poids - z.poids) / a.poids) * 100 / (days / 7);
      if (perSemaine > 1) return { escalade: true, motif: `perte de poids rapide (${perSemaine.toFixed(1)} %/semaine)`, crise: false };
    }
  }
  if (norm(b.humeur_semaine) === "difficile" && norm(b.niveau_energie) === "difficile") {
    return { escalade: true, motif: "humeur et énergie difficiles", crise: false };
  }
  return { escalade: false };
}

// ── Contexte envoyé à l'IA (anonyme) ──────────────────────────────────
const LABELS: Record<string, string> = {
  contexte_semaine: "Événement particulier", respect_plan: "Respect du plan", envies_sucrees: "Envies incontrôlables",
  faim_entre_repas: "Faim entre les repas", acces_alimentation: "Accès à une alimentation saine", ecart_alimentaire: "Écarts décrits",
  activite_semaine: "Activité physique", troubles_digestifs: "Digestion", sommeil: "Sommeil", retention_eau: "Ballonnements / rétention d'eau",
  cycle_phase: "Phase du cycle", niveau_energie: "Énergie", humeur_semaine: "Humeur", diabetes_fatigue: "Fatigue après les repas (diabète)",
  diabetes_envies_sucre: "Envies de sucre (diabète)", hta_sel: "Sel limité (HTA)", hta_symptomes: "Maux de tête / vertiges (HTA)",
  objectifs_notes: "Objectifs pour la semaine prochaine", commentaire_libre: "Commentaire libre",
};
const PATHO: Record<string, string> = { diabetes: "diabète", cholesterol: "cholestérol", hypertension: "hypertension", cardiac: "pathologie cardiaque", obesity: "obésité" };

function buildContext(b: any, prev: any[], p: any, weights: any[], journal: any[], water: any[] = []) {
  const lines: string[] = [];
  const obj = p.objectif === "perte" ? "perdre du poids" : p.objectif === "prise" ? "prendre du poids" : "maintenir son poids";
  lines.push(`PROFIL : ${p.sexe === "M" ? "homme" : p.sexe === "F" ? "femme" : "personne"}, ${p.age ?? "?"} ans, ${p.taille ?? "?"} cm. Objectif : ${obj}` +
    (p.poids_vise ? ` (poids visé ${p.poids_vise} kg)` : "") + (p.rythme_perte && p.objectif === "perte" ? `, rythme ${p.rythme_perte}` : "") + ".");
  const path = (Array.isArray(p.pathologies) ? p.pathologies : []).map((x: string) => PATHO[x] ?? x).filter(Boolean);
  if (path.length) lines.push("PATHOLOGIES DÉCLARÉES : " + path.join(", ") + ".");
  if (p.activite) lines.push("NIVEAU D'ACTIVITÉ DÉCLARÉ : " + p.activite + ".");

  lines.push("\nBILAN DE CETTE SEMAINE :");
  if (b.poids) lines.push(`- Poids : ${b.poids} kg`);
  if (b.tour_taille) lines.push(`- Tour de taille : ${b.tour_taille} cm`);
  for (const k of Object.keys(LABELS)) if (b[k]) lines.push(`- ${LABELS[k]} : ${String(b[k]).slice(0, 600)}`);
  if (b.kcal_ajustement_status === "pending" && b.kcal_ajustement_raison) {
    lines.push(`- Proposition d'ajustement calorique en attente de validation par le diététicien : ${b.kcal_ajustement_raison}`);
  }

  if (weights.length >= 2) {
    lines.push("\nÉVOLUTION DU POIDS (5 dernières semaines) : " + weights.map((w) => `${w.date} ${w.poids} kg`).join(" ; "));
  }
  if (prev.length) {
    const pb = prev[0];
    const bits = ["respect_plan", "sommeil", "niveau_energie", "humeur_semaine"].filter((k) => pb[k]).map((k) => `${LABELS[k]} : ${pb[k]}`);
    if (pb.objectifs_notes) bits.push(`objectifs qu'il/elle s'était fixés : « ${String(pb.objectifs_notes).slice(0, 300)} »`);
    if (bits.length) lines.push("\nBILAN PRÉCÉDENT : " + bits.join(" ; ") + ".");
  }
  // Tendance du poids : pente sur les pesées des 5 dernières semaines.
  if (weights.length >= 3) {
    const t0 = Date.parse(weights[0].date), xs = weights.map((w) => (Date.parse(w.date) - t0) / 86400000 / 7), ys = weights.map((w) => w.poids);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const den = xs.reduce((a, x) => a + (x - mx) * (x - mx), 0);
    if (den > 0.5) {
      const pente = xs.reduce((a, x, k) => a + (x - mx) * (ys[k] - my), 0) / den;
      lines.push(`TENDANCE DU POIDS : ${pente <= -0.05 ? "en baisse" : pente >= 0.05 ? "en hausse" : "stable"} (environ ${pente > 0 ? "+" : ""}${pente.toFixed(1).replace(".", ",")} kg par semaine).`);
    }
  }

  // Journal : on dit combien de jours sont notés, et on ne donne des moyennes
  // que s'il y a assez de jours pour qu'elles veuillent dire quelque chose.
  const days = [...new Set(journal.map((j) => String(j.date).slice(0, 10)))];
  const n = days.length;
  if (!n) lines.push("\nJOURNAL ALIMENTAIRE : rien n'a été noté cette semaine. Beaucoup de personnes ne notent pas tout : n'en tire AUCUNE conclusion sur ce qu'elle a mangé.");
  else {
    lines.push(`\nJOURNAL ALIMENTAIRE (7 derniers jours) : ${n} jour(s) sur 7 avec au moins un repas noté.`);
    const pdj = days.filter((d) => journal.some((j) => String(j.date).slice(0, 10) === d && j.repas === "breakfast")).length;
    if (n >= 3) {
      lines.push(`- Petit-déjeuner noté ${pdj} jour(s) sur ${n} jours notés (un repas non noté n'est pas forcément un repas sauté).`);
      const tot = journal.reduce((a: any, j: any) => {
        const q = (+j.quantite || 0) / 100;
        a.prot += +j.proteines || 0; a.fib += (+j.food_fibres_100 || 0) * q; a.na += (+j.food_na_100 || 0) * q;
        if (j.is_ultra_processed) a.ultra++;
        return a;
      }, { prot: 0, fib: 0, na: 0, ultra: 0 });
      lines.push(`- Sur les jours notés, en moyenne : ~${Math.round(tot.prot / n)} g de protéines et ~${Math.round(tot.fib / n)} g de fibres par jour (repère fibres : 25 à 30 g). Les jours peuvent être incomplets : reste prudent.`);
      if (tot.ultra) lines.push(`- Aliments ultra-transformés notés : ${tot.ultra} sur la semaine.`);
      if (path.includes("hypertension") && tot.na > 0) lines.push(`- Sodium moyen sur les jours notés : ~${Math.round(tot.na / n)} mg par jour (repère : 2 000 mg).`);
    } else lines.push("- Trop peu de jours notés pour tirer des moyennes : ne commente pas les quantités mangées.");
  }

  // Eau : seulement si la personne l'a notée.
  const eau = (water || []).filter((w: any) => +w.ml > 0);
  if (eau.length >= 3) lines.push(`\nEAU NOTÉE : ${eau.length} jour(s) sur 7, en moyenne ${(eau.reduce((a: number, w: any) => a + +w.ml, 0) / eau.length / 1000).toFixed(1).replace(".", ",")} L les jours notés.`);
  else lines.push("\nEAU : peu ou pas notée cette semaine. Beaucoup de personnes ne la notent pas : n'en tire AUCUNE conclusion sur ce qu'elle a bu.");
  return lines.join("\n");
}

const SYSTEM = `Tu es l'assistant IA de Cap Santé, une application belge et gratuite de suivi nutritionnel. Tu réponds au bilan hebdomadaire d'un patient, dans le chat de l'application, comme le ferait un diététicien bienveillant lors d'un suivi, mais tu n'es PAS un diététicien ni un médecin et tu ne le prétends jamais.

Règles de fond :
- Appuie-toi UNIQUEMENT sur les informations fournies. N'invente aucune donnée, aucune mesure, aucun antécédent, aucun aliment.
- Données manquantes : beaucoup de personnes ne notent ni tous leurs repas ni leur eau. Une information absente ne veut rien dire : ne la commente pas, ne la reproche jamais, n'en déduis rien. Ne demande pas de noter davantage, sauf si la personne en parle elle-même.
- Cite au moins UN fait précis de sa semaine tiré des données (ex. : un nombre de jours notés, la tendance du poids, une réponse du bilan, un mot de son commentaire), pour que la réponse ne puisse s'adresser qu'à elle.
- Si elle s'était fixé un objectif au bilan précédent, dis simplement où elle en est d'après les données ; si les données ne permettent pas de le savoir, demande-lui en une courte question comment ça s'est passé.
- Chaque lien de cause à effet doit être vrai et prudent (« souvent », « peut »). Ne rattache pas un aliment à un nutriment qu'il contient peu (ex. : une crêpe ou un latte ne sont pas « salés »).
- Pathologies : n'en parle que si quelque chose dans les données de la semaine s'y rapporte, et reste dans les recommandations générales reconnues, sans restriction stricte.
- Ne donne jamais d'objectif calorique chiffré, de dose, ni de conseil sur un médicament. N'écris aucun nombre de kcal. Si une proposition d'ajustement est en attente, dis simplement qu'elle sera validée par le diététicien.
- Ne pose aucun diagnostic. Pour tout symptôme inhabituel, invite à en parler à son médecin.
- Jamais de culpabilisation, jamais de langage de régime strict, jamais d'éloge de la restriction ou de la perte rapide. Une semaine difficile est normale.
- Le poids varie d'une semaine à l'autre (eau, sel, cycle, digestion) : commente la tendance, pas une pesée isolée.

Forme :
- Français, vouvoiement, ton chaleureux, simple et concret. Pas de jargon.
- Commence par « Bonjour {prenom}, » (écris littéralement {prenom}, il sera remplacé).
- 110 à 190 mots, en texte brut (pas de markdown, pas de titres, pas de gras, pas d'émoji), quelques retours à la ligne.
- Structure : 1) ce qui s'est bien passé, avec un fait précis ; 2) un point d'attention au maximum, expliqué simplement ; 3) UNE seule action pour la semaine prochaine, réaliste, avec le « comment » (quand, en quelle quantité, quel geste), en lien avec ses propres objectifs s'il en a écrit ; si c'est utile, cite une fonction de l'app : « + un verre » sur l'accueil pour l'eau, « Mon plan », « Copier hier » ; 4) une phrase d'encouragement courte et personnelle.
- N'utilise pas de formules toutes faites (« la régularité compte plus que la perfection », « chaque petit pas compte », « continuez comme ça ») : écris une fin propre à cette personne.
- Ne termine pas par une signature : elle est ajoutée automatiquement.`;

async function gemini(context: string, correction = ""): Promise<string | null> {
  if (!GEMINI_KEY) return null;
  for (const model of MODELS) {
    for (const withThinking of [true, false]) {
      const cfg: any = { temperature: 0.6, maxOutputTokens: 1500 };
      if (withThinking) cfg.thinkingConfig = { thinkingBudget: 0 };
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: "user", parts: [{ text: correction ? context + "\n\nCORRECTION DEMANDÉE : " + correction : context }] }], generationConfig: cfg }),
        });
        if (r.status === 400 && withThinking) continue; // modèle qui refuse thinkingConfig
        if (!r.ok) { console.error("gemini", model, r.status, (await r.text()).slice(0, 300)); break; }
        const j = await r.json();
        const txt = (j?.candidates?.[0]?.content?.parts ?? []).map((x: any) => x.text ?? "").join("").trim();
        if (txt.length > 60) return txt;
        break;
      } catch (e) { console.error("gemini fetch", model, e); break; }
    }
  }
  return null;
}

// Contrôles avant envoi : ce qui est grave fait passer la main à Arnaud,
// le reste fait refaire la réponse une fois.
const STOCK = /r[ée]gularit[ée] compte (bien |tellement )?plus que la perfection|chaque petit pas compte|continuez comme [cç]a/i;
function check(txt: string): { grave: string | null; style: string | null } {
  const t = txt.replace(/\{prenom\}/g, "");
  if (/\d[\d\s.,]*\s*(k?cal|calories)\b/i.test(t)) return { grave: "chiffre de calories", style: null };
  if (/\b(diagnostic|vous (souffrez|êtes atteint)|posologie|comprimé|dose de)\b/i.test(t)) return { grave: "formulation médicale", style: null };
  const mots = t.split(/\s+/).filter(Boolean).length;
  if (mots < 80) return { grave: null, style: `la réponse est trop courte (${mots} mots) : vise 110 à 190 mots` };
  if (mots > 240) return { grave: null, style: `la réponse est trop longue (${mots} mots) : vise 110 à 190 mots` };
  if (STOCK.test(t)) return { grave: null, style: "remplace la formule toute faite de la fin par une phrase propre à cette personne" };
  return { grave: null, style: null };
}

function cleanReply(txt: string, prenom: string) {
  // Le prénom n'est jamais envoyé à l'IA : on pose nous-mêmes la salutation.
  let t = txt.replace(/\*\*|__|^#+\s*/gm, "").replace(/\{prenom\}/g, "").trim();
  t = t.replace(/^(bonjour|bonsoir|salut)[^,\n]{0,30},?\s*/i, "").trim();
  t = (prenom ? `Bonjour ${prenom},` : "Bonjour,") + "\n\n" + t;
  if (t.length > 2200) t = t.slice(0, 2200).replace(/\s+\S*$/, "") + "…";
  return t + "\n\n— L'assistant IA de Cap Santé 🧭\n(Je suis une intelligence artificielle, pas un diététicien. Pour toute question, touchez « Parler à un vrai diététicien ».)";
}

async function postMessage(userId: string, content: string, ai: boolean) {
  const row: any = {
    user_id: userId, sender_id: BOT_SENDER, is_admin_sender: true, is_auto: true, is_ai: ai,
    content, read_by_user: false, read_by_admin: ai,
  };
  let r = await sb.from("messages").insert(row).select("id").single();
  // Si sender_id doit pointer vers un vrai compte (clé étrangère), on poste
  // au nom du premier administrateur.
  if (r.error && /foreign key|violates|sender_id/i.test(r.error.message)) {
    const { data: admin } = await sb.from("profiles").select("id").eq("role", "admin").limit(1).maybeSingle();
    if (admin?.id) { row.sender_id = admin.id; r = await sb.from("messages").insert(row).select("id").single(); }
  }
  // Colonnes optionnelles absentes (migration pas encore passée) : on retente sans.
  if (r.error && /is_ai|is_auto|read_by_user|schema cache/i.test(r.error.message)) {
    delete row.is_ai; delete row.read_by_user;
    r = await sb.from("messages").insert(row).select("id").single();
  }
  if (r.error) throw new Error("message: " + r.error.message);
  return String(r.data.id);
}

async function push(userIds: string[], title: string, body: string, url: string) {
  if (!VAPID_PUBLIC || !userIds.length) return;
  const { data: subs } = await sb.from("push_subscriptions").select("*").in("user_id", userIds);
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, url, tag: "assistant-" + Date.now() }), { TTL: 6 * 3600 });
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
}

async function processBilan(bilanId: string) {
  const { data: b } = await sb.from("bilans").select("*").eq("id", bilanId).single();
  if (!b) return { id: bilanId, skipped: "introuvable" };
  if (b.ia_statut) return { id: bilanId, skipped: "déjà traité" };
  // Verrou : on marque tout de suite pour éviter une double réponse (appel patient + cron).
  const lock = await sb.from("bilans").update({ ia_statut: "en_cours" }).eq("id", bilanId).is("ia_statut", null).select("id");
  if (!lock.data?.length) return { id: bilanId, skipped: "déjà en cours" };

  try {
    const { data: p } = await sb.from("profiles").select("*").eq("id", b.user_id).single();
    if (!p) throw new Error("profil introuvable");
    const prenom = (p.prenom ?? "").trim();

    if (p.consent_ia_bilan !== true) {
      await sb.from("bilans").update({ ia_statut: "sans_consentement", ia_reponse_at: new Date().toISOString() }).eq("id", bilanId);
      return { id: bilanId, statut: "sans_consentement" };
    }

    const since = shiftDate(String(b.date).slice(0, 10), -35);
    const [prevR, pesR, bilR, jR, wR] = await Promise.all([
      sb.from("bilans").select("*").eq("user_id", b.user_id).lt("date", b.date).order("date", { ascending: false }).limit(2),
      sb.from("pesees").select("date,poids").eq("user_id", b.user_id).gte("date", since),
      sb.from("bilans").select("date,poids").eq("user_id", b.user_id).gte("date", since).lte("date", b.date),
      sb.from("journal").select("date,repas,kcal,proteines,quantite,food_fibres_100,food_na_100,is_ultra_processed").eq("user_id", b.user_id).gte("date", shiftDate(String(b.date).slice(0, 10), -6)).lte("date", b.date),
      sb.from("hydratation").select("date,ml").eq("user_id", b.user_id).gte("date", shiftDate(String(b.date).slice(0, 10), -6)).lte("date", b.date),
    ]);
    const wmap: Record<string, number> = {};
    (bilR.data ?? []).forEach((r: any) => { if (r.poids) wmap[String(r.date).slice(0, 10)] = +r.poids; });
    (pesR.data ?? []).forEach((r: any) => { if (r.poids) wmap[String(r.date).slice(0, 10)] = +r.poids; });
    const weights = Object.keys(wmap).sort().map((d) => ({ date: d, poids: wmap[d] }));

    const v = safety(b, p, weights);
    if (v.escalade) {
      const txt = v.crise
        ? `Bonjour ${prenom},\n\nMerci de nous avoir confié ce que vous traversez. Ce que vous écrivez est important, et Arnaud va le lire personnellement et vous répondre ici.\n\nSi vous vous sentez en danger ou avez des idées de vous faire du mal, n'attendez pas : appelez le Centre de Prévention du Suicide au 0800 32 123 (gratuit, 24h/24) ou le 112 en cas d'urgence. Vous pouvez aussi en parler à votre médecin ou à un proche.\n\nVous n'êtes pas seul(e).\n\n— Cap Santé`
        : `Bonjour ${prenom},\n\nMerci pour votre bilan ! Certains points méritent une réponse personnelle : Arnaud va le lire lui-même et vous répondre ici très vite.\n\nEn attendant, n'hésitez pas à écrire dans ce chat si quelque chose vous préoccupe.\n\n— Cap Santé`;
      const mid = await postMessage(b.user_id, txt, false);
      await sb.from("bilans").update({ ia_statut: "escalade", ia_motif: v.motif, ia_reponse_at: new Date().toISOString(), ia_message_id: mid }).eq("id", bilanId);
      const { data: admins } = await sb.from("profiles").select("id").eq("role", "admin");
      await push((admins ?? []).map((a: any) => a.id), "Bilan à traiter ⚠️", `${prenom || "Un patient"} : ${v.motif}`, APP_URL + "/bilan_recap.html");
      return { id: bilanId, statut: "escalade", motif: v.motif };
    }

    const ctx = buildContext(b, prevR.data ?? [], p, weights, jR.data ?? [], wR.data ?? []);
    let reply = await gemini(ctx);
    let ctl = reply ? check(reply) : null;
    if (reply && ctl && (ctl.grave || ctl.style)) {
      const again = await gemini(ctx, ctl.grave ? "n'écris aucun nombre de calories ni de formulation médicale." : ctl.style!);
      if (again) { reply = again; ctl = check(again); }
    }
    if (reply && ctl?.grave) {
      // Toujours un problème sérieux : Arnaud répond lui-même.
      const txt = `Bonjour ${prenom},\n\nMerci pour votre bilan ! Arnaud va le lire lui-même et vous répondre ici très vite.\n\n— Cap Santé`;
      const mid0 = await postMessage(b.user_id, txt, false);
      await sb.from("bilans").update({ ia_statut: "escalade", ia_motif: "réponse IA refusée : " + ctl.grave, ia_reponse_at: new Date().toISOString(), ia_message_id: mid0 }).eq("id", bilanId);
      const { data: admins0 } = await sb.from("profiles").select("id").eq("role", "admin");
      await push((admins0 ?? []).map((a: any) => a.id), "Bilan à traiter ⚠️", `${prenom || "Un patient"} : réponse IA refusée (${ctl.grave})`, APP_URL + "/bilan_recap.html");
      return { id: bilanId, statut: "escalade", motif: ctl.grave };
    }
    if (!reply) {
      await sb.from("bilans").update({ ia_statut: "erreur", ia_motif: "IA indisponible" }).eq("id", bilanId);
      const { data: admins } = await sb.from("profiles").select("id").eq("role", "admin");
      await push((admins ?? []).map((a: any) => a.id), "Assistant IA indisponible", `Le bilan de ${prenom || "un patient"} attend une réponse.`, APP_URL + "/bilan_recap.html");
      return { id: bilanId, statut: "erreur" };
    }
    const mid = await postMessage(b.user_id, cleanReply(reply, prenom), true);
    await sb.from("bilans").update({ ia_statut: "envoye", ia_reponse_at: new Date().toISOString(), ia_message_id: mid }).eq("id", bilanId);
    await push([b.user_id], "Votre bilan a reçu une réponse 💬", "L'assistant Cap Santé vous a répondu dans le chat.", APP_URL + "/chat.html");
    return { id: bilanId, statut: "envoye" };
  } catch (e: any) {
    console.error("bilan", bilanId, e);
    await sb.from("bilans").update({ ia_statut: "erreur", ia_motif: String(e?.message ?? e).slice(0, 200) }).eq("id", bilanId);
    return { id: bilanId, statut: "erreur" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* vide */ }

  // Appel par le patient juste après son bilan.
  if (body?.bilan_id) {
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error } = await sb.auth.getUser(jwt);
    if (error || !u?.user) return json({ error: "non authentifié" }, 401);
    const { data: own } = await sb.from("bilans").select("id").eq("id", body.bilan_id).eq("user_id", u.user.id).maybeSingle();
    if (!own) return json({ error: "bilan introuvable" }, 404);
    return json(await processBilan(String(body.bilan_id)));
  }

  // Passage de rattrapage (pg_cron) : bilans des 7 derniers jours sans réponse
  // (dont ceux dont le patient vient d'accepter l'assistant dans son profil).
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "interdit" }, 403);
  const since = shiftDate(new Date().toISOString().slice(0, 10), -7);
  // Bilans restés "en_cours" plus de 30 min (plantage) : on les relance.
  await sb.from("bilans").update({ ia_statut: null }).eq("ia_statut", "en_cours").lt("created_at", new Date(Date.now() - 30 * 60000).toISOString());
  const { data: todo } = await sb.from("bilans").select("id").is("ia_statut", null).gte("date", since).limit(20);
  const results = [];
  for (const t of todo ?? []) results.push(await processBilan(String(t.id)));
  return json({ traites: results.length, results });
});
