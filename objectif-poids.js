// objectif-poids.js — Cap Santé
// Source UNIQUE pour : le déficit calorique de perte de poids (selon le
// rythme choisi), la tendance lissée du poids et la projection vers
// l'objectif. Chargé par dashboard.html, bilan.html, bilan_recap.html et
// regles-pathologies.js (si présent) pour que toutes les pages calculent
// la même cible.
(function(global){
  'use strict';

  // Rythme de perte, en % du poids corporel par semaine.
  var CS_RYTHMES = {
    doux:     { pct: 0.25, label: 'Doux',     desc: 'Perte lente, très facile à tenir' },
    standard: { pct: 0.50, label: 'Standard', desc: 'Le rythme recommandé pour la plupart des personnes' },
    soutenu:  { pct: 0.75, label: 'Soutenu',  desc: 'Plus rapide, demande plus de rigueur' }
  };
  var KCAL_PAR_KG = 7700;

  function rythmeKey(p){
    var k = p && p.rythme_perte;
    return CS_RYTHMES[k] ? k : 'standard';
  }

  // Déficit journalier (kcal) pour l'objectif "perte".
  //  - proportionnel au poids et au rythme choisi
  //  - jamais plus de 25 % de la dépense, ni plus de 750 kcal
  //  - ralenti à l'approche du poids visé (dernière ligne droite)
  //  - jamais moins de 150 kcal (sinon la perte devient invisible)
  function csDeficitPerte(p, tdee){
    p = p || {};
    var w = p.poids || 70;
    var pct = CS_RYTHMES[rythmeKey(p)].pct;
    // Très sportif (5 séances ou plus prévues par semaine) : jamais au-delà du
    // rythme Standard, un déficit trop fort fatigue et fait baisser les performances.
    if(window.CS_SPORT && CS_SPORT.seancesSemaine(p) >= 5) pct = Math.min(pct, CS_RYTHMES.standard.pct);
    var deficit = w * (pct / 100) * KCAL_PAR_KG / 7;
    deficit = Math.min(deficit, (tdee || 2000) * 0.25, 750);
    if(p.poids_vise && w > p.poids_vise){
      var reste = w - p.poids_vise;
      if(reste < 2) deficit = Math.min(deficit, 250);
      else if(reste < 4) deficit = Math.min(deficit, 400);
    }
    return Math.round(Math.max(150, deficit));
  }

  // Quand l'ajustement des bilans repart de zéro (changement d'objectif ou
  // d'activité, longue inactivité), une proposition encore en attente
  // ramènerait l'ancien niveau si un admin la validait : on la referme.
  async function csAnnulerPropositionsKcal(sb, uid, raison){
    try {
      await sb.from('bilans').update({ kcal_ajustement_status: 'none', kcal_ajustement_raison: raison || 'Ajustement remis à zéro' })
        .eq('user_id', uid).eq('kcal_ajustement_status', 'pending');
    } catch(e){}
  }
  window.csAnnulerPropositionsKcal = csAnnulerPropositionsKcal;

  // Perte hebdomadaire attendue (kg) correspondant au déficit.
  function csPerteHebdoAttendue(p, tdee){
    return csDeficitPerte(p, tdee) * 7 / KCAL_PAR_KG;
  }

  // ── Tendance lissée ───────────────────────────────────────────────────
  // points : [{date:'YYYY-MM-DD', poids:Number}, ...] (ordre quelconque,
  // doublons de date tolérés : le dernier gagne).
  // Moyenne mobile exponentielle à ~10 %/jour, corrigée pour les jours sans
  // pesée : le poids d'eau d'un jour pèse peu, la tendance de fond ressort.
  function csTendance(points){
    var byDate = {};
    (points || []).forEach(function(pt){
      var v = parseFloat(String(pt.poids).replace(',', '.'));
      if(pt.date && v > 20 && v < 400) byDate[String(pt.date).slice(0,10)] = v;
    });
    var dates = Object.keys(byDate).sort();
    var out = [], trend = null, prevT = null;
    dates.forEach(function(d){
      var t = Date.parse(d + 'T12:00:00Z');
      var v = byDate[d];
      if(trend === null){ trend = v; }
      else {
        var days = Math.max(1, Math.round((t - prevT) / 86400000));
        var a = 1 - Math.pow(0.9, days);
        trend = trend + a * (v - trend);
      }
      prevT = t;
      out.push({ date: d, poids: v, tendance: Math.round(trend * 10) / 10 });
    });
    return out;
  }

  // Valeur de tendance à une date donnée (dernier point ≤ date).
  function csTendanceA(serie, dateStr){
    var best = null;
    for(var i = 0; i < serie.length; i++){
      if(serie[i].date <= dateStr) best = serie[i];
    }
    return best;
  }

  // Variation de tendance sur `jours` jours (kg, négatif = perte).
  // null si l'historique ne couvre pas assez la période.
  function csVariation(serie, jours){
    if(!serie || serie.length < 2) return null;
    var last = serie[serie.length - 1];
    var ref = new Date(last.date + 'T12:00:00Z');
    ref.setUTCDate(ref.getUTCDate() - jours);
    var refStr = ref.toISOString().slice(0, 10);
    var old = csTendanceA(serie, refStr);
    if(!old) return null;
    var span = (Date.parse(last.date) - Date.parse(old.date)) / 86400000;
    if(span < jours * 0.75) return null;
    return Math.round((last.tendance - old.tendance) * 10) / 10;
  }

  // Projection de la date d'objectif, à partir du rythme réel observé si
  // l'historique le permet, sinon du rythme attendu.
  function csProjection(p, serie, tdee){
    p = p || {};
    if(p.objectif !== 'perte' || !p.poids_vise) return null;
    var actuel = serie && serie.length ? serie[serie.length - 1].tendance : p.poids;
    if(!actuel) return null;
    var reste = actuel - p.poids_vise;
    if(reste <= 0.2) return { atteint: true, reste: 0 };
    var parSemaine = null, source = 'prevu';
    var v28 = csVariation(serie, 28);
    if(v28 !== null && v28 < -0.2){ parSemaine = -v28 / 4; source = 'observe'; }
    if(!parSemaine) parSemaine = csPerteHebdoAttendue(p, tdee);
    var semaines = reste / parSemaine;
    if(semaines > 156) return { atteint: false, reste: reste, date: null, source: source };
    var d = new Date();
    d.setDate(d.getDate() + Math.round(semaines * 7));
    return { atteint: false, reste: Math.round(reste * 10) / 10, date: d, parSemaine: parSemaine, source: source };
  }

  global.CS_RYTHMES = CS_RYTHMES;
  global.csDeficitPerte = csDeficitPerte;
  global.csPerteHebdoAttendue = csPerteHebdoAttendue;
  global.csTendance = csTendance;
  global.csTendanceA = csTendanceA;
  global.csVariation = csVariation;
  global.csProjection = csProjection;
})(typeof window !== 'undefined' ? window : globalThis);
