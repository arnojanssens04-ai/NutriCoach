// ════════════════════════════════════════════════════════════════════
// Cap Santé · Habillage des défis (CS_UI) : montagne, illustrations,
// anneaux, étapes, cartes, invitation (lien + QR). Uniquement de
// l'affichage : les calculs restent dans defis-commun.js et les pages.
// Repris de la maquette « Accueil de l'app Cap Santé » (écrans 15 à 21).
// ════════════════════════════════════════════════════════════════════
(function(){
  var CREAM = '#f3efe6', ORANGE = '#e8935a', NIGHT = '#13241a', GREEN = '#2d4f1c', GREEN2 = '#4a7a3a', VIOLET2 = '#9b82c9', VIOLET = '#6b4fa0', MUTED = '#5c5852';
  function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

  // ── Illustrations plates 48×48, une par famille de défi ──
  var ILL = {
    veg: '<rect x="21" y="26" width="6" height="15" rx="3" fill="#8fb36b"/><circle cx="17" cy="21" r="8" fill="#4a7a3a"/><circle cx="31" cy="21" r="8" fill="#4a7a3a"/><circle cx="24" cy="14" r="9" fill="#3f6a31"/><circle cx="21" cy="12" r="2" fill="#8fb36b"/>',
    sun: '<path d="M8 33h32" stroke="#2d4f1c" stroke-width="3" stroke-linecap="round"/><path d="M13 33a11 11 0 0 1 22 0z" fill="#e8935a"/><path d="M24 10v5M11 17l3 3M37 17l-3 3" stroke="#e0b04f" stroke-width="3" stroke-linecap="round"/><path d="M14 39h20" stroke="#4a7a3a" stroke-width="3" stroke-linecap="round"/>',
    plate: '<circle cx="24" cy="24" r="17" fill="#fff" stroke="#d9d2c4" stroke-width="2"/><path d="M24 24 L24 10 A14 14 0 0 1 37.3 28.3 Z" fill="#4a7a3a"/><path d="M24 24 L37.3 28.3 A14 14 0 0 1 14.5 34.3 Z" fill="#e0b04f"/><path d="M24 24 L14.5 34.3 A14 14 0 0 1 24 10 Z" fill="#e8935a"/>',
    grain: '<path d="M24 42V12" stroke="#a7802f" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="19" cy="16" rx="3.5" ry="6" transform="rotate(-25 19 16)" fill="#e0b04f"/><ellipse cx="29" cy="16" rx="3.5" ry="6" transform="rotate(25 29 16)" fill="#e0b04f"/><ellipse cx="19" cy="26" rx="3.5" ry="6" transform="rotate(-25 19 26)" fill="#e0b04f"/><ellipse cx="29" cy="26" rx="3.5" ry="6" transform="rotate(25 29 26)" fill="#e0b04f"/><ellipse cx="24" cy="9" rx="3" ry="5" fill="#e0b04f"/>',
    fruit: '<circle cx="24" cy="28" r="13" fill="#e8935a"/><path d="M24 15c0-4 2-7 5-8" stroke="#6b4a2b" stroke-width="2.5" stroke-linecap="round" fill="none"/><path d="M26 13c4-5 10-4 11-2-3 4-8 5-11 2z" fill="#4a7a3a"/><circle cx="19" cy="24" r="3" fill="#f3c19c"/>',
    legume: '<ellipse cx="17" cy="27" rx="7" ry="10" transform="rotate(-30 17 27)" fill="#c98a4b"/><ellipse cx="31" cy="27" rx="7" ry="10" transform="rotate(30 31 27)" fill="#a96c35"/><ellipse cx="24" cy="17" rx="6" ry="9" fill="#d9a06a"/>',
    nuts: '<path d="M16 12c7 0 11 8 11 15s-5 13-11 13S6 34 6 27s3-15 10-15z" fill="#b07a4a"/><path d="M33 14c6 0 9 7 9 13s-4 11-9 11-9-5-9-11 3-13 9-13z" fill="#8a5a33"/>',
    rainbow: '<path d="M8 36a16 16 0 0 1 32 0" stroke="#4a7a3a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M14 36a10 10 0 0 1 20 0" stroke="#e8935a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M20 36a4 4 0 0 1 8 0" stroke="#e0b04f" stroke-width="5" fill="none" stroke-linecap="round"/>',
    leaf: '<path d="M10 38C10 20 22 9 40 9c0 18-11 29-28 29z" fill="#4a7a3a"/><path d="M12 36L30 18" stroke="#c7dbb5" stroke-width="2.5" stroke-linecap="round"/>',
    fish: '<path d="M8 24c6-9 18-11 27-4l6-5v18l-6-5c-9 7-21 5-27-4z" fill="#2f7bb5"/><circle cx="16" cy="22" r="2" fill="#fff"/>'
  };
  var TINT = { veg:'#e3ead9', sun:'#f8e3d3', plate:'#efe9df', grain:'#f5ead0', fruit:'#f8e3d3', legume:'#f1e3d3', nuts:'#efe2d4', rainbow:'#efe9df', leaf:'#e3ead9', fish:'#dbe7f1' };

  // Famille d'illustration d'un défi, d'après son id, sa mesure ou son contrôle.
  function illKey(t){
    var s = ((t && (t.id || '')) + ' ' + (t && (t.metric || t.check || t.classify || '')) + ' ' + (t && t.mechanic || '')).toLowerCase();
    if (/breakfast|petit_dej/.test(s)) return 'sun';
    if (/legum/.test(s)) return 'legume';
    if (/nuts|noix/.test(s)) return 'nuts';
    if (/fruit/.test(s)) return 'fruit';
    if (/color|rainbow|diversit|variety_count|palette/.test(s)) return 'rainbow';
    if (/fibre|grain|complet|wholegrain/.test(s)) return 'grain';
    if (/prot/.test(s)) return 'fish';
    if (/ultra|homemade|herb|flavor|saveur|cooking/.test(s)) return 'leaf';
    if (/veg/.test(s) && !/struct|plate|complete|bowl/.test(s)) return 'veg';
    if (/struct|plate|meal|repas|bowl/.test(s)) return 'plate';
    return 'leaf';
  }
  function ill(key, size){ size = size || 48; return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 48 48" aria-hidden="true">'+(ILL[key] || ILL.leaf)+'</svg>'; }
  function tile(key, size){ size = size || 64; return '<span class="cs-tile" style="width:'+size+'px;height:'+size+'px;background:'+(TINT[key]||'#efe9df')+'">'+ill(key, Math.round(size*0.75))+'</span>'; }
  function tint(key){ return TINT[key] || '#efe9df'; }

  var CHEV = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var BACK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  function check(size, color){ return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; }
  var ICON = {
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v7h14v-7"/></svg>',
    clap: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11l4-7 1 1-1 5h6l-1 9H8z"/><path d="M4 11h3v9H4z"/></svg>',
    hut: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="'+GREEN2+'" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 12l9-7 9 7"/><path d="M6 10v9h12v-9"/></svg>',
    hourglass: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="'+VIOLET+'" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/></svg>',
    flag: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="'+MUTED+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4M6 4l12 4-12 4"/></svg>',
    info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="'+MUTED+'" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/></svg>'
  };

  // ── Navigation commune ──
  function pageHeader(title, sub, backHref, backLabel){
    return '<div class="cs-page-hd"><a href="'+esc(backHref)+'" class="cs-back" aria-label="'+esc(backLabel || 'Retour')+'">'+BACK+'</a>'
      + '<div><h1 class="cs-h1">'+esc(title)+'</h1><div class="cs-sub">'+esc(sub)+'</div></div></div>';
  }
  function seg(current){
    var L = [['seul','defis-solo.html','Seul'],['deux','defis.html','À deux'],['duel','combat.html','Duel']];
    return '<nav class="cs-seg" aria-label="Type de défi">' + L.map(function(l){
      return '<a href="'+l[1]+'"'+(l[0]===current?' aria-current="page"':'')+'>'+l[2]+'</a>';
    }).join('') + '</nav>';
  }
  function carnetLink(n){
    return '<a href="carnet.html" class="cs-carnet"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" style="flex-shrink:0"><rect width="44" height="44" rx="12" fill="#1f3a24"/><path d="M6 36L17 20l6 7 5-6 10 15z" fill="#2d4f1c"/><path d="M28 21V9" stroke="'+CREAM+'" stroke-width="2"/><path d="M29 9l8 3-8 3z" fill="'+ORANGE+'"/></svg>'
      + '<span style="flex:1"><b>Mon carnet des sommets</b><small>'+(n == null ? 'Vos défis terminés et vos badges' : (n+' sommet'+(n>1?'s':'')+' atteint'+(n>1?'s':'')))+'</small></span>'+CHEV+'</a>';
  }
  function pills(list, sel, fn){
    return '<div class="cs-pills" role="group" aria-label="Difficulté">' + list.map(function(p){
      return '<button type="button" class="tier-tab'+(p[0]===sel?' on':'')+'" aria-pressed="'+(p[0]===sel)+'" onclick="'+fn+'(\''+p[0]+'\')">'+esc(p[1])+'</button>';
    }).join('') + '</div>';
  }
  var TIER_PIPS = { easy:1, medium:2, hard:3 };
  // Carte d'un défi à choisir. o : { id, tpl, label, sub, tier, duree, statut, raison, astuces, cible, pick }
  function tplCard(o){
    var key = illKey(o.tpl || o), n = TIER_PIPS[o.tier] || 1, off = o.statut === 'exclu';
    var pipsHtml = '<span class="cs-pips" role="img" aria-label="Difficulté '+n+' sur 3"><i class="on"></i><i class="'+(n>=2?'on':'')+'"></i><i class="'+(n>=3?'on':'')+'"></i></span>';
    return '<button type="button" class="tpl-opt'+(off?' is-off':'')+'" id="tpl-'+esc(o.id)+'"'+(off?' aria-disabled="true"':' aria-pressed="false" onclick="'+o.pick+'(\''+esc(o.id)+'\')"')+'>'
      + tile(key, off ? 48 : 64)
      + '<span class="cs-tpl-txt"><span class="cs-tpl-name">'+esc(o.label)+'</span>'
      + '<span class="cs-tpl-sub">'+esc(o.sub)+(o.cible ? ' · '+esc(o.cible) : '')+'</span>'
      + (off ? '<span class="cs-why">Pas proposé pour vous : '+esc(o.raison)+'</span>'
             : '<span class="cs-tpl-meta">'+pipsHtml+(o.duree?'<span>'+esc(o.duree)+'</span>':'')+(o.statut==='adapte'||o.cible?'<span class="cs-pour">Adapté à vous</span>':'')+'</span>')
      + (!off && o.astuces && o.astuces.length ? '<span class="cs-tip">'+esc(o.astuces.join(' '))+'</span>' : '')
      + '</span></button>';
  }
  // Liste : défis possibles d'abord, défis exclus repliés en bas avec la raison.
  function tplList(cards){
    var on = cards.filter(function(c){ return c.statut !== 'exclu'; }), off = cards.filter(function(c){ return c.statut === 'exclu'; });
    return on.map(tplCard).join('')
      + (off.length ? '<details class="cs-excl"><summary>'+ICON.info+'<span>Pas proposé pour vous · '+off.length+'</span><span class="chev">'+CHEV+'</span></summary><div class="cs-excl-body">'+off.map(tplCard).join('')+'</div></details>' : '');
  }
  function markSelected(id){
    document.querySelectorAll('.tpl-opt').forEach(function(el){ var on = el.id === 'tpl-'+id; el.classList.toggle('on', on); if (!el.classList.contains('is-off')) el.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  // Barre d'action fixe en bas de l'écran.
  function ctaBar(show, small, name, btnLabel, onclick){
    var bar = document.getElementById('cs-cta-bar');
    if (!bar){ bar = document.createElement('div'); bar.id = 'cs-cta-bar'; bar.className = 'cs-cta-bar'; document.body.appendChild(bar); }
    if (!show){ bar.hidden = true; bar.innerHTML = ''; return; }
    bar.hidden = false;
    bar.innerHTML = '<div class="cs-cta-in"><span class="cs-cta-txt"><small>'+esc(small)+'</small><b>'+esc(name)+'</b></span>'
      + '<button type="button" class="cs-btn" id="create-btn" onclick="'+onclick+'">'+esc(btnLabel)+CHEV+'</button></div>';
  }

  // ── La montagne ──
  // Sentier du défi (repère 390×320, décalé de 30 vers le bas) : bas → sommet.
  var TRAIL = [[96,320],[118,292],[160,258],[196,222],[226,178],[250,112]];
  function along(pts, f){
    var L = [0], tot = 0, i;
    for (i = 1; i < pts.length; i++){ tot += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]); L.push(tot); }
    var d = Math.max(0, Math.min(1, f)) * tot;
    for (i = 1; i < pts.length; i++) if (L[i] >= d){ var u = (d - L[i-1]) / ((L[i]-L[i-1]) || 1); return [pts[i-1][0] + (pts[i][0]-pts[i-1][0])*u, pts[i-1][1] + (pts[i][1]-pts[i-1][1])*u]; }
    return pts[pts.length-1];
  }
  function pathD(pts){ return 'M' + pts.map(function(p){ return p[0]+' '+p[1]; }).join(' L'); }
  function sky(h){
    return '<circle cx="60" cy="70" r="1.4" fill="'+CREAM+'" opacity=".6"/><circle cx="330" cy="60" r="1.2" fill="'+CREAM+'" opacity=".5"/><circle cx="120" cy="40" r="1" fill="'+CREAM+'" opacity=".5"/><circle cx="290" cy="120" r="1" fill="'+CREAM+'" opacity=".5"/>';
  }
  // Paysage prolongé à gauche et à droite : sur grand écran la scène garde sa
  // taille (pas d'agrandissement qui couperait le sommet) et reste continue.
  var WINGS = '<path d="M-600 260 L-300 230 L-120 290 L0 320 L0 340 L-600 340 Z" fill="#1f3a24"/><path d="M390 250 L520 215 L700 270 L990 240 L990 340 L390 340 Z" fill="#1f3a24"/>'
    + '<path d="M-600 300 L-200 286 L0 320 L0 340 L-600 340 Z" fill="'+GREEN+'"/><path d="M390 292 L620 278 L990 300 L990 340 L390 340 Z" fill="'+GREEN+'"/>';
  function mountainShapes(px, py){
    // Montagne principale avec son sommet en (px, py), repère 390×320.
    return WINGS + '<circle cx="'+px+'" cy="'+py+'" r="70" fill="'+ORANGE+'" opacity=".08"/>'
      + '<path d="M0 320 L60 240 L110 265 L'+px+' '+py+' L'+(px+70)+' 210 L350 190 L390 250 L390 340 L0 340 Z" fill="#1f3a24"/>'
      + '<path d="M'+px+' '+py+' L'+(px+32)+' '+(py+52)+' L'+(px+16)+' '+(py+48)+' L'+px+' '+(py+70)+' L'+(px-16)+' '+(py+44)+' L'+(px-32)+' '+(py+58)+' Z" fill="'+CREAM+'" opacity=".92"/>'
      + '<path d="M0 320 L110 282 L200 306 L300 274 L390 292 L390 340 L0 340 Z" fill="'+GREEN+'"/>';
  }
  function station(x, y, st, label){
    var m;
    if (st === 'summit') return '<line x1="'+x+'" y1="'+(y-2)+'" x2="'+x+'" y2="'+(y-34)+'" stroke="'+CREAM+'" stroke-width="2.4"/><path class="cs-flotte" d="M'+(x+2)+' '+(y-33)+' L'+(x+26)+' '+(y-25)+' L'+(x+2)+' '+(y-17)+' Z" fill="'+ORANGE+'"/><circle cx="'+x+'" cy="'+y+'" r="6" fill="'+NIGHT+'" stroke="'+CREAM+'" stroke-width="2"/>'
      + (label ? '<text x="'+(x+30)+'" y="'+(y-21)+'" font-size="11" font-weight="600" fill="'+CREAM+'" opacity=".8" font-family="Inter, sans-serif">'+esc(label)+'</text>' : '');
    if (st === 'ok') m = '<circle cx="'+x+'" cy="'+y+'" r="11" fill="'+GREEN2+'" stroke="'+CREAM+'" stroke-width="2"/><path d="M'+(x-5)+' '+(y+0.5)+'l3.5 3.5 6.5-7" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    else if (st === 'joker') m = '<circle cx="'+x+'" cy="'+y+'" r="11" fill="'+NIGHT+'" stroke="'+GREEN2+'" stroke-width="2"/><path d="M'+(x-6)+' '+(y+1)+'l6-5 6 5M'+(x-4)+' '+y+'v5h8v-5" stroke="'+CREAM+'" stroke-width="1.6" fill="none" stroke-linejoin="round"/>';
    else if (st === 'pending') m = '<circle cx="'+x+'" cy="'+y+'" r="9" fill="'+NIGHT+'" stroke="'+VIOLET2+'" stroke-width="2" stroke-dasharray="3 3"/>';
    else if (st === 'today') m = '<circle cx="'+x+'" cy="'+y+'" r="16" fill="'+ORANGE+'" opacity=".16"/>';
    else if (st === 'missed') m = '<circle cx="'+x+'" cy="'+y+'" r="7" fill="'+NIGHT+'" stroke="#8fa392" stroke-width="2"/><path d="M'+(x-3)+' '+y+'h6" stroke="#8fa392" stroke-width="2"/>';
    else m = '<circle cx="'+x+'" cy="'+y+'" r="7" fill="'+NIGHT+'" stroke="#8fa392" stroke-width="2"/>';
    return m + (label ? '<text x="'+(x-18)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" font-weight="600" fill="'+CREAM+'" opacity=".8" font-family="Inter, sans-serif">'+esc(label)+'</text>' : '');
  }
  function climber(x, y, partner){ return '<circle cx="'+x+'" cy="'+y+'" r="13" fill="'+(partner?VIOLET2:ORANGE)+'" opacity=".25"/><circle cx="'+x+'" cy="'+y+'" r="7.5" fill="'+(partner?VIOLET2:ORANGE)+'" stroke="'+CREAM+'" stroke-width="3"/>'; }

  // o : { title, sub, back, backLabel, steps:[{label, state}], who:'solo'|'duo'|'wait', at, partnerAhead, pill, help }
  function hero(o){
    var dy = 30, steps = o.steps || [], n = steps.length || 1;
    var g = sky() + mountainShapes(250, 112);
    g += '<path d="'+pathD(TRAIL)+'" fill="none" stroke="'+ORANGE+'" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>';
    var pos = [];
    for (var i = 0; i < n; i++){ var p = along(TRAIL, n === 1 ? 1 : 0.22 + 0.78 * i / (n - 1)); pos.push(p); }
    steps.forEach(function(s, i){ g += station(Math.round(pos[i][0]), Math.round(pos[i][1]), i === n - 1 && s.state !== 'ok' ? 'summit' : s.state, s.label); });
    if (steps.length && steps[n-1].state === 'ok') g += station(250, 112, 'summit', '');
    // Grimpeurs : sur l'étape du jour (ou la dernière franchie).
    var at = o.at == null ? 0 : Math.max(0, Math.min(n - 1, o.at));
    var c = o.who === 'wait' ? along(TRAIL, 0.34) : (pos[at] || along(TRAIL, 0.22));
    if (o.who === 'wait'){
      g += climber(c[0] - 4, c[1] + 6, false) + '<circle class="cs-attente" cx="'+(c[0]+16)+'" cy="'+(c[1]-14)+'" r="12" fill="'+NIGHT+'" stroke="#b9a6dc" stroke-width="2" stroke-dasharray="4 3"/><text x="'+(c[0]+16)+'" y="'+(c[1]-10)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#d9cdee" font-family="Inter, sans-serif">?</text>';
    } else if (o.who === 'duo'){
      var q = o.partnerAhead ? along(TRAIL, Math.min(1, (0.22 + 0.78 * at / Math.max(1, n - 1)) + 0.07)) : [c[0] + 14, c[1] - 6];
      g += '<path d="M'+(c[0]-6)+' '+(c[1]+4)+' C'+(c[0]+2)+' '+(c[1]-2)+' '+(q[0]-6)+' '+(q[1]+4)+' '+q[0]+' '+q[1]+'" stroke="'+CREAM+'" stroke-width="1.8" fill="none" opacity=".85"/>'
        + climber(c[0] - 6, c[1] + 4, false) + climber(q[0], q[1], true);
    } else {
      g += climber(c[0], c[1], false);
    }
    return '<section class="cs-hero" aria-label="'+esc(o.title)+'">'
      + '<svg viewBox="0 0 390 330" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g transform="translate(0 '+dy+')">'+g+'</g></svg>'
      + heroTop(o)
      + (o.pill ? '<div class="cs-pill">'+esc(o.pill)+'</div>' : '')
      + '</section>';
  }
  function heroTop(o){
    var helpId = 'cs-help-' + Math.random().toString(36).slice(2, 7);
    return '<div class="cs-hero-top"><a href="'+esc(o.back || 'dashboard.html')+'" class="cs-back dark" aria-label="'+esc(o.backLabel || 'Retour')+'">'+BACK+'</a>'
      + '<div style="min-width:0"><h1 class="cs-h1">'+esc(o.title)+'</h1>'+(o.sub ? '<div class="cs-sub">'+esc(o.sub)+'</div>' : '')+'</div>'
      + (o.help ? '<button type="button" class="cs-help-btn" aria-expanded="false" aria-controls="'+helpId+'" aria-label="Comment ça marche ?" onclick="CS_UI.toggleHelp(this)">?</button>' : '')
      + '</div>'
      + (o.help ? '<div class="cs-help" id="'+helpId+'" role="note" hidden>'+esc(o.help)+'</div>' : '');
  }
  function toggleHelp(btn){
    var box = document.getElementById(btn.getAttribute('aria-controls')); if (!box) return;
    var open = box.hidden; box.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  // Duel : deux sentiers vers le même sommet. me, him = fraction parcourue (0..1).
  var P_ME = [[70,320],[132,252],[178,186],[214,112]], P_HIM = [[330,320],[280,252],[246,184],[216,112]];
  function heroDuel(o){
    var g = sky() + mountainShapes(215, 110)
      + '<path d="'+pathD(P_ME)+'" fill="none" stroke="'+ORANGE+'" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>'
      + '<path d="'+pathD(P_HIM)+'" fill="none" stroke="#b9a6dc" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>'
      + '<line x1="215" y1="110" x2="215" y2="76" stroke="'+CREAM+'" stroke-width="2.4"/><path class="cs-flotte" d="M217 77 L241 85 L217 93 Z" fill="'+ORANGE+'"/>'
      + '<text x="24" y="250" font-size="11" font-weight="600" fill="#f0c3a3" font-family="Inter, sans-serif">Vous</text>'
      + '<text x="366" y="250" text-anchor="end" font-size="11" font-weight="600" fill="#d9cdee" font-family="Inter, sans-serif">'+esc(o.partner)+'</text>';
    var a = along(P_ME, 0.06 + 0.9 * (o.me || 0)), b = along(P_HIM, 0.06 + 0.9 * (o.him || 0));
    g += climber(a[0], a[1], false) + climber(b[0], b[1], true);
    return '<section class="cs-hero" aria-label="'+esc(o.title)+'"><svg viewBox="0 0 390 330" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g transform="translate(0 30)">'+g+'</g></svg>'
      + heroTop(o) + (o.pill ? '<div class="cs-pill">'+esc(o.pill)+'</div>' : '') + '</section>';
  }
  // Fin : sommet atteint (drapeau, éclats) ou refuge (pas cette fois).
  function heroEnd(o){
    var g = '<circle cx="195" cy="200" r="120" fill="'+ORANGE+'" opacity=".07"/><circle cx="195" cy="200" r="70" fill="'+ORANGE+'" opacity=".1"/>'
      + '<path d="M-600 330 L-300 300 L0 400 L0 420 L-600 420 Z" fill="#1f3a24"/><path d="M390 340 L600 300 L990 330 L990 420 L390 420 Z" fill="#1f3a24"/>'
      + '<path d="M0 400 L70 300 L120 330 L195 190 L270 320 L320 290 L390 340 L390 420 L0 420 Z" fill="#1f3a24"/>'
      + '<path d="M195 190 L230 250 L212 246 L195 268 L178 242 L160 256 Z" fill="'+CREAM+'" opacity=".92"/>';
    if (o.ok){
      g += '<line x1="195" y1="192" x2="195" y2="142" stroke="'+CREAM+'" stroke-width="3"/><path class="cs-flotte" d="M198 143 L232 155 L198 167 Z" fill="'+ORANGE+'"/>'
        + '<g class="cs-eclats"><circle cx="140" cy="150" r="3" fill="'+ORANGE+'"/><circle cx="252" cy="128" r="2.5" fill="'+CREAM+'"/><circle cx="268" cy="182" r="3" fill="#e0b04f"/><circle cx="124" cy="198" r="2" fill="'+CREAM+'"/><circle cx="160" cy="118" r="2" fill="#e0b04f"/><circle cx="236" cy="104" r="2" fill="'+ORANGE+'"/><path d="M290 140l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="'+CREAM+'" opacity=".9"/><path d="M104 160l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="'+CREAM+'" opacity=".8"/></g>'
        + (o.duo ? '<circle cx="181" cy="200" r="7" fill="'+ORANGE+'" stroke="'+CREAM+'" stroke-width="2.5"/><circle cx="209" cy="200" r="7" fill="'+VIOLET2+'" stroke="'+CREAM+'" stroke-width="2.5"/>' : '<circle cx="195" cy="200" r="7" fill="'+ORANGE+'" stroke="'+CREAM+'" stroke-width="2.5"/>');
    } else {
      g += '<path d="M120 330 C140 300 150 280 160 258" stroke="'+ORANGE+'" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" fill="none"/><path d="M160 258 C170 240 182 214 195 196" stroke="#8fa392" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" fill="none"/>'
        + '<path d="M138 262 l18 -14 18 14 v16 h-36z" fill="#e0b04f"/><path d="M134 263 l22 -18 22 18" stroke="'+CREAM+'" stroke-width="2.5" fill="none" stroke-linejoin="round"/><rect x="151" y="266" width="10" height="12" fill="'+NIGHT+'"/>'
        + '<circle cx="128" cy="282" r="7" fill="'+ORANGE+'" stroke="'+CREAM+'" stroke-width="2.5"/>' + (o.duo ? '<circle cx="186" cy="282" r="7" fill="'+VIOLET2+'" stroke="'+CREAM+'" stroke-width="2.5"/>' : '');
    }
    return '<section class="cs-hero tall" aria-label="'+esc(o.title)+'"><svg viewBox="0 0 390 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g transform="translate(0 50)">'+g+'</g></svg>'
      + '<div class="cs-hero-top"><a href="'+esc(o.back || 'dashboard.html')+'" class="cs-back dark" aria-label="Retour">'+BACK+'</a></div>'
      + '<div class="cs-hero-center"><h1 class="cs-h1">'+esc(o.title)+'</h1><div class="cs-sub" style="color:var(--cs-cream2)">'+esc(o.sub)+'</div></div></section>';
  }

  // ── Blocs du corps ──
  var RC = 2 * Math.PI * 34;
  function ring(o){
    var pct = Math.max(0, Math.min(1, o.pct || 0)), col = o.done ? GREEN2 : ORANGE;
    return '<div class="cs-ring" role="img" aria-label="'+esc(o.aria)+'"><div class="cs-ring-c"><svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="34" fill="none" stroke="#ece7dd" stroke-width="9"/>'
      + (pct > 0 ? '<circle cx="44" cy="44" r="34" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(RC*pct).toFixed(1)+' '+RC.toFixed(1)+'" transform="rotate(-90 44 44)"/>' : '')
      + '</svg><span aria-hidden="true">'+(o.done ? check(26, GREEN2) : esc(o.center || ''))+'</span></div>'
      + '<span class="cs-who" aria-hidden="true"><i class="'+(o.partner?'p':'')+'"></i>'+esc(o.name)+'</span><span class="cs-note" aria-hidden="true">'+esc(o.detail || '')+'</span></div>';
  }
  var STEP_TXT = { ok:'réussie', today:'en cours', future:'à venir', pending:'en attente', missed:'pas cette fois', joker:'refuge', summit:'sommet' };
  function stepsCard(title, steps, legend){
    var html = '<div class="cs-card"><h2 class="cs-h2">'+esc(title)+'</h2><div class="cs-steps">';
    steps.forEach(function(s){
      var st = s.state, inner = st === 'ok' ? check(18, '#fff') : st === 'joker' ? ICON.hut : st === 'pending' ? ICON.hourglass : st === 'summit' ? ICON.flag : st === 'missed' ? '<span aria-hidden="true" style="color:#8a857c">–</span>' : '';
      html += '<div class="cs-step '+st+'" role="img" aria-label="'+esc(s.aria || (s.label+' : '+STEP_TXT[st]))+'"><span class="cs-step-dot">'+inner+'</span><b aria-hidden="true">'+esc(s.label)+'</b><small aria-hidden="true">'+esc(s.txt || STEP_TXT[st])+'</small></div>';
    });
    html += '</div>' + (legend ? '<div class="cs-legend">'+legend+'</div>' : '') + '</div>';
    return html;
  }
  function legendJoker(n){ return '<span>'+ICON.hut+'Refuge : '+n+' jour'+(n>1?'s':'')+' de joker</span>'; }
  function legendPending(name){ return '<span>'+ICON.hourglass+'Sablier : en attente des repas de '+esc(name)+'</span>'; }

  // « Sans chiffres » : mémorisé sur cet appareil ; toujours actif en mode sensible.
  function sansChiffres(prof){ if (prof && prof.tca) return true; try { return localStorage.getItem('csSansChiffres') === '1'; } catch(e){ return false; } }
  function toggleSansChiffres(){ try { localStorage.setItem('csSansChiffres', sansChiffres() ? '0' : '1'); } catch(e){} }

  // Petite animation +1 sur le bouton « Encourager ».
  function bravo(btn){
    if (!btn) return;
    btn.classList.add('sent');
    ['b1','b2','b3'].forEach(function(c, i){ var s = document.createElement('span'); s.className = 'cs-bulle '+c; s.setAttribute('aria-hidden','true'); s.textContent = '+1'; s.style.left = (30 + i*18) + '%'; btn.appendChild(s); setTimeout(function(){ s.remove(); }, 2000); });
  }

  // ── Invitation : lien, partage, QR ──
  function inviteLink(code){ var base = location.origin && location.origin !== 'null' ? location.origin : 'https://mycapsante.be'; return base + '/defis.html?code=' + encodeURIComponent(code); }
  function shareInvite(code, label, kind){
    var url = inviteLink(code);
    var text = (kind === 'duel' ? 'Je vous défie en duel amical sur Cap Santé' : 'Relevons ce défi ensemble sur Cap Santé') + (label ? ' : « '+label+' »' : '') + '. Code : ' + code;
    if (navigator.share){ navigator.share({ title:'Cap Santé', text:text, url:url }).catch(function(){}); return; }
    copyText(text + ' ' + url, 'Invitation copiée : collez-la dans un message');
  }
  function copyText(t, ok){
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ CS_UI.toast(ok || '✅ Copié'); }).catch(function(){ CS_UI.toast(t); });
    else CS_UI.toast(t);
  }
  function qr(text){
    if (typeof window.qrcode !== 'function') return '';
    try {
      var q = window.qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), r = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) r += 'M'+x+' '+y+'h1v1h-1z';
      return '<div class="cs-qr"><svg viewBox="-1 -1 '+(n+2)+' '+(n+2)+'" role="img" aria-label="Code QR de l’invitation" shape-rendering="crispEdges"><path d="'+r+'" fill="#1a1916"/></svg></div>';
    } catch(e){ return ''; }
  }
  // Carte « code d'invitation » complète. o : { code, expiresAt, label, kind, cancel }
  function inviteCard(o){
    var letters = String(o.code || '').split('').map(function(l){ return '<span>'+esc(l)+'</span>'; }).join('');
    var mins = o.expiresAt ? Math.max(0, Math.ceil((o.expiresAt - Date.now()) / 60000)) : null;
    var pct = o.expiresAt ? Math.max(0, Math.min(100, (o.expiresAt - Date.now()) / (10*60*1000) * 100)) : 100;
    var q = qr(inviteLink(o.code));
    return '<div class="cs-card"><span class="cs-label">Code d’invitation</span>'
      + '<div class="cs-code chal-code" role="img" aria-label="Code '+esc(o.code)+'">'+letters+'</div>'
      + '<span class="cs-sr chal-code-txt">'+esc(o.code)+'</span>'
      + '<div style="display:flex;flex-direction:column;gap:6px"><div class="cs-bar"><i style="width:'+pct.toFixed(0)+'%"></i></div>'
      + '<span class="cs-note">'+(mins == null ? '' : (mins > 0 ? 'Valable encore '+mins+' minute'+(mins>1?'s':'') : 'Ce code expire maintenant'))+' · un nouveau code se crée en un geste</span></div>'
      + '<div style="display:flex;gap:8px"><button type="button" class="cs-btn" style="flex:1" data-code="'+esc(o.code)+'" data-label="'+esc(o.label||'')+'" onclick="CS_UI.shareInvite(this.dataset.code, this.dataset.label, \''+(o.kind||'deux')+'\')">'+ICON.share+'Partager le code</button>'
      + '<button type="button" class="cs-btn light code-copy-btn" style="min-width:112px" data-code="'+esc(o.code)+'" onclick="CS_UI.copyText(this.dataset.code, \'✅ Code copié\'); this.textContent=\'✓ Copié\'">Copier</button></div>'
      + '</div>'
      + (q ? '<div class="cs-card" style="flex-direction:row;align-items:center;gap:14px;padding:12px">'+q+'<span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14px">Votre binôme est à côté ?</b><span class="cs-note">Il scanne ce code avec l’appareil photo de son téléphone et rejoint '+(o.kind==='duel'?'le duel':'le défi')+'.</span></span></div>' : '')
      + (o.cancel ? '<button type="button" class="cs-link chal-abandon cbt-abandon" onclick="'+o.cancel+'">Annuler l’invitation</button>' : '');
  }
  // Carte « Rejoindre avec un code ».
  function joinCard(fn, kind){
    return '<div class="cs-card"><h2 class="cs-h2">Vous avez reçu un code ?</h2><span class="cs-note">Entrez-le ici pour rejoindre '+(kind==='duel'?'le duel':'le défi')+' de votre binôme. Un lien reçu l’ouvre directement.</span>'
      + '<div class="cs-join join-row"><input type="text" id="join-code-input" placeholder="CODE" maxlength="16" aria-label="Code reçu" autocapitalize="characters" autocomplete="off" spellcheck="false" oninput="this.value=CS_DEFIS.cleanCode(this.value).slice(0,6)">'
      + '<button type="button" class="cs-btn" onclick="'+fn+'()">Rejoindre</button></div></div>';
  }
  // Code reçu par lien (?code=…) : gardé même si la personne doit d'abord se connecter.
  function pendingCode(){
    var c = null;
    try { c = new URLSearchParams(location.search).get('code'); } catch(e){}
    c = c ? CS_DEFIS.cleanCode(c).slice(0, 6) : null;
    try {
      if (c) localStorage.setItem('csCodeInvitation', JSON.stringify({ code:c, at:Date.now() }));
      else { var s = JSON.parse(localStorage.getItem('csCodeInvitation') || 'null'); if (s && Date.now() - s.at < 15*60*1000) c = s.code; }
    } catch(e){}
    return c;
  }
  function clearPendingCode(){ try { localStorage.removeItem('csCodeInvitation'); } catch(e){} if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname); }

  // ── Encourager son binôme : une vraie notification sur son téléphone ──
  // Messages choisis dans une liste (jamais de texte libre) ; la fonction
  // rappels-push vérifie le défi, limite à 3 par jour et envoie la notification.
  var CHEERS = [
    ['ensemble', 'On lâche rien, on y arrive ensemble !', '💪'],
    ['bravo', 'Bravo pour aujourd’hui !', '👏'],
    ['sommet', 'Encore un effort, le sommet est tout près !', '🏔️'],
    ['coucou', 'Petit coucou pour la motivation', '😊']
  ];
  function cheerOf(key){ for (var i = 0; i < CHEERS.length; i++) if (CHEERS[i][0] === key) return CHEERS[i]; return CHEERS[0]; }
  var cheerPrevFocus = null;
  function closeCheer(){
    var bg = document.getElementById('cs-cheer-bg'); if (bg) bg.remove();
    document.removeEventListener('keydown', cheerKey);
    if (cheerPrevFocus && cheerPrevFocus.focus) cheerPrevFocus.focus();
  }
  function cheerKey(e){ if (e.key === 'Escape') closeCheer(); }
  function cheerSheet(opt){
    closeCheer(); cheerPrevFocus = opt.btn || document.activeElement;
    var bg = document.createElement('div'); bg.id = 'cs-cheer-bg'; bg.className = 'cs-sheet-bg';
    bg.onclick = function(e){ if (e.target === bg) closeCheer(); };
    bg.innerHTML = '<div class="cs-sheet" role="dialog" aria-modal="true" aria-labelledby="cs-cheer-t">'
      + '<span class="cs-sheet-grip" aria-hidden="true"></span>'
      + '<b id="cs-cheer-t" class="cs-sheet-t">Encourager '+esc(opt.name)+'</b>'
      + '<span class="cs-note">'+esc(opt.name)+' reçoit une notification sur son téléphone. Choisissez votre message :</span>'
      + '<div class="cs-cheer-opts">'+CHEERS.map(function(c){
          return '<button type="button" class="cs-cheer-opt" data-k="'+c[0]+'"><span class="e" aria-hidden="true">'+c[2]+'</span><span>'+esc(c[1])+'</span></button>';
        }).join('')+'</div>'
      + '<button type="button" class="cs-link" data-close>Annuler</button></div>';
    document.body.appendChild(bg);
    bg.querySelectorAll('.cs-cheer-opt').forEach(function(b){ b.onclick = function(){ sendCheer(opt, b.getAttribute('data-k'), b); }; });
    bg.querySelector('[data-close]').onclick = closeCheer;
    document.addEventListener('keydown', cheerKey);
    var first = bg.querySelector('.cs-cheer-opt'); if (first) first.focus();
  }
  async function sendCheer(opt, key, optBtn){
    var bg = document.getElementById('cs-cheer-bg');
    if (bg) bg.querySelectorAll('button').forEach(function(b){ b.disabled = true; });
    if (optBtn) optBtn.classList.add('busy');
    var res = null, j = {};
    try {
      var s = await window.sb.auth.getSession(), tok = s && s.data && s.data.session ? s.data.session.access_token : '';
      res = await fetch(window.SURL + '/functions/v1/rappels-push', {
        method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer '+tok, 'apikey':window.SKEY },
        body: JSON.stringify({ encourager:{ kind:opt.kind, id:opt.id, message:key } })
      });
      j = await res.json().catch(function(){ return {}; });
    } catch(e){ res = null; }
    closeCheer();
    var name = opt.name;
    if (res && res.ok){
      bravo(opt.btn);
      var l = opt.btn && opt.btn.querySelector('.lbl'); if (l) l.textContent = 'Encouragement envoyé à '+name;
      toast(j.sent ? '🔔 '+name+' a reçu votre encouragement sur son téléphone' : name+' n’a pas activé les notifications : votre message l’attend dans le défi');
    } else if (res && res.status === 429){
      toast('Vous avez déjà encouragé '+name+' 3 fois aujourd’hui. À demain !');
    } else {
      toast('Encouragement non envoyé. Réessayez dans un instant.');
    }
  }
  // Dernier encouragement reçu (24 h) : petit bandeau dans le défi, marqué comme vu.
  async function cheerInbox(id, uid, name){
    try {
      var since = new Date(Date.now() - 24*3600*1000).toISOString();
      var r = await window.sb.from('defi_encouragements').select('id,message_key,created_at,seen_at').eq('defi_id', id).eq('to_id', uid).gte('created_at', since).order('created_at', { ascending:false }).limit(3);
      if (r.error || !r.data || !r.data.length) return '';
      var last = r.data[0], c = cheerOf(last.message_key), d = new Date(last.created_at);
      var neuf = r.data.some(function(x){ return !x.seen_at; });
      if (neuf) window.sb.from('defi_encouragements').update({ seen_at:new Date().toISOString() }).eq('defi_id', id).eq('to_id', uid).is('seen_at', null).then(function(){});
      var auj = d.toDateString() === new Date().toDateString();
      var quand = (auj ? 'aujourd’hui' : 'hier') + ' à ' + d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
      var plus = r.data.length > 1 ? ' · '+r.data.length+' encouragements' : '';
      return '<div class="cs-cheer-in'+(neuf ? ' neuf' : '')+'" role="status"><span class="e" aria-hidden="true">'+c[2]+'</span>'
        + '<span><b>'+esc(name)+' vous encourage</b><span>« '+esc(c[1])+' » · '+quand+plus+'</span></span></div>';
    } catch(e){ return ''; }
  }

  function toast(m){ var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); setTimeout(function(){ t.classList.remove('on'); }, 3000); }

  window.CS_UI = {
    esc:esc, ILL:ILL, illKey:illKey, ill:ill, tile:tile, tint:tint, check:check, ICON:ICON, CHEV:CHEV,
    pageHeader:pageHeader, seg:seg, carnetLink:carnetLink, pills:pills, tplCard:tplCard, tplList:tplList, markSelected:markSelected, ctaBar:ctaBar,
    hero:hero, heroDuel:heroDuel, heroEnd:heroEnd, toggleHelp:toggleHelp, ring:ring, stepsCard:stepsCard, legendJoker:legendJoker, legendPending:legendPending,
    sansChiffres:sansChiffres, toggleSansChiffres:toggleSansChiffres, bravo:bravo, cheerSheet:cheerSheet, cheerInbox:cheerInbox,
    inviteLink:inviteLink, shareInvite:shareInvite, copyText:copyText, qr:qr, inviteCard:inviteCard, joinCard:joinCard, pendingCode:pendingCode, clearPendingCode:clearPendingCode, toast:toast
  };
})();
