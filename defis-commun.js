// ══════════════════════════════════════════════════════════════════════
// defis-commun.js — base commune des défis (solo, entraide, duel)
// Chargé par defis-solo.html, defis.html, combat.html et dashboard.html.
//
// Pourquoi un fichier commun (2026-12-23) : les trois pages gardaient
// chacune leur copie des listes d'aliments, et ces copies avaient divergé
// (poireau compté comme fruit, « petits pois » jamais reconnu, œuf jamais
// reconnu…). Surtout, la progression n'était écrite que par la page des
// défis : un partenaire qui notait ses repas sans ouvrir cette page faisait
// échouer le défi à tort. Le tableau de bord appelle maintenant
// CS_DEFIS.syncAll() pour garder la progression à jour.
//
// Contenu :
//   CS_ALIM   — reconnaissance des aliments (texte libre ou libellé Ciqual)
//   CS_DEFIS  — catalogues entraide/duel, calculs, accès selon le profil,
//               synchronisation de la progression
// ══════════════════════════════════════════════════════════════════════
(function(){
  'use strict';

  // ── Reconnaissance des aliments ──────────────────────────────────────
  // « pâte » et « pâté » ne se distinguent que par l'accent : on traite le
  // pâté AVANT de retirer les accents. Certaines expressions composées sont
  // fondues en un seul mot pour qu'elles ne déclenchent pas une famille
  // voisine (pomme de terre ≠ pomme, sauce tomate ≠ tomate…).
  var COMPOSES = [
    [/pommes? de terre/g, 'pommedeterre'], [/patates? douces?/g, 'patatedouce'],
    [/pommes? (frites|duchesses?|dauphines?|noisettes?|sautees|vapeur)/g, 'pommedeterre'],
    [/fruits? de mer/g, 'fruitsdemer'], [/sauce (tomates?|soja)/g, 'saucecondiment'],
    [/coeur de boeuf/g, 'tomate coeurdeboeuf'], [/salades? de fruits|macedoine de fruits|cocktail de fruits/g, 'saladedefruits'],
    [/salades? de (pates|riz|thon|poulet|quinoa|pommedeterre)/g, 'saladecomposee'],
    [/chou a la creme|choux a la creme/g, 'patisserie'], [/pain (d epices?|au chocolat|aux raisins|perdu)/g, 'viennoiserie'],
    [/pates? a tartiner|pate d amande|pate de fruits/g, 'sucrerie'], [/sucre d orge/g, 'sucrerie'],
    [/lait d (amande|avoine)|boisson (vegetale )?(a l |au |aux |de |d )?(amande|avoine|soja|riz|noisette|coco)/g, 'boissonvegetale'],
    [/noix de (coco|muscade|saint jacques|st jacques|jambon|veau|petoncles?)/g, 'noixnonoleagineuse'],
    [/cafe noisette|beurre noisette|huile de (noix|noisette|sesame|olive|colza|tournesol|lin)/g, 'matieregrasse'],
    [/tomates? cerises?/g, 'tomate'], [/poivrons? (orange|jaunes?)/g, 'poivronjaune'],
    [/repas complet|galette complete|crepe complete/g, 'platcomplet']
  ];
  function norm(raw){
    var s = String(raw || '').toLowerCase();
    s = s.replace(/pâtés?(?=[\s,;.)]|$)|terrine|rillettes|foie gras/g, ' charcuterie ');
    s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/\(aliment moyen\)/g, ' ').replace(/[-'’,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
    COMPOSES.forEach(function(c){ s = s.replace(c[0], c[1]); });
    return s;
  }

  var NOT_VEG = /\b(graines?|saladecomposee|saladedefruits|patisserie|gateau|cake|muffin|chips|beignets?|jus|smoothie)\b/;
  var VEG_COLORS = [
    { color: 'violet', re: /\b(aubergines?|choux? rouges?|oignons? rouges?|betteraves?|radicchio)\b/ },
    { color: 'rouge',  re: /\b(tomates?|poivrons? rouges?|radis)\b/ },
    { color: 'orange', re: /\b(carottes?|potirons?|potimarrons?|courges?|butternut|poivronjaune|patatedouce)\b/ },
    { color: 'vert',   re: /\b(brocolis?|epinards?|courgettes?|haricots? verts?|poireaux?|celeris?(?! rave)|salades?|laitues?|batavia|scarole|mache|roquette|cresson|choux? (verts?|de bruxelles|frises?|kale|blancs?|pointus?|chinois)|kale|pak choi|concombres?|petits? pois|pois (gourmands?|mange tout)|poivrons?( verts?)?|asperges?|artichauts?|fenouils?|blettes?|bettes?|gombos?|feves? vertes?)\b/ },
    { color: 'blanc',  re: /\b(choux? fleurs?|oignons?|echalotes?|champignons?|navets?|endives?|chicons?|witloof|celeri rave|panais|choux? raves?|salsifis|topinambours?)\b/ }
  ];
  var VEG_GENERIC = /\b(legumes?(?! secs)|potages?|veloutes?|soupes? (de|aux) legumes|soupes?|ratatouille|jardiniere|crudites|gaspacho|wok de legumes|poelee de legumes|choucroute|choux?)\b/;
  // Plats composés : comptés comme « contient des légumes », mais pour
  // seulement 30 % de leur poids dans les défis en grammes.
  var MIXED_DISH = /\b(pizzas?|lasagnes?|quiches?|tartes?|gratins?|hachis|parmentier|wraps?|sandwichs?|burgers?|plat|cuisine|tajine|couscous|paella|risotto|curry)\b/;

  function vegColor(raw){ var n = norm(raw); if (NOT_VEG.test(n)) return null; for (var i = 0; i < VEG_COLORS.length; i++) if (VEG_COLORS[i].re.test(n)) return VEG_COLORS[i].color; return null; }
  function isVeg(raw){ var n = norm(raw); if (NOT_VEG.test(n)) return false; return !!vegColor(raw) || VEG_GENERIC.test(n); }
  function vegGrams(entry){ if (!isVeg(entry.aliment)) return 0; var q = Number(entry.quantite) || 0; return MIXED_DISH.test(norm(entry.aliment)) ? q * 0.3 : q; }

  var NOT_FRUIT = /\b(jus|nectar|limonade|citronnade|sirop|soda|bonbons?|sucrerie|confiture|gelee|aromatisee?s?|yaourts?|glaces?|sorbets?|biscuits?|gateaux?|cakes?|cereales|chocolat|barres?|fromages?|faisselle|panna|mousses?|tiramisu|clafoutis|liegeois|desserts?|boissons?|specialite|suisses?|toasts?|pains?|saumon|surimi|plantain|gombo|aperitif|cacahuetes?|coques?|cookies?|muesli|riz au lait)\b|fruits? a pain|papaye verte|brocoli a pomme|sans fruit/;
  var FRUIT = /\b(pommes?|poires?|bananes?|oranges?|kiwis?|fraises?|ananas|mangues?|raisins?|pasteques?|melons?|peches?|nectarines?|brugnons?|abricots?|prunes?|pruneaux?|mirabelles?|cerises?|griottes?|figues?|citrons?|limes?|grenades?|papayes?|coings?|litchis?|mandarines?|clementines?|pamplemousses?|framboises?|myrtilles?|mures?|groseilles?|cassis|dattes?|kakis?|rhubarbe|canneberges?|fruits?|compotes?|saladedefruits)\b/;
  var FRUIT_COLORS = [
    { color: 'rouge',  re: /\b(fraises?|cerises?|griottes?|framboises?|grenades?|pasteques?|canneberges?)\b/ },
    { color: 'orange', re: /\b(oranges?|mandarines?|clementines?|abricots?|mangues?|peches?|nectarines?|papayes?|kakis?|melons?)\b/ },
    { color: 'jaune',  re: /\b(bananes?|ananas|citrons?|poires?|mirabelles?|coings?)\b/ },
    { color: 'violet', re: /\b(myrtilles?|mures?|raisins? noirs?|prunes?|pruneaux?|cassis|figues?)\b/ },
    { color: 'vert',   re: /\b(kiwis?|raisins?( blancs?| verts?)?|pommes?|limes?)\b/ }
  ];
  function isFruit(raw){ var n = norm(raw); return !NOT_FRUIT.test(n) && FRUIT.test(n); }
  function fruitColor(raw){ if (!isFruit(raw)) return null; var n = norm(raw); for (var i = 0; i < FRUIT_COLORS.length; i++) if (FRUIT_COLORS[i].re.test(n)) return FRUIT_COLORS[i].color; return null; }

  var LEGUM = /\b(lentilles?|pois chiches?|haricots? (rouges?|blancs?|noirs?|secs?|mungo|azukis?|borlotti|coco|lingots?|pintos?)|flageolets?|feves?|feverolles?|soja|edamames?|pois casses?|lupins?|houmous|hummus|falafels?|dahl|dhal|dal|tofu|tempeh)\b/;
  function isLegum(raw){ var n = norm(raw); return !/haricots? verts?|feves? (de cacao|tonka|vertes?)|lecithine/.test(n) && LEGUM.test(n); }

  var WHOLE = /\b(complets?|completes?|semi complets?|integral(e|es|s|aux)?|avoine|quinoa|sarrasin|epeautre|boulgour|orge|seigle|millet|teff|amarante|fonio|sorgho|son de (ble|avoine)|pain gris|riz (brun|rouge|noir|sauvage)|multi ?cereales?|muesli|freekeh|ble entier)\b/;
  var WHOLE_SANS_GLUTEN = /\b(quinoa|sarrasin|millet|teff|amarante|fonio|sorgho|riz (complet|brun|rouge|noir|sauvage)|sans gluten)\b/;
  function isWholegrain(raw){ var n = norm(raw); return !/platcomplet|boissonvegetale|sucrerie|lait complet|fromage|yaourt/.test(n) && WHOLE.test(n); }
  function isWholegrainSansGluten(raw){ return isWholegrain(raw) && WHOLE_SANS_GLUTEN.test(norm(raw)); }

  var STARCH = /\b(pains?|pates?|riz|pommedeterre|patates?|puree|stoemp|semoule|polenta|couscous|spaghettis?|tagliatelles?|macaronis?|penne|fusilli|lasagnes?|nouilles|gnocchis?|pistolets?|baguettes?|tartines?|biscottes?|wraps?|tortillas?|frites?|mais|quinoa|boulgour|sarrasin|millet|flocons)\b/;
  function isStarch(raw){ var n = norm(raw); return !/charcuterie|viennoiserie|sucrerie/.test(n) && (STARCH.test(n) || isWholegrain(raw)); }

  var NUTS = /\b(noix|amandes?|noisettes?|cajous?|pistaches?|pignons?|cacahuetes?|arachides?|sesame|tahin[ei]?|macadamias?|pecan|chataignes?|marrons?|graines? de (courge|tournesol|chia|lin|sesame|chanvre|pavot)|graines?)\b/;
  function isNuts(raw){ var n = norm(raw); return !/noixnonoleagineuse|matieregrasse|boissonvegetale|sucrerie|champignons?|germees?|couscous|pommedeterre|\b(pains?|crackers?|biscuits?|gressins?|galettes?|chocolat|dragees?|croissants?|cookies?|gaufrettes?|cereales|muesli|desserts?|boissons?|farine|saucisses?|saucissons?|fromages?|specialite|mousses?|glaces?|veau|boeuf|gite|coquilles?|pecten|petoncles?|sardines?|lupin|soja|pomme cajou)\b/.test(n) && NUTS.test(n); }

  var HERB = /\b(basilic|persil|coriandre|thym|romarin|origan|cumin|paprika|curcuma|gingembre|ail|ciboulette|aneth|laurier|menthe|estragon|sauge|cannelle|muscade|herbes?|epices?|curry|piment)\b/;
  var GOOD_FAT = /\b(avocats?|matieregrasse|huile|noix|amandes?|noisettes?|graines?|saumon|maquereaux?|sardines?|hareng|truite|olives?)\b/;
  function isHerb(raw){ return HERB.test(norm(raw)); }
  function isGoodFat(raw){ var n = norm(raw); return GOOD_FAT.test(n) && !/beurre|margarine|frit/.test(n); }

  var PROTEINS = [
    { name: 'volaille',    vegetal: false, re: /\b(poulet|dinde|volailles?|canard|pintade|caille)\b/ },
    { name: 'viande',      vegetal: false, re: /\b(boeuf|veau|agneau|mouton|cheval|lapin|gibier|steak|hache|americain|boulettes?|viande|porc|jambon|bacon|lardons?|roti)\b/ },
    { name: 'poisson',     vegetal: false, re: /\b(saumon|cabillaud|thon|sardines?|maquereaux?|colin|lieu|soles?|daurade|dorade|crevettes?|poissons?|truite|merlu|merlan|hareng|moules?|scampis?|anchois|calamars?|crabe|pangasius|fletan|eglefin|haddock|tilapia|plie|raie|morue|rouget|lotte|huitres?|fruitsdemer)\b/ },
    { name: 'oeuf',        vegetal: false, re: /\b(oeufs?|omelettes?)\b/ },
    { name: 'laitier',     vegetal: false, re: /\b(yaourts?|yogourts?|fromages?|skyr|kefir|maquee|cottage|mozzarella|gouda|emmental|comte|parmesan|feta|ricotta|brie|camembert|chevre|petits? suisses?|lait)\b/ },
    { name: 'tofu/tempeh', vegetal: true,  re: /\b(tofu|tempeh|seitan)\b/ },
    { name: 'legumineuse', vegetal: true,  re: LEGUM }
  ];
  // Catégories plus fines pour les personnes végétaliennes : sans elles,
  // un défi « protéines variées » plafonnait à 2 sources (impossible à gagner).
  var PROTEINS_VEGETALES = [
    { name: 'tofu', re: /\btofu\b/ }, { name: 'tempeh', re: /\btempeh\b/ }, { name: 'seitan', re: /\bseitan\b/ },
    { name: 'lentilles', re: /\b(lentilles?|dahl|dhal|dal)\b/ }, { name: 'pois chiches', re: /\b(pois chiches?|houmous|hummus|falafels?)\b/ },
    { name: 'haricots', re: /\b(haricots? (rouges?|blancs?|noirs?|secs?|mungo|azukis?|borlotti|coco|lingots?|pintos?)|flageolets?)\b/ },
    { name: 'soja', re: /\b(soja|edamames?)\b/ }, { name: 'pois et fèves', re: /\b(pois casses?|feves?|feverolles?|lupins?)\b/ }
  ];
  function proteinOf(raw, profil){
    var n = norm(raw);
    if (/saucecondiment|bouillon|lecithine|coeurdeboeuf|boissonvegetale/.test(n)) return null;
    if (profil && profil.vegetalien) { for (var j = 0; j < PROTEINS_VEGETALES.length; j++) if (PROTEINS_VEGETALES[j].re.test(n)) return { name: PROTEINS_VEGETALES[j].name, vegetal: true }; }
    for (var i = 0; i < PROTEINS.length; i++) if (PROTEINS[i].re.test(n)) { if (PROTEINS[i].name === 'legumineuse' && !isLegum(raw)) continue; return PROTEINS[i]; }
    return null;
  }

  var ULTRA = /\b(chips|crackers?|sodas?|coca|pepsi|fanta|sprite|ice tea|charcuterie|saucisses?|saucissons?|salami|chorizo|nuggets?|cordon bleu|surimi|mayonnaise|bonbons?|confiseries?|sucrerie|biscuits?|speculoos|gaufres?|cakes?|viennoiserie|croissants?|pain de mie|hot dog|hamburgers?|burgers?|mcdo|burger king|frites?|fricadelles?|glaces?|sorbets?|donuts?|beignets?|kebab|nutella|kinder|barres? (chocolatees?|de cereales)|cereales sucrees|snacks?|plats? (cuisines?|prepares?)|pizzas? surgelees?)\b/;
  function isUltra(entry){
    if (entry.is_ultra_processed === true) return true;
    if (entry.is_ultra_processed === false) return false;
    var n = norm(entry.aliment);
    return !/\bmaison\b/.test(n) && ULTRA.test(n);
  }
  // Boissons sans calories, condiments et épices : ne comptent ni comme
  // « aliment différent » ni comme « repas noté ».
  var NON_ALIMENT = /^(eau( plate| petillante| minerale| du robinet)?|cafe( noir| expresso| allonge| filtre)?|expresso|the( vert| noir)?|tisane|infusion|sel|poivre|sucre|edulcorant|ketchup|moutarde|vinaigre|epices?|bouillon|herbes?|ail|citron presse)( sans sucre| nature| infusion| cube)?$/;
  function isNonAliment(raw){ return NON_ALIMENT.test(norm(raw)); }
  // Clé stable d'un aliment (sans majuscules, pluriel, accents ni précision
  // après la virgule) : « Pomme », « pommes », « POMME, crue » → « pomme ».
  function key(raw){
    var base = String(raw || '').split(',')[0];
    return norm(base).split(' ').map(function(w){ return w.length > 3 ? w.replace(/(s|x)$/, '') : w; }).join(' ');
  }

  window.CS_ALIM = {
    norm: norm, key: key, isVeg: isVeg, vegColor: vegColor, vegGrams: vegGrams, isFruit: isFruit, fruitColor: fruitColor,
    isLegum: isLegum, isWholegrain: isWholegrain, isWholegrainSansGluten: isWholegrainSansGluten, isStarch: isStarch,
    isNuts: isNuts, isHerb: isHerb, isGoodFat: isGoodFat, proteinOf: proteinOf, isUltra: isUltra, isNonAliment: isNonAliment,
    isMixedDish: function(raw){ return MIXED_DISH.test(norm(raw)); }
  };

  // ── Dates ────────────────────────────────────────────────────────────
  function todayStr(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n){ var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysBetween(a, b){ return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
  // Un jour devient définitif 2 jours après (le temps de noter un repas
  // oublié la veille). Avant, il est « provisoire ».
  var GRACE_DAYS = 2;
  function isFinalDay(d){ return daysBetween(d, todayStr()) >= GRACE_DAYS; }

  // ── Profil → besoins particuliers ────────────────────────────────────
  // Sources : pathologies, diet, hide_exact_kcal (mode focus), age, poids,
  // bilan_accueil (réponses du bilan d'accueil). Tout est optionnel.
  function profilDefis(p){
    p = p || {};
    var b = p.bilan_accueil || {};
    var pathos = Array.isArray(p.pathologies) ? p.pathologies : [];
    var sante = Array.isArray(b.sante) ? b.sante : [];
    var allergies = (Array.isArray(b.allergies) ? b.allergies : []).concat(Array.isArray(p.allergies) ? p.allergies.map(function(a){ return a && (a.label || a.code || a); }) : []);
    var all = allergies.map(function(a){ return String(a || '').toLowerCase(); }).join(' | ');
    var regime = Array.isArray(b.regime) ? b.regime.join(' ').toLowerCase() : '';
    return {
      renal: pathos.indexOf('renal') >= 0 || sante.indexOf('Maladie des reins') >= 0,
      coeliaque: pathos.indexOf('coeliac') >= 0 || /gluten/.test(all),
      allergieNoix: /arachide|cacahu|fruits? a coque|fruits à coque|noix|nuts|peanut/.test(all),
      allergieLait: /lactose|lait/.test(all), allergieOeuf: /oeuf|œuf/.test(all), allergiePoisson: /poisson|fish/.test(all),
      vegetalien: p.diet === 'vegan' || /v[ée]g[ée]talien/.test(regime),
      vegetarien: p.diet === 'vegetarian' || p.diet === 'vegan' || /v[ée]g[ée]tarien|v[ée]g[ée]talien/.test(regime),
      tca: !!p.hide_exact_kcal || sante.indexOf('Troubles alimentaires (actuels ou passés)') >= 0,
      enceinte: sante.indexOf('Enceinte ou allaitante') >= 0,
      senior: Number(p.age) >= 70,
      sansPetitDej: b.repas === '2 repas',
      poids: Number(p.poids) || null
    };
  }

  // besoins d'un défi → { statut: 'ok' | 'adapte' | 'exclu', raison, astuce }
  // 'exclu' : le défi n'est pas proposé (raison affichée avec douceur).
  // 'adapte' : proposé, avec une astuce pour le réussir sans risque.
  var REGLES = [
    { besoin: 'noix', si: 'allergieNoix', statut: 'exclu', raison: 'Il repose sur les noix et les graines, que votre profil indique d’éviter.' },
    { besoin: 'noix', si: 'renal', statut: 'exclu', raison: 'Les noix et graines sont riches en phosphore et potassium : à éviter sans avis de votre médecin.' },
    { besoin: 'noix', si: 'senior', statut: 'adapte', astuce: 'Préférez les purées d’oléagineux ou les graines moulues, plus faciles à mâcher.' },
    { besoin: 'legumineuse', si: 'renal', statut: 'exclu', raison: 'Les légumineuses sont riches en potassium et phosphore : leur quantité se décide avec votre médecin.' },
    { besoin: 'cereale', si: 'renal', statut: 'exclu', raison: 'Les céréales complètes apportent beaucoup de phosphore : à valider avec votre médecin.' },
    { besoin: 'cereale', si: 'coeliaque', statut: 'adapte', astuce: 'Sans gluten : quinoa, sarrasin, millet, riz complet et teff comptent. L’avoine seulement si elle est certifiée sans gluten.' },
    { besoin: 'proteine_qte', si: 'renal', statut: 'exclu', raison: 'Avec une maladie des reins, la quantité de protéines est fixée par votre médecin.' },
    { besoin: 'proteine_qte', si: 'tca', statut: 'exclu', raison: 'Ce défi compte des grammes : nous vous proposons plutôt des défis sans chiffres.' },
    { besoin: 'proteine_var', si: 'renal', statut: 'exclu', raison: 'Avec une maladie des reins, les protéines se règlent avec votre médecin.' },
    { besoin: 'quantite', si: 'tca', statut: 'exclu', raison: 'Ce défi compte des grammes : nous vous proposons plutôt des défis sans chiffres.' },
    { besoin: 'fibres_qte', si: 'renal', statut: 'exclu', raison: 'Les aliments riches en fibres le sont souvent aussi en potassium : à voir avec votre médecin.' },
    { besoin: 'legume_qte', si: 'renal', statut: 'adapte', astuce: 'Préférez les légumes cuits à l’eau (l’eau de cuisson jetée), plus pauvres en potassium.' },
    { besoin: 'fruit', si: 'renal', statut: 'adapte', astuce: 'Pomme, poire, fruits rouges et ananas sont plus pauvres en potassium que la banane ou le kiwi.' },
    { besoin: 'petit_dej', si: 'sansPetitDej', statut: 'exclu', raison: 'Vous nous avez dit prendre 2 repas par jour : ce défi demande un petit-déjeuner.' },
    { besoin: 'competition', si: 'tca', statut: 'exclu', raison: 'Les duels mettent les repas en compétition : nous vous proposons plutôt l’entraide ou un défi seul.' }
  ];
  function acces(besoins, prof){
    var res = { statut: 'ok', raison: '', astuces: [] };
    (besoins || []).forEach(function(b){
      REGLES.forEach(function(r){
        if (r.besoin !== b || !prof[r.si]) return;
        if (r.statut === 'exclu' && res.statut !== 'exclu') { res.statut = 'exclu'; res.raison = r.raison; }
        else if (r.statut === 'adapte') { if (res.statut === 'ok') res.statut = 'adapte'; if (res.astuces.indexOf(r.astuce) < 0) res.astuces.push(r.astuce); }
      });
    });
    return res;
  }

  // ── Catalogue entraide (à deux, coopératif) ──────────────────────────
  // requiredDays < windowDays : un jour de « joker » est permis, pour que
  // le défi reste faisable par tout le monde (une sortie, un jour malade).
  var DUO = {
    veg_250_4days: { icon: '🥦', label: '250 g de légumes par jour chacun', sub: '4 jours réussis sur 5 (1 jour de joker)', metric: 'veg', dailyTarget: 250, requiredDays: 4, windowDays: 5, mode: 'individual', tier: 'easy', besoins: ['quantite', 'legume_qte'] },
    petit_dej_5days: { icon: '🌅', label: 'Un petit-déjeuner noté chacun', sub: '5 jours réussis sur 6 (1 jour de joker)', metric: 'breakfast_logged', dailyTarget: 1, requiredDays: 5, windowDays: 6, mode: 'individual', tier: 'easy', besoins: ['petit_dej'] },
    structured_combined_10_7days: { icon: '🤝', label: 'Repas pensés à deux', sub: 'Réussir 10 repas à deux avec un légume, une protéine et un féculent', metric: 'structured_meals', dailyTarget: 10, windowDays: 7, mode: 'combined_cumulative', tier: 'easy', besoins: [] },
    veg_combined_400_7days: { icon: '🤝', label: '400 g de légumes à deux chaque jour', sub: 'Votre total combiné, 6 jours sur 7 : l’un peut compenser l’autre', metric: 'veg', dailyTarget: 400, requiredDays: 6, windowDays: 7, mode: 'combined', tier: 'medium', besoins: ['quantite', 'legume_qte'] },
    fibres_30_7days: { icon: '🌾', label: '25 g de fibres par jour chacun', sub: '6 jours réussis sur 7 (1 jour de joker)', metric: 'fibres', dailyTarget: 25, requiredDays: 6, windowDays: 7, mode: 'individual', tier: 'medium', besoins: ['quantite', 'fibres_qte'] },
    fibres_combined_60_7days: { icon: '🤝', label: '50 g de fibres à deux chaque jour', sub: 'Votre total combiné, 6 jours sur 7', metric: 'fibres', dailyTarget: 50, requiredDays: 6, windowDays: 7, mode: 'combined', tier: 'medium', besoins: ['quantite', 'fibres_qte'] },
    prot_60_7days: { icon: '🍗', label: 'Assez de protéines chaque jour, chacun', sub: 'Un objectif adapté au poids de chacun, 6 jours sur 7', metric: 'protein', dailyTarget: 60, perKg: 0.9, minTarget: 40, maxTarget: 70, requiredDays: 6, windowDays: 7, mode: 'individual', tier: 'medium', besoins: ['quantite', 'proteine_qte'] },
    prot_combined_140_7days: { icon: '🤝', label: '120 g de protéines à deux chaque jour', sub: 'Votre total combiné, 6 jours sur 7', metric: 'protein', dailyTarget: 120, requiredDays: 6, windowDays: 7, mode: 'combined', tier: 'medium', besoins: ['quantite', 'proteine_qte'] },
    ultra_max1_5days: { icon: '🌿', label: 'Au plus 1 produit ultra-transformé par jour, chacun', sub: '4 jours sur 5, avec au moins 2 repas notés ces jours-là', metric: 'ultra_count', dailyTarget: 1, comparator: 'lte', requiredDays: 4, windowDays: 5, mode: 'individual', tier: 'medium', besoins: [] },
    diversite_8_5days: { icon: '🌈', label: '7 aliments différents par jour chacun', sub: '4 jours sur 5 (eau, café, sel et épices ne comptent pas)', metric: 'food_variety_count', dailyTarget: 7, requiredDays: 4, windowDays: 5, mode: 'individual', tier: 'medium', besoins: [] },
    plate_combined_8_7days: { icon: '🤝', label: 'Assiettes complètes à deux', sub: 'Réussir 8 repas à deux avec 2 couleurs de légumes, une protéine et un féculent complet ou une légumineuse', metric: 'complete_plate_meals', dailyTarget: 8, windowDays: 7, mode: 'combined_cumulative', tier: 'hard', besoins: ['cereale'] },
    legumineuse_combined_8_7days: { icon: '🤝', label: 'Légumineuses à deux', sub: 'Réussir 8 repas à deux avec des légumineuses (lentilles, pois chiches, haricots, tofu…)', metric: 'legumineuse_meals', dailyTarget: 8, windowDays: 7, mode: 'combined_cumulative', tier: 'hard', besoins: ['legumineuse'] },
    homemade_veg_combined_6_7days: { icon: '🤝', label: 'Repas végétaux à deux', sub: 'Réussir 6 repas à deux avec au moins 2 légumes ou fruits différents, sans produit ultra-transformé', metric: 'homemade_veg_meals', dailyTarget: 6, windowDays: 7, mode: 'combined_cumulative', tier: 'hard', besoins: [] },
    breakfast_combined_8_7days: { icon: '🤝', label: 'Petit-déjeuner complet à deux', sub: 'Cumuler 7 petits-déjeuners à deux avec un fruit, une source de fibres et une protéine', metric: 'complete_breakfast_meals', dailyTarget: 7, windowDays: 7, mode: 'combined_cumulative', tier: 'hard', besoins: ['petit_dej'] },
    complete_week_combined_10_7days: { icon: '🤝', label: 'Semaine plus complète à deux', sub: 'Cumuler 10 repas à deux avec une céréale complète ou une légumineuse, un végétal et une protéine', metric: 'complete_week_meals_broad', dailyTarget: 10, windowDays: 7, mode: 'combined_cumulative', tier: 'hard', besoins: ['cereale'] }
  };
  // Objectif du jour pour MOI (protéines : selon mon poids).
  function duoTarget(tpl, prof){
    if (tpl.perKg && prof && prof.poids) return Math.max(tpl.minTarget, Math.min(tpl.maxTarget, Math.round(prof.poids * tpl.perKg / 5) * 5));
    return tpl.dailyTarget;
  }

  function groupByMeal(entries){ var m = {}; (entries || []).forEach(function(e){ (m[e.repas] = m[e.repas] || []).push(e); }); return m; }
  function realEntries(entries){ return (entries || []).filter(function(e){ return !isNonAliment(e.aliment); }); }

  // Repas qui remplissent une condition de composition (même repas).
  function mealFlags(list, prof){
    var f = { vegColors: {}, vegCount: 0, fruit: false, legum: false, whole: false, starch: false, protein: false, nonUltra: true, vegFruitNames: {} };
    list.forEach(function(e){
      var c = vegColor(e.aliment), v = isVeg(e.aliment), fr = isFruit(e.aliment);
      if (c) f.vegColors[c] = 1;
      if (v) { f.vegCount++; f.vegFruitNames[key(e.aliment)] = 1; }
      if (fr) { f.fruit = true; f.vegFruitNames[key(e.aliment)] = 1; }
      if (isLegum(e.aliment)) f.legum = true;
      if (isWholegrain(e.aliment)) f.whole = true;
      if (isStarch(e.aliment)) f.starch = true;
      if (proteinOf(e.aliment, prof)) f.protein = true;
      if (isUltra(e)) f.nonUltra = false;
    });
    return f;
  }
  function countMeals(entriesForDay, test, prof){
    var by = groupByMeal(realEntries(entriesForDay)), n = 0;
    Object.keys(by).forEach(function(repas){ if (test(mealFlags(by[repas], prof), repas, by[repas])) n++; });
    return n;
  }
  var COMPOSITE = {
    complete_plate_meals: function(f){ return Object.keys(f.vegColors).length >= 2 && f.protein && (f.whole || f.legum); },
    legumineuse_meals: function(f){ return f.legum; },
    homemade_veg_meals: function(f){ return f.nonUltra && Object.keys(f.vegFruitNames).length >= 2; },
    structured_meals: function(f){ return f.vegCount > 0 && f.protein && f.starch; },
    complete_breakfast_meals: function(f, repas){ return repas === 'breakfast' && f.fruit && (f.vegCount > 0 || f.legum || f.whole) && f.protein; },
    complete_week_meals_broad: function(f){ return (f.whole || f.legum) && (f.vegCount > 0 || f.fruit) && f.protein; }
  };

  // Valeur du jour pour une métrique, depuis MON journal uniquement.
  function duoValue(entriesForDay, metric, prof){
    var all = entriesForDay || [], real = realEntries(all);
    if (COMPOSITE[metric]) return countMeals(all, COMPOSITE[metric], prof);
    if (metric === 'fibres') return all.reduce(function(s, e){ return s + (e.food_fibres_100 || 0) * (e.quantite || 0) / 100; }, 0);
    if (metric === 'protein') return all.reduce(function(s, e){ return s + (e.food_prot_100 || 0) * (e.quantite || 0) / 100; }, 0);
    if (metric === 'veg') return all.reduce(function(s, e){ return s + vegGrams(e); }, 0);
    if (metric === 'breakfast_logged') return real.some(function(e){ return e.repas === 'breakfast'; }) ? 1 : 0;
    if (metric === 'ultra_count') return all.reduce(function(s, e){ return s + (isUltra(e) ? 1 : 0); }, 0);
    if (metric === 'food_variety_count') { var k = {}; real.forEach(function(e){ k[key(e.aliment)] = 1; }); return Object.keys(k).length; }
    return 0;
  }
  // Un jour « sans rien noter » ne peut pas réussir un défi du type « au plus 1 ».
  function duoMet(value, tpl, entriesForDay, prof){
    if (tpl.comparator === 'lte') {
      var meals = Object.keys(groupByMeal(realEntries(entriesForDay))).length;
      return meals >= 2 && value <= tpl.dailyTarget;
    }
    return value >= duoTarget(tpl, prof);
  }

  // ── Catalogue duel (compétitif, toujours bienveillant) ───────────────
  // rainbow et complete_meal faisaient doublon : retirés du choix, gardés
  // dans LEGACY pour afficher les duels déjà commencés.
  var COMBAT = [
    { id: 'veg_meal', tier: 'easy', icon: '🥦', label: 'Duel légumes', sub: '1 point par jour avec des légumes', mechanic: 'presence', check: 'veg', besoins: ['competition'] },
    { id: 'fruit_day', tier: 'easy', icon: '🍎', label: 'Duel fruits', sub: '1 point par jour avec un fruit', mechanic: 'presence', check: 'fruit', besoins: ['competition', 'fruit'] },
    { id: 'new_color', tier: 'easy', icon: '🌈', label: 'Duel couleurs', sub: '1 point par jour avec au moins 2 couleurs de légumes ou de fruits', mechanic: 'presence', check: 'two_colors', besoins: ['competition'] },
    { id: 'breakfast', tier: 'easy', icon: '🌅', label: 'Duel petit-déjeuner', sub: '1 point par jour avec un petit-déjeuner noté (hors boisson seule)', mechanic: 'presence', check: 'breakfast', besoins: ['competition', 'petit_dej'] },
    { id: 'structured', tier: 'easy', icon: '🍽️', label: 'Duel repas structuré', sub: '1 point par jour avec un repas : légume + féculent + protéine', mechanic: 'presence', check: 'structured', besoins: ['competition'] },
    { id: 'wholegrain', tier: 'easy', icon: '🌾', label: 'Duel céréales complètes', sub: '1 point par jour avec un choix complet', mechanic: 'presence', check: 'wholegrain', besoins: ['competition', 'cereale'] },
    { id: 'legumineuse', tier: 'easy', icon: '🫘', label: 'Duel légumineuses', sub: '1 point par jour avec une légumineuse', mechanic: 'presence', check: 'legumineuse', besoins: ['competition', 'legumineuse'] },
    { id: 'nuts', tier: 'easy', icon: '🥜', label: 'Duel noix et graines', sub: '1 point par jour avec des noix ou des graines', mechanic: 'presence', check: 'nuts', besoins: ['competition', 'noix'] },
    { id: 'veg_diversity', tier: 'medium', icon: '🥕', label: 'Duel diversité végétale', sub: '1 point par jour avec un légume ou un fruit jamais noté pendant ce duel', mechanic: 'new_item', classify: 'vegFruitItem', besoins: ['competition'] },
    { id: 'veg_variety', tier: 'medium', icon: '🥬', label: 'Duel légumes variés', sub: '1 point par jour avec un légume jamais noté pendant ce duel', mechanic: 'new_item', classify: 'vegItem', besoins: ['competition'] },
    { id: 'homemade', tier: 'medium', icon: '🍲', label: 'Duel repas peu transformé', sub: '1 point par jour avec un déjeuner ou un souper d’au moins 2 aliments, sans produit ultra-transformé', mechanic: 'presence', check: 'homemade', besoins: ['competition'] },
    { id: 'legumineuse_v', tier: 'medium', icon: '🫘', label: 'Duel légumineuses variées', sub: '1 point par jour avec une légumineuse jamais notée pendant ce duel', mechanic: 'new_item', classify: 'legumineuseItem', besoins: ['competition', 'legumineuse'] },
    { id: 'protein_v', tier: 'medium', icon: '🐟', label: 'Duel protéines variées', sub: '1 point par jour avec une source de protéines jamais notée pendant ce duel', mechanic: 'new_item', classify: 'proteinSource', besoins: ['competition', 'proteine_var'] },
    { id: 'breakfast_v', tier: 'medium', icon: '🥣', label: 'Duel petit-déjeuner varié', sub: '1 point par jour avec un nouvel aliment au petit-déjeuner', mechanic: 'new_item', classify: 'breakfastItem', besoins: ['competition', 'petit_dej'] }
  ];
  var COMBAT_LEGACY = [
    { id: 'rainbow', tier: 'medium', icon: '🌈', label: 'Duel arc-en-ciel', sub: '1 point par jour avec au moins 2 couleurs de légumes ou de fruits', mechanic: 'presence', check: 'two_colors', besoins: ['competition'], legacy: true },
    { id: 'complete_meal', tier: 'medium', icon: '🍽️', label: 'Duel assiette complète', sub: '1 point par jour avec un repas : légume + féculent + protéine', mechanic: 'presence', check: 'structured', besoins: ['competition'], legacy: true }
  ];
  function combatTemplate(id){ return COMBAT.concat(COMBAT_LEGACY).filter(function(t){ return t.id === id; })[0] || null; }

  function combatPresence(dayEntries, check, prof){
    var real = realEntries(dayEntries);
    if (check === 'veg') return real.some(function(e){ return isVeg(e.aliment); });
    if (check === 'fruit') return real.some(function(e){ return isFruit(e.aliment); });
    if (check === 'two_colors') { var c = {}; real.forEach(function(e){ var v = vegColor(e.aliment) || fruitColor(e.aliment); if (v) c[v] = 1; }); return Object.keys(c).length >= 2; }
    if (check === 'breakfast') return real.some(function(e){ return e.repas === 'breakfast'; });
    if (check === 'structured') return countMeals(dayEntries, COMPOSITE.structured_meals, prof) > 0;
    if (check === 'wholegrain') return real.some(function(e){ return isWholegrain(e.aliment); });
    if (check === 'legumineuse') return real.some(function(e){ return isLegum(e.aliment); });
    if (check === 'nuts') return real.some(function(e){ return isNuts(e.aliment); });
    if (check === 'homemade') return countMeals(dayEntries, function(f, repas, list){ return (repas === 'lunch' || repas === 'dinner') && list.length >= 2 && f.nonUltra; }, prof) > 0;
    return false;
  }
  function combatItems(dayEntries, classify, prof){
    var keys = [];
    realEntries(dayEntries).forEach(function(e){
      if (classify === 'vegFruitItem') { if (isVeg(e.aliment) || isFruit(e.aliment)) keys.push(key(e.aliment)); }
      else if (classify === 'vegItem') { if (isVeg(e.aliment)) keys.push(key(e.aliment)); }
      else if (classify === 'legumineuseItem') { if (isLegum(e.aliment)) keys.push(key(e.aliment)); }
      else if (classify === 'proteinSource') { var p = proteinOf(e.aliment, prof); if (p) keys.push(p.name); }
      else if (classify === 'breakfastItem') { if (e.repas === 'breakfast') keys.push(key(e.aliment)); }
    });
    return keys;
  }
  function combatDailyPoints(entries, tpl, start, nDays, prof){
    var by = {}; (entries || []).forEach(function(e){ (by[e.date] = by[e.date] || []).push(e); });
    var seen = {}, out = [];
    for (var i = 0; i < nDays; i++) {
      var d = addDays(start, i), day = by[d] || [], pt = 0;
      if (tpl.mechanic === 'presence') pt = combatPresence(day, tpl.check, prof) ? 1 : 0;
      else { var ks = combatItems(day, tpl.classify, prof); pt = ks.some(function(k){ return !seen[k]; }) ? 1 : 0; ks.forEach(function(k){ seen[k] = 1; }); }
      out.push({ date: d, points: pt });
    }
    return out;
  }

  // ── Synchronisation de MA progression ───────────────────────────────
  // Recalcule TOUS les jours du défi jusqu'à aujourd'hui (un repas noté en
  // retard est donc pris en compte), sans jamais lire le journal de l'autre.
  async function myProfile(sb, uid){
    var r = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
    return profilDefis(r && r.data);
  }
  async function syncDuo(sb, uid, challenge, prof){
    var tpl = DUO[challenge.template_id];
    if (!tpl || challenge.status !== 'active' || !challenge.start_date) return false;
    var start = challenge.start_date, endWin = addDays(start, tpl.windowDays - 1), t = todayStr();
    var end = t < endWin ? t : endWin;
    if (end < start) return false;
    prof = prof || await myProfile(sb, uid);
    var j = await sb.from('journal').select('date, aliment, quantite, food_fibres_100, food_prot_100, repas, is_ultra_processed').eq('user_id', uid).gte('date', start).lte('date', end);
    var by = {}; (j.data || []).forEach(function(e){ (by[e.date] = by[e.date] || []).push(e); });
    var rows = [];
    for (var d = start; d <= end; d = addDays(d, 1)) {
      var v = duoValue(by[d], tpl.metric, prof);
      rows.push({ challenge_id: challenge.id, user_id: uid, date: d, metric_value: Math.round(v * 10) / 10, met_target: tpl.mode === 'individual' ? duoMet(v, tpl, by[d], prof) : false });
    }
    var up = await sb.from('duo_challenge_progress').upsert(rows, { onConflict: 'challenge_id,user_id,date' });
    return !up.error;
  }
  async function syncCombat(sb, uid, combat, prof){
    var tpl = combatTemplate(combat.template_id);
    if (!tpl || combat.status !== 'active' || !combat.start_date) return false;
    var start = combat.start_date, endWin = addDays(start, combat.duration_days - 1), t = todayStr();
    var end = t < endWin ? t : endWin;
    if (end < start) return false;
    prof = prof || await myProfile(sb, uid);
    var j = await sb.from('journal').select('date, repas, aliment, is_ultra_processed').eq('user_id', uid).gte('date', start).lte('date', end);
    var pts = combatDailyPoints(j.data || [], tpl, start, daysBetween(start, end) + 1, prof);
    var rows = pts.map(function(p){ return { combat_id: combat.id, user_id: uid, date: p.date, points: p.points }; });
    if (!rows.length) return false;
    var up = await sb.from('duo_combat_progress').upsert(rows, { onConflict: 'combat_id,user_id,date' });
    return !up.error;
  }
  // Appelé par le tableau de bord : met à jour mes défis à deux en cours.
  async function syncAll(sb, uid){
    try {
      var or = 'creator_id.eq.' + uid + ',partner_id.eq.' + uid;
      var res = await Promise.all([
        sb.from('duo_challenges').select('*').or(or).eq('status', 'active'),
        sb.from('duo_combats').select('*').or(or).eq('status', 'active')
      ]);
      if (!(res[0].data || []).length && !(res[1].data || []).length) return;
      var prof = await myProfile(sb, uid);
      for (var i = 0; i < (res[0].data || []).length; i++) await syncDuo(sb, uid, res[0].data[i], prof);
      for (var k = 0; k < (res[1].data || []).length; k++) await syncCombat(sb, uid, res[1].data[k], prof);
    } catch (e) { if (window.console) console.warn('[défis] synchronisation', e); }
  }

  // Une fin de défi reste affichée tant que chacun ne l'a pas vue (sur cet
  // appareil), et au moins 3 jours.
  function finVue(id){ try { return localStorage.getItem('csDefiFinVue_' + id) === '1'; } catch (e) { return false; } }
  function marquerFinVue(id){ try { localStorage.setItem('csDefiFinVue_' + id, '1'); } catch (e) {} }
  function finEncoreVisible(c){
    if (!c.finished_at) return !finVue(c.id);
    return !finVue(c.id) || (Date.now() - new Date(c.finished_at).getTime()) < 3 * 86400000;
  }

  // Code d'invitation : on garde lettres et chiffres seulement.
  function cleanCode(s){ return String(s || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12); }
  // Échappement sûr pour le HTML ET les attributs.
  function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function pts(n){ return n + (Math.abs(n) <= 1 ? ' point' : ' points'); }

  window.CS_DEFIS = {
    DUO_TEMPLATES: DUO, COMBAT_TEMPLATES: COMBAT, combatTemplate: combatTemplate,
    profilDefis: profilDefis, acces: acces, myProfile: myProfile, duoTarget: duoTarget,
    duoValue: duoValue, duoMet: duoMet, combatDailyPoints: combatDailyPoints,
    syncDuo: syncDuo, syncCombat: syncCombat, syncAll: syncAll,
    todayStr: todayStr, addDays: addDays, daysBetween: daysBetween, isFinalDay: isFinalDay, GRACE_DAYS: GRACE_DAYS,
    finVue: finVue, marquerFinVue: marquerFinVue, finEncoreVisible: finEncoreVisible,
    cleanCode: cleanCode, esc: esc, pts: pts
  };
})();
