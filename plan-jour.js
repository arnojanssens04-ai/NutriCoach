// Cap Santé — « Mon plan alimentaire », affichage (maquettes 30 à 32).
// Ce fichier ne calcule rien : il met en forme ce que renderMealPlan()
// a déjà calculé (repas notés, repas à venir ajustés, totaux, alertes).
// - deux étiquettes d'état au lieu du badge « Mixte » et de la longue phrase,
// - une carte « Ma journée » : mangé (vert) et prévu (orange clair),
// - repas notés repliés sur une ligne, prochain repas mis en avant,
// - vitamines et minéraux sur un écran à part, avec des mots simples,
// - un seul conseil du jour, seulement quand il y a quelque chose à faire.
(function(){
  var css = ''
    + '.pj-chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}'
    + '.pj-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:.8rem;font-weight:600}'
    + '.pj-chip.ok{background:#eef3e8;color:#3f6a31}.pj-chip.next{background:#fbeee4;color:#a3501e}.pj-chip.type{background:#f8f0dc;color:#85621a}'
    + '.pj-dot{width:8px;height:8px;border-radius:999px;background:#e8935a;display:inline-block}'
    + '.pj-help{margin-left:auto;flex:0 0 auto;width:40px;height:40px;border-radius:999px;border:1px solid var(--border2,rgba(26,25,22,.12));background:var(--card,#fff);color:#2d4f1c;font:700 1rem Inter,system-ui,sans-serif;cursor:pointer}'
    + '.pj-jour{display:flex;gap:16px;align-items:center}'
    + '.pj-ring{flex:0 0 auto;width:112px;height:112px;border-radius:999px;display:flex;align-items:center;justify-content:center}'
    + '.pj-ring-in{width:88px;height:88px;border-radius:999px;background:var(--card,#fff);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}'
    + '.pj-ring-n{font-family:Lora,Georgia,serif;font-weight:700;font-size:1.35rem;color:#2d4f1c;line-height:1.1}'
    + '.pj-ring-l{font-size:.68rem;line-height:1.25;color:var(--text2,#5c5852)}'
    + '.pj-macros{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}'
    + '.pj-m-top{display:flex;justify-content:space-between;gap:6px;font-size:.76rem}.pj-m-top b{font-weight:600}.pj-m-top span{color:var(--text2,#5c5852)}'
    + '.pj-bar{height:8px;border-radius:999px;background:#f0ece4;overflow:hidden;display:flex;margin-top:4px}'
    + '.pj-bar i{display:block;height:100%}.pj-bar .m{background:#4a7a3a}.pj-bar .p{background:#f2c3a1}'
    + '.pj-leg{display:flex;gap:12px;font-size:.7rem;color:var(--text2,#5c5852)}.pj-leg span{display:inline-flex;align-items:center;gap:5px}.pj-leg i{width:10px;height:6px;border-radius:3px;display:inline-block}'
    + '.pj-fait{border-radius:16px;background:var(--card,#fff);border:1px solid var(--border,rgba(26,25,22,.06));margin-bottom:10px}'
    + '.pj-fait-btn{width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;border:none;background:transparent;text-align:left;cursor:pointer;font-family:inherit;color:var(--text,#1a1916)}'
    + '.pj-check{width:28px;height:28px;flex:0 0 auto;border-radius:999px;background:#4a7a3a;display:flex;align-items:center;justify-content:center}'
    + '.pj-fait-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.pj-fait-nom{font-size:.88rem;font-weight:600}'
    + '.pj-fait-res{font-size:.75rem;color:var(--text2,#5c5852);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.pj-fait-kcal{font-size:.8rem;font-weight:600;color:var(--text2,#5c5852);flex:0 0 auto}'
    + '.pj-fait-det{display:none;padding:0 14px 12px 54px}.pj-fait.open .pj-fait-det{display:block}'
    + '.pj-l{display:flex;align-items:center;gap:8px;font-size:.82rem;padding:3px 0}.pj-l span{flex:1}.pj-l em{font-style:normal;color:var(--text2,#5c5852)}'
    + '.pj-fdot{width:8px;height:8px;border-radius:999px;flex:0 0 auto}'
    + '.pj-sugg{display:table;margin-top:2px;font-size:.62rem;font-weight:700;color:#3f6a31;background:#eef3e8;padding:1px 7px;border-radius:999px;text-transform:uppercase;letter-spacing:.3px}'
    + '.pj-av{padding:16px;border-radius:20px;background:var(--card,#fff);border:1px solid var(--border,rgba(26,25,22,.08));margin-bottom:12px;display:flex;flex-direction:column;gap:12px}'
    + '.pj-av.next{border:2px solid #e8935a}'
    + '.pj-av-top{display:flex;align-items:center;gap:10px}'
    + '.pj-pas{width:28px;height:28px;flex:0 0 auto;box-sizing:border-box;border-radius:999px;background:var(--bg,#f5f3ee);border:3px solid #c9c3b7}.pj-av.next .pj-pas{background:#e8935a;border:none}'
    + '.pj-av-t{flex:1;min-width:0;display:flex;flex-direction:column}.pj-av-k{font-size:.74rem;font-weight:600;color:var(--text2,#5c5852)}'
    + '.pj-av-n{font-family:Lora,Georgia,serif;font-weight:600;font-size:1.08rem;color:var(--text,#1a1916)}.pj-av-n small{font-family:Inter,system-ui,sans-serif;font-size:.78rem;font-weight:400;color:var(--gold,#7a5c1e)}'
    + '.pj-av-kcal{font-size:.8rem;font-weight:600;color:#2d4f1c;flex:0 0 auto}'
    + '.pj-tools{display:flex;gap:6px;align-items:center}'
    + '.pj-items{display:flex;flex-direction:column;gap:8px}'
    + '.pj-it{display:flex;align-items:center;gap:10px;min-height:36px;padding:6px 10px;border-radius:12px}'
    + '.pj-it-n{flex:1;min-width:0;display:flex;flex-direction:column}.pj-it-n b{font-size:.86rem;font-weight:600;color:var(--text,#1a1916)}.pj-it-n small{font-size:.7rem;font-weight:600}'
    + '.pj-it-q{font-size:.8rem;font-weight:600;text-align:right;flex:0 0 auto}'
    + '.pj-acts{display:flex;gap:8px}'
    + '.pj-btn{flex:1;min-height:44px;border-radius:999px;font:600 .82rem Inter,system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px}'
    + '.pj-btn.sec{border:1px solid rgba(26,25,22,.14);background:var(--card,#fff);color:var(--text,#1a1916)}.pj-btn.pri{border:none;background:#2d4f1c;color:#fff}'
    + '.pj-opt{font-size:.85rem;color:var(--text2,#5c5852);line-height:1.5}'
    + '.pj-teaser{display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;border-radius:20px;background:var(--card,#fff);border:1px solid var(--border,rgba(26,25,22,.08));cursor:pointer;text-align:left;font-family:inherit;color:var(--text,#1a1916);margin-bottom:12px}'
    + '.pj-bars{display:flex;gap:4px;flex:0 0 auto}.pj-bars i{width:10px;height:26px;border-radius:5px;display:block}'
    + '.pj-teaser-t{flex:1;display:flex;flex-direction:column;gap:2px}.pj-teaser-t b{font-size:.88rem}.pj-teaser-t span{font-size:.75rem;color:var(--text2,#5c5852)}'
    + '.pj-conseil{padding:16px;border-radius:20px;background:rgba(45,79,28,.08);display:flex;flex-direction:column;gap:8px;margin-bottom:12px}'
    + '.pj-kick{font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2d4f1c}'
    + '.pj-conseil-t{font-size:.95rem;font-weight:600;color:var(--text,#1a1916)}.pj-conseil-x{font-size:.88rem;line-height:1.5;color:var(--text,#1a1916)}'
    + '.pj-ov{position:fixed;inset:0;z-index:100000;background:var(--bg,#f5f3ee);overflow-y:auto;-webkit-overflow-scrolling:touch}'
    + '.pj-ov-in{max-width:560px;margin:0 auto;padding:calc(20px + env(safe-area-inset-top)) 16px 40px;display:flex;flex-direction:column;gap:14px}'
    + '.pj-ov-h{display:flex;align-items:center;gap:12px}.pj-back{width:44px;height:44px;border-radius:999px;background:var(--card,#fff);border:1px solid rgba(26,25,22,.1);display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}'
    + '.pj-ov-h h2{margin:0;font-family:Lora,Georgia,serif;font-weight:700;font-size:1.4rem}.pj-ov-h p{margin:0;font-size:.8rem;color:var(--text2,#5c5852)}'
    + '.pj-seg{display:flex;gap:4px;padding:4px;border-radius:999px;background:#ece7dd}.pj-seg button{flex:1;min-height:40px;border-radius:999px;border:none;background:transparent;font:600 .8rem Inter,system-ui,sans-serif;color:var(--text2,#5c5852);cursor:pointer}'
    + '.pj-seg button.on{background:#fff;color:#1a1916;box-shadow:0 2px 6px rgba(26,25,22,.08)}'
    + '.pj-sum{display:flex;gap:8px}.pj-sum div{flex:1;padding:10px 8px;border-radius:14px;background:var(--card,#fff);border:1px solid rgba(26,25,22,.06);display:flex;flex-direction:column;align-items:center;gap:2px}'
    + '.pj-sum b{font-family:Lora,Georgia,serif;font-size:1.35rem}.pj-sum span{font-size:.74rem;color:var(--text2,#5c5852)}'
    + '.pj-list{border-radius:20px;background:var(--card,#fff);border:1px solid rgba(26,25,22,.08)}'
    + '.pj-nu{border-top:1px solid rgba(26,25,22,.08)}.pj-nu:first-child{border-top:none}'
    + '.pj-nu-b{width:100%;padding:14px 16px;border:none;background:transparent;text-align:left;cursor:pointer;font-family:inherit;color:var(--text,#1a1916);display:flex;flex-direction:column;gap:8px}'
    + '.pj-nu-top{display:flex;align-items:center;gap:8px}.pj-nu-top div{flex:1;display:flex;flex-direction:column}.pj-nu-top b{font-size:.92rem}.pj-nu-top span{font-size:.74rem;color:var(--text2,#5c5852)}'
    + '.pj-st{padding:4px 10px;border-radius:999px;font-size:.74rem;font-weight:600;flex:0 0 auto}'
    + '.pj-nbar{position:relative;display:block;height:8px;border-radius:999px;background:#f0ece4}.pj-nbar i{position:absolute;left:0;top:0;bottom:0;border-radius:999px}'
    + '.pj-nbar u{position:absolute;left:66.6%;top:-3px;bottom:-3px;width:2px;border-radius:1px;background:#1a1916}'
    + '.pj-nu-v{font-size:.75rem;color:var(--text2,#5c5852)}'
    + '.pj-src{display:none;margin:0 16px 14px;padding:10px 12px;border-radius:12px;background:#f8f6f1;font-size:.8rem;line-height:1.45}.pj-nu.open .pj-src{display:block}'
    + '.pj-note{font-size:.74rem;line-height:1.45;color:var(--text2,#5c5852);margin:0}'
    + '.pj-sheet-bg{position:fixed;inset:0;z-index:100000;background:rgba(19,36,26,.5);display:flex;align-items:flex-end;justify-content:center}'
    + '.pj-sheet{width:100%;max-width:560px;box-sizing:border-box;padding:12px 20px calc(28px + env(safe-area-inset-bottom));border-radius:28px 28px 0 0;background:#fff;display:flex;flex-direction:column;gap:16px;max-height:92vh;overflow-y:auto}'
    + '.pj-grip{align-self:center;width:40px;height:5px;border-radius:999px;background:#d9d2c4}'
    + '.pj-sheet h2{margin:0;font-family:Lora,Georgia,serif;font-weight:700;font-size:1.35rem;color:#1a1916}'
    + '.pj-pt{display:flex;gap:14px}.pj-pt-i{width:40px;height:40px;flex:0 0 auto;border-radius:999px;display:flex;align-items:center;justify-content:center}'
    + '.pj-pt div{display:flex;flex-direction:column;gap:3px}.pj-pt b{font-size:.92rem;color:#1a1916}.pj-pt span{font-size:.86rem;line-height:1.45;color:#5c5852}'
    + '.pj-box{padding:12px 14px;border-radius:14px;background:#f8f6f1;font-size:.8rem;line-height:1.45;color:#5c5852}'
    + '.pj-ok{min-height:52px;border-radius:999px;border:none;background:#2d4f1c;font:600 .95rem Inter,system-ui,sans-serif;color:#fff;cursor:pointer}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var BACK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a1916" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  var SWAP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2d4f1c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>';
  var NEUTRE = { dot: '#c9c3b7', txt: '#5c5852', fond: '#f8f6f1' };

  function e(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fr(n){ return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function couleurs(nom){
    var C = window.CS_PLAN_COULEUR, f = C && C.famille ? C.famille(nom) : null;
    var cat = f && C._test && C._test.CAT ? C._test.CAT[f] : null;
    return cat || NEUTRE;
  }

  // ── Étiquettes d'état ──
  function etat(nbFaits, nbAvenir, nbOpt){
    var h = '';
    if(!nbFaits) h = '<span class="pj-chip type">Journée type</span><span class="pj-chip next"><span class="pj-dot"></span>Notez un repas : le plan s’adapte</span>';
    else {
      h = '<span class="pj-chip ok"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3f6a31" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + nbFaits + ' repas noté' + (nbFaits > 1 ? 's' : '') + '</span>';
      h += nbAvenir ? '<span class="pj-chip next"><span class="pj-dot"></span>' + nbAvenir + ' à venir, ajusté' + (nbAvenir > 1 ? 's' : '') + ' pour vous</span>' : '<span class="pj-chip ok">' + (nbOpt ? 'Objectif du jour atteint' : 'Journée complète') + '</span>';
    }
    return '<div class="pj-chips">' + h + '</div>';
  }

  // ── Carte « Ma journée » ──
  function journee(mange, total, tgt){
    var prevuK = Math.max(0, total.kcal - mange.kcal);
    var pm = Math.min(100, tgt.kcal > 0 ? mange.kcal / tgt.kcal * 100 : 0);
    var pp = Math.min(100 - pm, tgt.kcal > 0 ? prevuK / tgt.kcal * 100 : 0);
    var centre, lib;
    if(!mange.kcal){ centre = fr(total.kcal); lib = 'kcal dans<br>ce plan'; }
    else if(prevuK < 1){ centre = fr(mange.kcal); lib = 'kcal sur<br>' + fr(tgt.kcal); }
    else { centre = fr(prevuK); lib = 'kcal encore<br>prévues'; }
    var anneau = 'conic-gradient(#4a7a3a 0 ' + pm + '%, #f2c3a1 ' + pm + '% ' + (pm + pp) + '%, #f0ece4 ' + (pm + pp) + '% 100%)';
    var m = function(nom, k){
      var a = mange[k] || 0, b = Math.max(0, (total[k] || 0) - a), t = tgt[k] || 0;
      var wa = t > 0 ? Math.min(100, a / t * 100) : 0, wb = t > 0 ? Math.min(100 - wa, b / t * 100) : 0;
      var txt = !a ? Math.round(b) + ' / ' + t + ' g' : (b < 1 ? Math.round(a) + ' / ' + t + ' g' : Math.round(a) + ' + ' + Math.round(b) + ' / ' + t + ' g');
      return '<div><div class="pj-m-top"><b>' + nom + '</b><span>' + txt + '</span></div><div class="pj-bar"><i class="m" style="width:' + wa + '%"></i><i class="p" style="width:' + wb + '%"></i></div></div>';
    };
    var leg = '<div class="pj-leg">' + (mange.kcal ? '<span><i style="background:#4a7a3a"></i>Mangé</span>' : '') + (total.kcal - mange.kcal >= 1 ? '<span><i style="background:#f2c3a1"></i>' + (mange.kcal ? 'Prévu' : 'Prévu dans le plan') + '</span>' : '') + '</div>';
    return '<div class="pj-jour"><div class="pj-ring" role="img" aria-label="' + fr(mange.kcal) + ' kcal mangées, ' + fr(prevuK) + ' kcal prévues, sur ' + fr(tgt.kcal) + '" style="background:' + anneau + '"><div class="pj-ring-in"><span class="pj-ring-n">' + centre + '</span><span class="pj-ring-l">' + lib + '</span></div></div>'
      + '<div class="pj-macros">' + m('Protéines', 'prot') + m('Glucides', 'gluc') + m('Lipides', 'lip') + leg + '</div></div>';
  }

  // ── Repas déjà noté (replié) ──
  // lignes : [{ nom, qte, suggere, swap }]
  function carteFaite(o){
    var ouvert = o.lignes.some(function(l){ return l.suggere; });
    var res = o.lignes.filter(function(l){ return !l.suggere; }).map(function(l){ return l.nom; }).join(', ');
    var det = o.lignes.map(function(l){
      var c = couleurs(l.nom);
      return '<div class="pj-l"><i class="pj-fdot" style="background:' + c.dot + '"></i><span>' + e(l.nom) + (l.suggere ? '<span class="pj-sugg">Idée du coach</span>' : '') + '</span><em>' + e(l.qte) + '</em>' + (l.swap || '') + '</div>';
    }).join('');
    return '<div class="pj-fait' + (ouvert ? ' open' : '') + '"><button type="button" class="pj-fait-btn" aria-expanded="' + ouvert + '" onclick="CS_PLAN_JOUR.basculer(this)">'
      + '<span class="pj-check">' + CHECK + '</span><span class="pj-fait-txt"><span class="pj-fait-nom">' + e(o.titre) + (o.lien || '') + '</span><span class="pj-fait-res">' + e(res) + '</span></span>'
      + (o.kcal != null ? '<span class="pj-fait-kcal">' + fr(o.kcal) + ' kcal</span>' : '') + '</button>'
      + '<div class="pj-fait-det">' + det + (o.pied || '') + '</div></div>';
  }
  function basculer(btn){ var c = btn.parentNode; var o = c.classList.toggle('open'); btn.setAttribute('aria-expanded', o); }

  // ── Repas à venir ──
  // o : { mid, titre, sous, prochain, kcal, lignes:[{nom, qte, badge}], corps (html, plan couleurs), outils (html), mangeable, changer (js) }
  function carteAVenir(o){
    var gros = -1, ecart = 0;
    (o.lignes || []).forEach(function(l, i){ var m = l.badge ? Math.abs(parseInt(String(l.badge).replace('−', '-'), 10)) || 0 : 0; if(m > ecart){ ecart = m; gros = i; } });
    (o.lignes || []).forEach(function(l, i){ if(i !== gros) l.badge = ''; });
    var corps = o.corps || ('<div class="pj-items">' + o.lignes.map(function(l){
      var c = couleurs(l.nom);
      return '<div class="pj-it" style="background:' + c.fond + '"><i class="pj-fdot" style="width:10px;height:10px;background:' + c.dot + '"></i><span class="pj-it-n"><b>' + e(l.nom) + '</b>' + (l.badge ? '<small style="color:' + c.txt + '">' + e(l.badge) + '</small>' : '') + '</span><span class="pj-it-q" style="color:' + c.txt + '">' + e(l.qte) + '</span></div>';
    }).join('') + '</div>');
    var acts = '';
    if(!o.corps && (o.changer || o.mangeable)){
      acts = '<div class="pj-acts">' + (o.changer ? '<button type="button" class="pj-btn sec" onclick="' + o.changer + '">' + SWAP + 'Changer</button>' : '')
        + (o.mangeable ? '<button type="button" class="pj-btn pri" onclick="CS_PLAN_COULEUR.manger(\'' + o.mid + '\', this)">C’est mangé</button>' : '') + '</div>';
    }
    return '<div class="pj-av' + (o.prochain ? ' next' : '') + '"><div class="pj-av-top"><span class="pj-pas"></span><div class="pj-av-t"><span class="pj-av-k">' + (o.prochain ? 'Prochain repas' : 'Plus tard') + (o.tag ? ' · ' + e(o.tag) : '') + '</span>'
      + '<span class="pj-av-n">' + e(o.titre) + (o.sous ? ' <small>' + e(o.sous) + '</small>' : '') + '</span></div>'
      + (o.kcal != null ? '<span class="pj-av-kcal">' + fr(o.kcal) + ' kcal</span>' : '') + (o.outils ? '<span class="pj-tools">' + o.outils + '</span>' : '') + '</div>'
      + corps + acts + '</div>';
  }
  function carteOptionnelle(titre){
    return '<div class="pj-av"><div class="pj-av-top"><span class="pj-pas"></span><div class="pj-av-t"><span class="pj-av-k">Facultatif</span><span class="pj-av-n">' + e(titre) + '</span></div></div><div class="pj-opt">Votre objectif du jour est déjà atteint : ce repas est facultatif.</div></div>';
  }
  // Petite phrase sous un aliment dont le plan a changé la quantité.
  function badgeAjuste(base, nouv){
    if(!(base > 0) || !(nouv > 0)) return '';
    var d = Math.round((nouv - base) / 5) * 5;
    if(Math.abs(d) < Math.max(15, base * 0.2)) return '';
    return d > 0 ? '+' + d + ' g pour compléter la journée' : '−' + Math.abs(d) + ' g pour rester dans votre objectif';
  }

  // ── Vitamines et minéraux ──
  var MICRO = [
    ['fibres', 'Fibres', 'digestion et satiété', 'g', 0, 'légumes, fruits, pain complet, légumineuses'],
    ['pot', 'Potassium', 'cœur et tension', 'mg', 0, 'bananes, pommes de terre, légumes verts, fruits secs'],
    ['cal', 'Calcium', 'os et dents', 'mg', 0, 'yaourt, fromage, lait, eau riche en calcium, amandes'],
    ['fer', 'Fer', 'énergie, transport de l’oxygène', 'mg', 1, 'viande rouge, lentilles, épinards, céréales enrichies'],
    ['mg', 'Magnésium', 'muscles et fatigue', 'mg', 0, 'chocolat noir, noix, céréales complètes, légumineuses'],
    ['zn', 'Zinc', 'défenses et peau', 'mg', 1, 'viande, fruits de mer, graines de courge, lentilles']
  ];
  var ETATS = {
    ok: { nom: 'Atteint', fond: '#eef3e8', txt: '#3f6a31', barre: '#4a7a3a' },
    presque: { nom: 'Presque', fond: '#f8f0dc', txt: '#85621a', barre: '#e0b04f' },
    bas: { nom: 'À compléter', fond: '#fbeee4', txt: '#a3501e', barre: '#e8935a' }
  };
  var DATA = null, AVEC = true;
  function classe(v, t){ var p = t > 0 ? v / t * 100 : 100; return p >= 100 ? 'ok' : (p >= 85 ? 'presque' : 'bas'); }
  function micro(mange, total, tgt, avecPrevu){
    DATA = { mange: mange, total: total, tgt: tgt, avecPrevu: !!avecPrevu }; AVEC = !!avecPrevu;
    var src = avecPrevu ? total : mange, cl = MICRO.map(function(n){ return classe(src[n[0]] || 0, tgt[n[0]] || 0); });
    var nOk = cl.filter(function(c){ return c === 'ok'; }).length, bas = MICRO.filter(function(n, i){ return cl[i] === 'bas'; }).map(function(n){ return n[1].toLowerCase(); });
    var phrase = nOk + ' sur 6 atteints' + (bas.length ? ' · ' + (bas.length === 1 ? 'le ' + bas[0] + ' est à compléter' : bas.join(', ') + ' à compléter') : '');
    var barres = cl.map(function(c){ return '<i style="background:' + ETATS[c].barre + '"></i>'; }).join('');
    return '<button type="button" class="pj-teaser" onclick="CS_PLAN_JOUR.ouvrirMicro()"><span class="pj-bars" aria-hidden="true">' + barres + '</span><span class="pj-teaser-t"><b>Vitamines et minéraux</b><span>' + e(phrase) + '</span></span>'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5c5852" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>';
  }
  function fmtN(v, d){ return (d ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') : fr(v)); }
  function rendreMicro(){
    var ov = document.getElementById('pj-micro'); if(!ov || !DATA) return;
    var src = AVEC ? DATA.total : DATA.mange, cpt = { ok: 0, presque: 0, bas: 0 };
    var lignes = MICRO.map(function(n){
      var v = src[n[0]] || 0, t = DATA.tgt[n[0]] || 0, p = t > 0 ? v / t * 100 : 0, k = classe(v, t), E = ETATS[k]; cpt[k]++;
      return '<div class="pj-nu' + (k === 'bas' ? ' open' : '') + '"><button type="button" class="pj-nu-b" onclick="this.parentNode.classList.toggle(\'open\')">'
        + '<span class="pj-nu-top"><div><b>' + n[1] + '</b><span>' + n[2] + '</span></div><span class="pj-st" style="background:' + E.fond + ';color:' + E.txt + '">' + E.nom + '</span></span>'
        + '<span class="pj-nbar"><i style="width:' + Math.min(100, p / 1.5) + '%;background:' + E.barre + '"></i><u></u></span>'
        + '<span class="pj-nu-v">' + fmtN(v, n[4]) + ' ' + n[3] + ' sur ' + fmtN(t, n[4]) + ' ' + n[3] + ' · ' + Math.round(p) + ' %</span></button>'
        + '<div class="pj-src"><b>Où en trouver :</b> ' + n[5] + '</div></div>';
    }).join('');
    var seg = DATA.avecPrevu ? '<div class="pj-seg" role="tablist"><button type="button" role="tab" class="' + (AVEC ? 'on' : '') + '" onclick="CS_PLAN_JOUR.avec(true)">Avec ce qui est prévu</button><button type="button" role="tab" class="' + (AVEC ? '' : 'on') + '" onclick="CS_PLAN_JOUR.avec(false)">Déjà mangé</button></div>' : '';
    ov.querySelector('.pj-ov-c').innerHTML = seg
      + '<div class="pj-sum"><div><b style="color:#3f6a31">' + cpt.ok + '</b><span>atteints</span></div><div><b style="color:#85621a">' + cpt.presque + '</b><span>presque</span></div><div><b style="color:#a3501e">' + cpt.bas + '</b><span>à compléter</span></div></div>'
      + '<div class="pj-list">' + lignes + '</div><p class="pj-note">Le trait noir marque votre repère du jour, calculé selon votre âge, votre sexe et votre objectif.</p>';
  }
  function ouvrirMicro(){
    fermer();
    var ov = document.createElement('div'); ov.id = 'pj-micro'; ov.className = 'pj-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Vitamines et minéraux');
    ov.innerHTML = '<div class="pj-ov-in"><div class="pj-ov-h"><button type="button" class="pj-back" aria-label="Retour au plan" onclick="CS_PLAN_JOUR.fermer()">' + BACK + '</button><div><h2>Vitamines et minéraux</h2><p>Aujourd’hui</p></div></div><div class="pj-ov-c" style="display:flex;flex-direction:column;gap:14px"></div></div>';
    document.body.appendChild(ov); rendreMicro();
    ov.querySelector('.pj-back').focus();
  }
  function avec(v){ AVEC = v; rendreMicro(); }

  // ── « Comment votre plan s'adapte » ──
  function point(fond, coul, svg, titre, txt){
    return '<div class="pj-pt"><span class="pj-pt-i" style="background:' + fond + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="' + coul + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg></span><div><b>' + titre + '</b><span>' + txt + '</span></div></div>';
  }
  function ouvrirExplication(){
    fermer();
    var bg = document.createElement('div'); bg.id = 'pj-expl'; bg.className = 'pj-sheet-bg';
    bg.onclick = function(ev){ if(ev.target === bg) fermer(); };
    bg.innerHTML = '<div class="pj-sheet" role="dialog" aria-labelledby="pj-expl-t"><span class="pj-grip" aria-hidden="true"></span><h2 id="pj-expl-t">Comment votre plan s’adapte</h2>'
      + point('#eef3e8', '#3f6a31', '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'Ce que vous avez noté ne bouge plus', 'Les repas de votre journal sont des faits : le plan les garde tels quels.')
      + point('#fbeee4', '#a3501e', '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', 'Les repas suivants s’ajustent', 'Les quantités changent pour vous rapprocher de vos objectifs du jour. Chaque changement est écrit sous l’aliment.')
      + point('#f8f0dc', '#85621a', '<path d="M8 3v4M16 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>', 'Rien de noté aujourd’hui ?', 'Vous voyez une journée type, préparée selon vos goûts. Elle se remplace au fur et à mesure de vos repas.')
      + '<div class="pj-box">Diabète, hypertension ou cholestérol déclarés dans votre profil : les suggestions en tiennent compte automatiquement.</div>'
      + '<button type="button" class="pj-ok" onclick="CS_PLAN_JOUR.fermer()">J’ai compris</button></div>';
    document.body.appendChild(bg);
    bg.querySelector('.pj-ok').focus();
  }
  function fermer(){ ['pj-micro', 'pj-expl'].forEach(function(id){ var x = document.getElementById(id); if(x) x.remove(); }); }
  document.addEventListener('keydown', function(ev){ if(ev.key === 'Escape') fermer(); });

  // ── Le conseil du jour : un seul, et seulement s'il y a quelque chose à faire ──
  function conseil(alerts){
    var a = (alerts || []).filter(function(x){ return x.t === 'bad'; })[0]
      || (alerts || []).filter(function(x){ return x.t === 'warn'; })[0]
      || (alerts || []).filter(function(x){ return x.t === 'good' && /^Id[ée]e du coach/.test(x.ttl || ''); })[0];
    if(!a) return '';
    return '<div class="pj-conseil"><span class="pj-kick">Le conseil du jour</span><span class="pj-conseil-t">' + a.ttl + '</span><span class="pj-conseil-x">' + a.txt + '</span></div>';
  }

  window.CS_PLAN_JOUR = { etat: etat, journee: journee, carteFaite: carteFaite, basculer: basculer, carteAVenir: carteAVenir, carteOptionnelle: carteOptionnelle,
    badgeAjuste: badgeAjuste, micro: micro, ouvrirMicro: ouvrirMicro, avec: avec, ouvrirExplication: ouvrirExplication, fermer: fermer, conseil: conseil };
})();
