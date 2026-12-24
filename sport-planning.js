// Cap Santé — planning sportif (réglé une seule fois dans met.html).
// Utilisé par met.html (réglage) et dashboard.html (objectif du jour,
// ligne « Séance prévue » sur l'accueil).
//
// profiles.activite_met_detail (texte JSON) :
//   { activities: [{ nom, met, heures_semaine, jours: [0..6], minutes }],
//     steps, mode: 'stable' | 'jour', sauts: { 'AAAA-MM-JJ': true } }
//   jours : 0 = lundi … 6 = dimanche. Une activité sans « jours » (ancien
//   réglage) compte en moyenne, comme avant, via heures_semaine.
//   mode 'stable' (par défaut) : même objectif chaque jour (moyenne de la
//   semaine = activite_met_kcal). mode 'jour' : l'objectif suit le planning.
(function(){
  var JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  var JOURS_COURTS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  function detail(p){
    if(!p || !p.activite_met_detail) return null;
    try { var d = typeof p.activite_met_detail === 'string' ? JSON.parse(p.activite_met_detail) : p.activite_met_detail; return d && typeof d === 'object' ? d : null; }
    catch(e){ return null; }
  }
  function dayIdx(dateStr){ var d = new Date(dateStr + 'T12:00:00'); return (d.getDay() + 6) % 7; }
  function minutesOf(a){
    if(a.minutes > 0) return a.minutes;
    var n = (a.jours && a.jours.length) || 0;
    return n ? Math.round((a.heures_semaine || 0) * 60 / n) : 0;
  }
  // Séances prévues par semaine (activités avec des jours choisis).
  function seancesSemaine(p){
    var d = detail(p); if(!d || !d.activities) return 0;
    return d.activities.reduce(function(s, a){ return s + ((a.jours && a.jours.length) || 0); }, 0);
  }
  // Séances prévues un jour donné : [{ nom, minutes }].
  function seancesDuJour(p, dateStr){
    var d = detail(p); if(!d || !d.activities) return [];
    var i = dayIdx(dateStr);
    return d.activities.filter(function(a){ return a.jours && a.jours.indexOf(i) >= 0; })
      .map(function(a){ return { nom: a.nom, minutes: minutesOf(a) }; });
  }
  // Calories de l'effort seul : le « × 1,2 » de la vie quotidienne couvre déjà
  // le repos pendant la séance, donc on compte MET − 1 (méthode habituelle).
  function net(met){ return Math.max(0, (met || 0) - 1); }
  // Moyenne par jour recalculée depuis le planning (même formule partout) ;
  // à défaut de planning, la valeur enregistrée.
  function metKcalMoyen(p){
    var d = detail(p), stocke = (p && p.activite_met_kcal > 0) ? p.activite_met_kcal : 0;
    if(!d || !d.activities || !stocke) return stocke;
    var poids = p.poids || 70, sem = 0;
    d.activities.forEach(function(a){ sem += net(a.met) * poids * (a.heures_semaine || 0); });
    return Math.round(sem / 7 + net(3.5) * poids * ((d.steps || 0) / 6000));
  }
  function estSaute(p, dateStr){ var d = detail(p); return !!(d && d.sauts && d.sauts[dateStr]); }
  function mode(p){ var d = detail(p); return d && d.mode === 'jour' ? 'jour' : 'stable'; }
  // Calories d'activité à ajouter à la dépense de ce jour-là.
  //  - mode stable : la moyenne de la semaine (activite_met_kcal), quoi qu'il arrive ;
  //  - mode jour : les séances prévues ce jour-là (sauf « pas aujourd'hui »),
  //    + la marche quotidienne, + la moyenne des activités sans jours choisis.
  function metKcalDuJour(p, dateStr){
    var moy = metKcalMoyen(p);
    var d = detail(p);
    if(!d || d.mode !== 'jour' || !d.activities) return moy;
    var poids = p.poids || 70, i = dayIdx(dateStr), saute = !!(d.sauts && d.sauts[dateStr]);
    var kcal = net(3.5) * poids * ((d.steps || 0) / 6000);
    d.activities.forEach(function(a){
      if(a.jours && a.jours.length){
        if(!saute && a.jours.indexOf(i) >= 0) kcal += net(a.met) * poids * minutesOf(a) / 60;
      } else {
        kcal += net(a.met) * poids * (a.heures_semaine || 0) / 7;
      }
    });
    return Math.round(kcal);
  }
  function fmtDuree(m){
    m = Math.round(m || 0);
    if(m < 60) return m + ' min';
    var h = Math.floor(m / 60), r = m % 60;
    return h + ' h' + (r ? ' ' + String(r).padStart(2, '0') : '');
  }
  window.CS_SPORT = { JOURS: JOURS, JOURS_COURTS: JOURS_COURTS, detail: detail, dayIdx: dayIdx, minutesOf: minutesOf,
    seancesSemaine: seancesSemaine, metKcalMoyen: metKcalMoyen, net: net, seancesDuJour: seancesDuJour, estSaute: estSaute, mode: mode, metKcalDuJour: metKcalDuJour, fmtDuree: fmtDuree };
})();
