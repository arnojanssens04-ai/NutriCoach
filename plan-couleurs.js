// Cap Santé — « Mon plan » par couleurs.
// On compose chaque repas suggéré couleur par couleur : on choisit
// l'aliment, la quantité se recalcule (équivalence sur le nutriment qui
// compte pour la famille), le repère main suit la quantité, et « C'est
// mangé » ajoute le repas au journal. « Ma journée en portions » compte en
// portions, sans calories (compatible avec le mode focus).
// S'appuie sur dashboard.html : FOOD_BANK, filterFoodBank, classifyPlanCategory,
// roundToNaturalUnit, fmtQty, esc, CURRENT_PLAN, saveGenericPlan, renderMealPlan,
// activeMealIds, MEAL_META, sb, USER, PROF, today, toast, afterJournalChange.
(function(){
  // Familles : couleurs de « Mon plan », banque d'équivalences, nutriment de
  // référence pour l'équivalence et taille d'une portion (repère main).
  var CAT = {
    leg:     { nom: 'Légumes',        dot: '#4a7a3a', txt: '#3f6a31', fond: '#eef3e8', banque: 'legumes',          cle: 'poids', portion: 100, main: 'poignée',  mains: 'poignées' },
    fruit:   { nom: 'Fruits',         dot: '#8fb36b', txt: '#3f6a31', fond: '#f1f6ea', banque: 'fruits',           cle: 'poids', portion: 125, main: 'portion',  mains: 'portions' },
    fecul:   { nom: 'Féculents',      dot: '#e0b04f', txt: '#85621a', fond: '#f8f0dc', banque: 'feculents',        cle: 'gluc',  portion: 45,  main: 'poing',    mains: 'poings' },
    prot:    { nom: 'Protéines',      dot: '#e8935a', txt: '#a3501e', fond: '#fbeee4', banque: 'proteines',        cle: 'prot',  portion: 22,  main: 'paume',    mains: 'paumes' },
    laitier: { nom: 'Laitiers',       dot: '#2f7bb5', txt: '#1e5a7a', fond: '#e6eff7', banque: 'laitier',          cle: 'prot',  portion: 7,   main: 'portion',  mains: 'portions' },
    lip:     { nom: 'Matière grasse', dot: '#a08463', txt: '#6e5638', fond: '#f1ebe2', banque: 'matieres_grasses', cle: 'lip',   portion: 10,  main: 'cuillère', mains: 'cuillères' }
  };
  var ORDRE = ['leg', 'prot', 'fecul', 'laitier', 'fruit', 'lip'];
  var MAX_QTE = { leg: 400, fruit: 300, fecul: 350, prot: 250, laitier: 250, lip: 30 };
  var MIN_QTE = { leg: 50, fruit: 60, fecul: 30, prot: 40, laitier: 20, lip: 5 };

  function n(v){ v = Number(v); return isFinite(v) ? v : 0; }
  function actif(){ return !!(window.PROF && PROF.color_plan_mode === true); }
  function norm(t){ return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  // Compléments au classement de dashboard.html, pour les aliments des recettes.
  var EXTRA = [
    ['prot', /crevette|scampi|moule|calamar|jambon|merlu|truite|hareng|maquereau|escalope|filet de|surimi|houmous|hummus|edamame/],
    ['fecul', /cracker|biscotte|wasa|galette de riz|tortilla|wrap|couscous|polenta|gnocchi|nouille|vermicelle/],
    ['laitier', /mozzarella|feta|ricotta|cottage|kefir|kéfir/]
  ];
  function famille(nom){
    var c = typeof classifyPlanCategory === 'function' ? classifyPlanCategory(nom) : null;
    if(CAT[c]) return c;
    var t = norm(nom);
    for(var i = 0; i < EXTRA.length; i++) if(EXTRA[i][1].test(t)) return EXTRA[i][0];
    return null;
  }
  // Quantité affichée : en grammes quand moins qu'une unité (« 5 g » plutôt que « 1 cuillère (5 g) »).
  function fmtQ(food, qty){
    if(food.gpu && food.unit && food.unit !== 'g' && food.unit !== 'ml' && qty / food.gpu < 0.75) return Math.round(qty) + ' g';
    return fmtQty({ food: food, qty: qty });
  }
  // Repère main : une main mesure un volume, donc on compte en grammes,
  // avec une référence par type d'aliment (cuit, prêt à manger).
  function unite(food, cat){
    var nm = String(food.nom || '').toLowerCase(), tc = food.tc || '';
    if(cat === 'leg') return { g: 100, main: 'poignée', mains: 'poignées' };
    if(cat === 'fruit') return (food.unit === 'fruit' && food.gpu) ? { g: food.gpu, main: 'fruit', mains: 'fruits' } : { g: 125, main: 'portion', mains: 'portions' };
    if(cat === 'fecul'){
      if(tc === 'pain' || /pain|biscotte|toast/.test(nm)) return { g: 60, main: 'portion', mains: 'portions' };
      if(/flocon|muesli|c[ée]r[ée]ale|granola|avoine/.test(nm)) return { g: 40, main: 'portion', mains: 'portions' };
      return { g: 150, main: 'poing', mains: 'poings' };
    }
    if(cat === 'prot'){
      if(tc === 'legumineuses' || /lentille|pois chiche|haricot (rouge|blanc)|f[èe]ve/.test(nm)) return { g: 150, main: 'poing', mains: 'poings' };
      if(/oeuf|œuf/.test(nm)) return { g: 100, main: 'portion', mains: 'portions' };
      return { g: 110, main: 'paume', mains: 'paumes' };
    }
    if(cat === 'laitier'){
      if(/^lait|lait (demi|entier|écrémé)/.test(nm)) return { g: 200, main: 'verre', mains: 'verres' };
      if(/emmental|gouda|comt|fromage(?! blanc)|cheddar|parmesan|mozzarella|feta/.test(nm)) return { g: 30, main: 'portion', mains: 'portions' };
      return { g: 125, main: 'pot', mains: 'pots' };
    }
    if(cat === 'lip'){
      if(tc === 'fruits_coque' || /amande|noix|noisette|cajou/.test(nm)) return { g: 20, main: 'petite poignée', mains: 'petites poignées' };
      if(tc === 'avocat' || /avocat/.test(nm)) return { g: 50, main: 'portion', mains: 'portions' };
      return { g: 10, main: 'cuillère', mains: 'cuillères' };
    }
    return { g: 100, main: 'portion', mains: 'portions' };
  }
  function portions(food, qty, cat){ return qty / unite(food, cat).g; }
  function moitie(x){ return Math.max(0.5, Math.round(x * 2) / 2); }
  function fmtPortion(x){
    if(!(x > 0)) return '0';
    var r = Math.round(x * 2) / 2; if(r === 0) r = 0.5;
    var ent = Math.floor(r), demi = r - ent >= 0.5;
    return (ent ? String(ent) : '') + (demi ? (ent ? ' ½' : '½') : '');
  }
  function repere(food, qty, cat){
    var r = moitie(portions(food, qty, cat)), u = unite(food, cat);
    return fmtPortion(r) + ' ' + (r > 1 ? u.mains : u.main);
  }
  function deteste(nom){
    var d = (window.PROF && PROF.food_preferences && PROF.food_preferences.dislikes) || [];
    return d.length && typeof INGREDIENT_CATEGORY_MAP !== 'undefined' && d.indexOf(INGREDIENT_CATEGORY_MAP[nom]) >= 0;
  }
  function estLegumineuse(f){ return f && f.tc === 'legumineuses'; }

  // Aliments proposés pour une famille, à ce repas.
  function alternatives(cat, mid, actuel){
    var m2 = mid === 'snack2' ? 'snack' : mid;
    var banque = (typeof filterFoodBank === 'function' ? filterFoodBank((PROF && PROF.pathologies) || []) : FOOD_BANK)[CAT[cat].banque] || [];
    var liste = banque.filter(function(f){ return (!f.fits || f.fits.indexOf(m2) >= 0 || (!f.fits.length && cat !== 'laitier')) && !deteste(f.nom) && n(f[CAT[cat].cle === 'poids' ? 'kcal' : CAT[cat].cle]) > 0; });
    var out = actuel ? [actuel] : [], vus = {}, mots = {};
    var mot = function(f){ return norm(f.nom).split(/[\s(,]+/)[0]; };
    if(actuel){ vus[actuel.tc || actuel.nom] = 1; mots[mot(actuel)] = 1; }
    liste.forEach(function(f){
      if(f.nom === (actuel && actuel.nom) || mots[mot(f)]) return;
      var k = f.tc || f.nom;
      if(!vus[k] || cat === 'leg' || cat === 'fruit'){ vus[k] = 1; mots[mot(f)] = 1; out.push(f); }
    });
    return out.slice(0, cat === 'leg' || cat === 'fruit' ? 6 : 7);
  }
  // Quantité équivalente : même quantité du nutriment de référence.
  function equivalent(orig, origQty, alt, cat){
    var k = CAT[cat].cle, q;
    if(k === 'poids') q = origQty;
    else { var v = n(orig[k]) * origQty / 100, a = n(alt[k]); q = a > 0 ? v / a * 100 : origQty; }
    q = Math.max(MIN_QTE[cat], Math.min(MAX_QTE[cat], q));
    return typeof roundToNaturalUnit === 'function' ? roundToNaturalUnit(q, alt.nom) : Math.round(q / 5) * 5;
  }

  // Applique les choix de la personne (CURRENT_PLAN[mid].swaps) aux aliments
  // déjà mis à l'échelle du repas. Une légumineuse choisie comme protéine
  // apporte aussi des féculents : le féculent du repas diminue d'autant.
  function appliquer(mid, items){
    var meal = window.CURRENT_PLAN && CURRENT_PLAN[mid];
    var sw = (meal && meal.swaps) || {};
    var out = items.map(function(it, i){
      var cat = famille(it.food.nom), code = sw[i];
      var o = { food: it.food, qty: it.qty, cat: cat, i: i, base: it };
      if(cat && code){
        var alt = alternatives(cat, mid).concat([it.food]).filter(function(f){ return (f.code || f.nom) === code; })[0];
        if(alt && alt !== it.food){ o.food = alt; o.qty = equivalent(it.food, it.qty, alt, cat); }
      }
      return o;
    });
    var legu = out.filter(function(o){ return o.cat === 'prot' && estLegumineuse(o.food); })[0];
    if(legu){
      var glucLegu = n(legu.food.gluc) * legu.qty / 100;
      out.forEach(function(o){
        if(o.cat !== 'fecul' || !n(o.food.gluc)) return;
        var g = Math.max(n(o.food.gluc) * o.qty / 100 * 0.4, n(o.food.gluc) * o.qty / 100 - glucLegu);
        o.qty = typeof roundToNaturalUnit === 'function' ? roundToNaturalUnit(g / n(o.food.gluc) * 100, o.food.nom) : Math.round(g / n(o.food.gluc) * 100);
        o.reduit = true;
      });
    }
    return out;
  }

  function bloc(mid, o){
    var c = CAT[o.cat];
    var alts = alternatives(o.cat, mid, o.base.food);
    var code = function(f){ return f.code || f.nom; };
    var chips = alts.length > 1 ? '<div class="pc-chips" role="group" aria-label="Choisir : '+esc(c.nom.toLowerCase())+'">' + alts.map(function(f){
      var sel = f.nom === o.food.nom;
      return '<button type="button" class="pc-chip'+(sel?' on':'')+'" aria-pressed="'+sel+'" style="'+(sel?'border-color:'+c.dot+';background:'+c.fond:'')+'" onclick="CS_PLAN_COULEUR.choisir(\''+mid+'\','+o.i+',\''+esc(code(f)).replace(/'/g, "\\'")+'\')">'+esc(f.nom)+'</button>';
    }).join('') + '</div>' : '';
    var note = o.reduit ? '<div class="pc-note">Moins de féculents : les légumineuses en apportent déjà.</div>'
      : (o.cat === 'prot' && estLegumineuse(o.food) ? '<div class="pc-note">Les légumineuses comptent aussi comme féculents : le féculent du repas diminue.</div>' : '');
    return '<div class="pc-bloc" style="box-shadow:inset 4px 0 0 '+c.dot+'">'
      + '<div class="pc-tete"><span class="pc-point" style="background:'+c.dot+'"></span><span class="pc-fam" style="color:'+c.txt+'">'+c.nom+'</span>'
      + '<span class="pc-main" style="background:'+c.fond+';color:'+c.txt+'">'+repere(o.food, o.qty, o.cat)+'</span></div>'
      + '<div class="pc-choix"><span>'+esc(o.food.nom)+'</span><b style="color:'+c.txt+'">'+fmtQ(o.food, o.qty)+'</b></div>'
      + note + chips + '</div>';
  }

  // HTML d'un repas suggéré, en couleurs.
  function repas(mid, items){
    var parFam = items.filter(function(o){ return o.cat; }).sort(function(a, b){ return ORDRE.indexOf(a.cat) - ORDRE.indexOf(b.cat); });
    var autres = items.filter(function(o){ return !o.cat; });
    return parFam.map(function(o){ return bloc(mid, o); }).join('')
      + (autres.length ? '<div class="pc-autres"><b>Avec</b> ' + autres.map(function(o){ return esc(o.food.nom)+' ('+fmtQ(o.food, o.qty)+')'; }).join(', ') + '</div>' : '')
      + '<button type="button" class="pc-mange" onclick="CS_PLAN_COULEUR.manger(\''+mid+'\', this)">C’est mangé</button>';
  }

  function choisir(mid, i, code){
    if(!CURRENT_PLAN || !CURRENT_PLAN[mid]) return;
    var m = CURRENT_PLAN[mid]; m.swaps = m.swaps || {};
    var orig = (m.items && m.items[i] && m.items[i].food) || null;
    if(orig && (orig.code || orig.nom) === code) delete m.swaps[i]; else m.swaps[i] = code;
    saveGenericPlan();
    renderMealPlan();
  }

  // Les aliments affichés du repas, gardés au dernier rendu, pour « C'est mangé ».
  var AFFICHE = {};
  function memoriser(mid, items){ AFFICHE[mid] = items; }
  async function manger(mid, btn){
    var items = AFFICHE[mid] || [];
    if(!items.length) return;
    if(btn){ btn.disabled = true; btn.textContent = 'Ajout…'; }
    var rows = items.map(function(o){
      var f = o.food, q = Math.round(o.qty), real = (typeof findFoodByName === 'function' && findFoodByName(f.nom)) || f;
      var g = function(k){ return n(real[k] !== undefined && real[k] !== null && real[k] !== '' ? real[k] : f[k]); };
      return { user_id: USER.id, date: today(), repas: mid, aliment: f.nom,
        kcal: g('kcal') * q / 100, proteines: g('prot') * q / 100, glucides: g('gluc') * q / 100, lipides: g('lip') * q / 100, quantite: q,
        food_code: f.code || real.code || null, food_source: 'ciqual',
        food_kcal_100: g('kcal'), food_prot_100: g('prot'), food_gluc_100: g('gluc'), food_lip_100: g('lip'),
        food_ags_100: g('ags'), food_fer_100: g('fer'), food_cal_100: g('cal'), food_pot_100: g('pot'),
        food_fibres_100: (real.fibres !== undefined && real.fibres !== null && real.fibres !== '') ? n(real.fibres) : (typeof estimateFibresFallback === 'function' ? estimateFibresFallback(f.nom, g('gluc')) : 0),
        food_mg_100: g('mg'), food_na_100: g('na'), food_zn_100: g('zn'), food_vitc_100: g('vitc'), food_sucres_100: g('sucres'),
        nutrient_sources: typeof computeNutrientSources === 'function' ? computeNutrientSources(f.nom) : null,
        is_ultra_processed: false };
    });
    var r = await sb.from('journal').insert(rows);
    if(r.error){ toast('\u274c ' + r.error.message); if(btn){ btn.disabled = false; btn.textContent = 'C’est mangé'; } return; }
    toast('\u2705 ' + ((window.MEAL_META && MEAL_META[mid] && MEAL_META[mid].l) || 'Repas') + ' ajouté à votre journal');
    if(typeof afterJournalChange === 'function') afterJournalChange();
    renderMealPlan();
  }

  // ── Ma journée en portions ──
  function compter(liste){ // liste : [{ food, qty }]
    var t = {}; ORDRE.forEach(function(k){ t[k] = 0; });
    liste.forEach(function(o){ var c = famille(o.food.nom); if(c) t[c] += portions(o.food, o.qty, c); });
    return t;
  }
  function journee(entries){
    var plan = window.CURRENT_PLAN || {};
    var prevu = [];
    (typeof activeMealIds === 'function' ? activeMealIds() : Object.keys(plan)).forEach(function(mid){
      var m = plan[mid]; if(!m || !m.items) return;
      appliquer(mid, m.items).forEach(function(o){ prevu.push(o); });
    });
    var obj = compter(prevu);
    obj.leg = Math.max(obj.leg, 3); obj.fruit = Math.max(obj.fruit, 2);
    var fait = compter((entries || []).map(function(e){ return { food: { nom: e.aliment, kcal: e.food_kcal_100, prot: e.food_prot_100, gluc: e.food_gluc_100, lip: e.food_lip_100 }, qty: n(e.quantite) }; }));
    // Un repas suggéré n'a pas de « tc » : on retrouve le type depuis la banque quand on le peut.
    var lignes = ORDRE.map(function(k){
      var o = Math.max(1, Math.round(obj[k])), f = Math.min(o, Math.round(fait[k] * 2) / 2);
      var ftxt = fmtPortion(f);
      if(!obj[k] && !fait[k]) return '';
      var c = CAT[k], cases = '';
      for(var i = 0; i < o; i++){
        var plein = f >= i + 1, demi = !plein && f > i;
        cases += '<span class="pc-case'+(plein?' plein':'')+'" style="'+(plein ? 'background:'+c.dot : demi ? 'background:linear-gradient(90deg,'+c.dot+' 50%,#fff 50%);border-style:solid;border-color:'+c.dot : '')+'"></span>';
      }
      return '<div class="pc-ligne"><div class="pc-ltete"><span class="pc-point" style="background:'+c.dot+'"></span><span>'+c.nom+'</span>'
        + '<span class="pc-compte" style="color:'+c.txt+'">'+ftxt+' sur '+o+(f >= o ? ' · complet' : '')+'</span></div>'
        + '<div class="pc-cases" role="img" aria-label="'+c.nom+' : '+(f||0)+' portion'+(f>1?'s':'')+' sur '+o+'">'+cases+'</div></div>';
    }).join('');
    var manque = [];
    var rl = Math.max(0, Math.round(obj.leg) - Math.round(fait.leg * 2) / 2), rf = Math.max(0, Math.round(obj.fruit) - Math.round(fait.fruit * 2) / 2);
    if(rl >= 1) manque.push(fmtPortion(rl) + ' portion' + (rl > 1 ? 's' : '') + ' de légumes');
    if(rf >= 1) manque.push(fmtPortion(rf) + ' fruit' + (rf > 1 ? 's' : ''));
    var titre = manque.length ? 'Encore ' + manque.join(' et ') : 'Légumes et fruits : c’est complet pour aujourd’hui';
    return '<div class="pc-jour"><div class="pc-jour-haut"><span class="pc-k">Ma journée en portions</span><b>'+titre+'</b>'
      + '<span>Un repère calculé pour vous, sans calories.</span></div>' + lignes + '</div>';
  }

  function segment(){
    var on = actif();
    return '<div class="pc-seg" role="tablist" aria-label="Affichage du plan">'
      + '<button type="button" role="tab" aria-selected="'+(!on)+'" class="'+(!on?'on':'')+'" onclick="CS_PLAN_COULEUR.vue(false)">En grammes</button>'
      + '<button type="button" role="tab" aria-selected="'+on+'" class="'+(on?'on':'')+'" onclick="CS_PLAN_COULEUR.vue(true)">Par couleurs</button></div>';
  }
  async function vue(on){
    if(actif() === on) return;
    if(typeof toggleColorPlanMode === 'function') await toggleColorPlanMode();
  }
  // Après le rendu du plan : interrupteur, carte des portions, et en mode
  // couleurs le bilan chiffré (calories) laisse la place aux portions.
  function apres(entries){
    var seg = document.getElementById('pc-seg-zone'), jour = document.getElementById('pc-jour-zone');
    if(seg) seg.innerHTML = segment();
    if(!jour) return;
    if(!actif()){ jour.innerHTML = ''; return; }
    jour.innerHTML = journee(entries);
    var tot = document.getElementById('mp-totals-card'); if(tot) tot.style.display = 'none';
    var ban = document.getElementById('mp-day-validated'); if(ban) ban.style.display = 'none';
  }

  window.CS_PLAN_COULEUR = { famille: famille, actif: actif, appliquer: appliquer, repas: repas, memoriser: memoriser, choisir: choisir, manger: manger, apres: apres, vue: vue,
    _test: { portions: portions, repere: repere, equivalent: equivalent, fmtPortion: fmtPortion, unite: unite, CAT: CAT } };
})();
