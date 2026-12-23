/* Cap Santé · outils communs de l'espace administrateur
   (menu, dates, graphiques en relief, signaux à surveiller).
   Utilisé par admin-accueil.html, admin-patients.html et admin-patient.html. */
var sb = supabase.createClient('https://ojzjihzsycsfkcsjptrm.supabase.co', 'sb_publishable_OKU12WCtb6kR3PVJL9Sw0A_s1_ocdhl');

function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
// Dates locales (Belgique) au format AAAA-MM-JJ.
function ymd(d){ return d.toLocaleDateString('sv-SE'); }
function addDays(s, n){ var d = new Date(s+'T12:00:00'); d.setDate(d.getDate()+n); return ymd(d); }
function daysBetween(a, b){ return Math.round((new Date(b+'T12:00:00') - new Date(a+'T12:00:00')) / 86400000); }
var TODAY = ymd(new Date());
function fmt(n){ return Math.round(n).toLocaleString('fr-BE'); }
function fmtKg(n, d){ return Number(n).toFixed(d == null ? 1 : d).replace('.', ','); }
function plural(n, a, b){ return n > 1 ? b : a; }
function hoursSince(iso){ return Math.max(0, (Date.now() - new Date(iso).getTime()) / 3600000); }
function waitLbl(h){ return h < 1 ? 'moins d’une heure' : h < 48 ? Math.round(h)+' h' : Math.round(h/24)+' jours'; }
function dateCourte(s){ return new Date(s+'T12:00:00').toLocaleDateString('fr-BE', { day:'numeric', month:'short' }); }
function dateLongue(s){ return new Date(s+'T12:00:00').toLocaleDateString('fr-BE', { weekday:'long', day:'numeric', month:'long' }).replace(/^./, function(c){ return c.toUpperCase(); }); }
// « aujourd'hui », « hier », « il y a 4 jours », « il y a 3 sem. »
function ilYa(s){
  if(!s) return 'jamais';
  var n = daysBetween(s, TODAY);
  if(n <= 0) return 'aujourd’hui'; if(n === 1) return 'hier';
  if(n < 14) return 'il y a '+n+' jours'; if(n < 60) return 'il y a '+Math.round(n/7)+' sem.';
  return 'il y a '+Math.round(n/30)+' mois';
}
// Ancienneté du compte : « nouvelle », « depuis 3 sem. », « depuis 4 mois ».
function depuis(created, sexe){
  if(!created) return '';
  var n = daysBetween(ymd(new Date(created)), TODAY);
  if(n < 8) return sexe === 'M' ? 'nouveau' : sexe === 'F' ? 'nouvelle' : 'nouveau compte';
  if(n < 60) return 'depuis '+Math.round(n/7)+' sem.';
  if(n < 730) return 'depuis '+Math.round(n/30)+' mois';
  return 'depuis '+Math.round(n/365)+' ans';
}
var AV = ['#a5531f', '#4a7a3a', '#1e5a7a', '#6b4fa0', '#7a5c1e', '#8b2a2a', '#2d4f1c', '#5c5852'];
function avColor(id){ var h = 0; String(id).split('').forEach(function(c){ h = (h*31 + c.charCodeAt(0)) >>> 0; }); return AV[h % AV.length]; }
function nomCourt(p){ return ((p && p.prenom) || 'Sans nom') + (p && p.nom ? ' '+p.nom.charAt(0)+'.' : ''); }
function nomComplet(p){ var n = ((p && p.prenom) || '') + ' ' + ((p && p.nom) || ''); return n.trim() || (p && p.email) || 'Sans nom'; }
function initiale(p){ return (((p && (p.prenom || p.email)) || '?').charAt(0)).toUpperCase(); }
var OBJ = { perte:'Perte de poids', maintien:'Garder son poids', prise:'Prise de poids', sante:'Mieux manger pour sa santé' };
var PATHO = { diabetes:'Diabète', cholesterol:'Cholestérol', hypertension:'Tension', cardiac:'Cardiaque', renal:'Rénal', obesity:'Obésité' };
function objectifDe(p){ return p.objectif || ((p.pathologies || []).indexOf('obesity') >= 0 ? 'perte' : 'maintien'); }
var REPAS = { breakfast:'Petit-déjeuner', lunch:'Déjeuner', snack:'Collation', dinner:'Souper', snack2:'2e collation' };
var REPAS_ORDRE = ['breakfast', 'lunch', 'snack', 'dinner', 'snack2'];

// Lit toutes les lignes d'une requête, 1 000 par 1 000 (limite de Supabase).
async function fetchAll(build){
  var out = [], from = 0;
  for(var guard = 0; guard < 60; guard++){
    var r = await build().range(from, from + 999);
    if(r.error) return { data: out, error: r.error };
    out = out.concat(r.data || []);
    if(!r.data || r.data.length < 1000) break;
    from += 1000;
  }
  return { data: out, error: null };
}

// Poids connus : pesées rapides + poids notés dans les bilans, un seul par jour.
function fusionPoids(pesees, bilans){
  var m = {};
  (bilans || []).forEach(function(b){ if(b.poids) m[b.user_id+'|'+b.date] = { user_id:b.user_id, date:b.date, poids:Number(b.poids) }; });
  (pesees || []).forEach(function(p){ if(p.poids) m[p.user_id+'|'+p.date] = { user_id:p.user_id, date:p.date, poids:Number(p.poids) }; });
  return Object.keys(m).map(function(k){ return m[k]; }).sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
}

// ── Isométrie : boîtes en 3D, projection 30° ──
var C30 = Math.cos(Math.PI/6);
function P(x, y, z, cx, cy){ return [cx + (x - y) * C30, cy + (x + y) * 0.5 - z]; }
function pts(l){ return l.map(function(p){ return p[0].toFixed(1)+','+p[1].toFixed(1); }).join(' '); }
function isoBox(x, y, z, w, d, h, cx, cy, col){
  var t = [P(x,y,z+h,cx,cy), P(x+w,y,z+h,cx,cy), P(x+w,y+d,z+h,cx,cy), P(x,y+d,z+h,cx,cy)];
  var l = [P(x,y+d,z,cx,cy), P(x+w,y+d,z,cx,cy), P(x+w,y+d,z+h,cx,cy), P(x,y+d,z+h,cx,cy)];
  var r = [P(x+w,y,z,cx,cy), P(x+w,y+d,z,cx,cy), P(x+w,y+d,z+h,cx,cy), P(x+w,y,z+h,cx,cy)];
  return '<polygon points="'+pts(l)+'" fill="'+col[1]+'"/><polygon points="'+pts(r)+'" fill="'+col[2]+'"/><polygon points="'+pts(t)+'" fill="'+col[0]+'"/>';
}
var COL = { green:['#8fb36b','#4a7a3a','#2d4f1c'], orange:['#f3b48a','#e8935a','#b86a3a'], blue:['#9fc3d8','#3f7fa3','#1e5a7a'], violet:['#c4b2e2','#9b82c9','#6b4fa0'], gold:['#e9cf8f','#b9933a','#7a5c1e'], red:['#d79a9a','#a95252','#8b2a2a'],
  g2:['#a8c58b','#5f8f4c','#3b6427'], g3:['#c3d7ad','#7aa364','#4f7a3a'] };
function cube(col){ return '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">'+isoBox(-7,-7,-7,14,14,14,17,17,col)+'</svg>'; }
function columns(items, scale, opt){
  opt = opt || {}; var gap = opt.gap || 88, w = opt.w || 30, cx0 = opt.cx0 || 40, cy = opt.cy || 40, s = '';
  items.forEach(function(it, k){
    var ox = cx0 + k * gap, h = Math.max(2, it.v * scale);
    s += isoBox(0, 0, 0, w, w, h, ox, cy, it.col);
    var v = P(w/2, w/2, h, ox, cy), t = P(w/2, w, 0, ox, cy);
    s += '<text x="'+v[0].toFixed(0)+'" y="'+(v[1]-16).toFixed(0)+'" text-anchor="middle" style="font-family:Lora,Georgia,serif" font-weight="700" font-size="'+(opt.fs || 16)+'" fill="#1a1916">'+esc(it.lbl2 != null ? it.lbl2 : it.v)+'</text>';
    s += '<text x="'+t[0].toFixed(0)+'" y="'+(t[1]+22).toFixed(0)+'" text-anchor="middle" font-size="'+(opt.ls || 12)+'" font-weight="600" fill="#1a1916">'+esc(it.lbl)+'</text>';
    if(it.sub) s += '<text x="'+t[0].toFixed(0)+'" y="'+(t[1]+38).toFixed(0)+'" text-anchor="middle" font-size="12" fill="#5c5852">'+esc(it.sub)+'</text>';
  });
  return '<svg viewBox="'+(opt.vb || '0 -90 400 300')+'" width="100%" height="'+(opt.h || 240)+'" role="img" aria-label="'+esc(opt.aria || '')+'">'+s+'</svg>';
}

// Signaux à surveiller, calculés sur les 30 derniers jours.
// D : { pesees, ... } ; byId : profils non admin ; J : entrées du journal.
function computeAlerts(D, byId, J){
  var out = [];
  // 1. Perte rapide : plus d'1 kg par semaine en moyenne sur au moins 7 jours, et au moins 1,5 kg en tout.
  var pw = {}; D.pesees.forEach(function(p){ if(byId[p.user_id] && p.date >= addDays(TODAY, -21)) (pw[p.user_id] = pw[p.user_id] || []).push(p); });
  Object.keys(pw).forEach(function(uid){
    var l = pw[uid]; if(l.length < 2) return;
    var a = l[0], b = l[l.length-1], days = daysBetween(a.date, b.date);
    var drop = Number(a.poids) - Number(b.poids);
    if(days >= 7 && drop >= 1.5 && drop / days * 7 > 1) out.push({ uid:uid, type:'perte', k:'danger', lbl:'À vérifier', court:'Perte rapide', score:3, why:'Perte de poids rapide : −'+fmtKg(drop)+' kg en '+days+' jours', since:'dernière pesée '+dateCourte(b.date) });
  });
  // 2. Apport très bas : 3 jours de suite (récents) avec au moins 2 repas notés et moins de 1 000 kcal.
  var days = {}; J.forEach(function(e){ var k = e.user_id+'|'+e.date; var d = days[k] = days[k] || { kcal:0, repas:{} }; d.kcal += Number(e.kcal) || 0; d.repas[e.repas] = 1; });
  Object.keys(byId).forEach(function(uid){
    var run = 0, best = 0;
    for(var i = 6; i >= 1; i--){ var d = days[uid+'|'+addDays(TODAY, -i)]; if(d && Object.keys(d.repas).length >= 2 && d.kcal < 1000){ run++; best = Math.max(best, run); } else run = 0; }
    if(best >= 3) out.push({ uid:uid, type:'bas', k:'danger', lbl:'À vérifier', court:'Apport très bas', score:3, why:'Apport très bas '+best+' jours de suite (moins de 1 000 kcal notées)'+(byId[uid].hide_exact_kcal ? ' · profil sensible' : ''), since:'cette semaine' });
  });
  // 3. Inactif : actif dans le mois, mais plus rien depuis 5 jours (compte de plus d'une semaine).
  var lastDay = {}; J.forEach(function(e){ if(!lastDay[e.user_id] || e.date > lastDay[e.user_id]) lastDay[e.user_id] = e.date; });
  Object.keys(lastDay).forEach(function(uid){
    var p = byId[uid]; if(!p) return;
    var gap = daysBetween(lastDay[uid], TODAY);
    if(gap >= 5 && p.created_at && daysBetween(ymd(new Date(p.created_at)), TODAY) > 7)
      out.push({ uid:uid, type:'inactif', k:'warn', lbl:'Relancer', court:'Inactif '+gap+' j', score:1 + Math.min(gap, 30)/100, why:'Plus aucun repas noté depuis '+gap+' jours', since:'dernier repas le '+dateCourte(lastDay[uid]) });
  });
  return out.sort(function(a, b){ return b.score - a.score; });
}

// ── Menu latéral, commun aux pages ──
var CS_ADM = {
  ASIDE: "<aside class=\"side\">\n    <div class=\"side-in\">\n      <div class=\"brand\">\n        <svg width=\"38\" height=\"38\" viewBox=\"0 0 38 38\" aria-hidden=\"true\"><rect width=\"38\" height=\"38\" rx=\"11\" fill=\"#1f3a24\"/><path d=\"M4 31L15 14l5 6 4-5 10 16z\" fill=\"#2d4f1c\"/><path d=\"M15 14l4 6-4-2-4 3z\" fill=\"#f3efe6\" opacity=\".9\"/><path d=\"M24 15V6\" stroke=\"#f3efe6\" stroke-width=\"1.6\"/><path d=\"M25 6l6 2.4-6 2.4z\" fill=\"#e8935a\"/></svg>\n        <span><b>Cap Santé</b><small>Espace administrateur</small></span>\n      </div>\n      <nav class=\"nav\" aria-label=\"Administration\">\n        <a href=\"admin-accueil.html\" data-k=\"accueil\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-7 9 7\"/><path d=\"M5 10v10h14V10\"/></svg><span>Vue d’ensemble</span></a>\n        <a href=\"admin-patients.html\" data-k=\"patients\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/><path d=\"M16 4.6a3.4 3.4 0 0 1 0 6.8\"/></svg><span>Patients</span><span class=\"bdg\" id=\"nb-patients\"></span></a>\n        <a href=\"chat-admin.html?v=3\" data-k=\"messages\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 5h16v11H9l-5 4z\"/></svg><span>Messages</span><span class=\"bdg hot\" id=\"nb-messages\"></span></a>\n        <a href=\"bilan_recap.html\" data-k=\"bilans\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 3h9l4 4v14H6z\"/><path d=\"M9 12h7M9 16h5\"/></svg><span>Bilans</span><span class=\"bdg\" id=\"nb-bilans\"></span></a>\n        <a href=\"annonces.html\" data-k=\"annonces\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 10v4h3l8 5V5L6 10z\"/><path d=\"M18 9a4 4 0 0 1 0 6\"/></svg><span>Annonces</span></a>\n        <a href=\"maj.html\" data-k=\"maj\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z\"/></svg><span>Mises à jour</span><span class=\"bdg\" id=\"nb-maj\"></span></a>\n        <a href=\"aliments.html\" data-k=\"aliments\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 19C5 10 11 4 20 4c0 9-6 15-15 15z\"/><path d=\"M6 18L14 10\"/></svg><span>Aliments</span></a>\n      </nav>\n      <div class=\"lab\">\n        <span class=\"t\">Laboratoire</span>\n        <a href=\"conseils.html\">Observation des journaux</a>\n        <a href=\"nutrition-simulator-admin.html\">Simulateur de cartes</a>\n        <a href=\"compagnon-admin.html\">Compagnon (test)</a>\n      </div>\n      <div class=\"me\"><span class=\"av\" id=\"me-init\">A</span><span><span id=\"me-name\" style=\"font-size:14px;font-weight:600\">Admin</span><small>Administrateur</small></span></div>\n      <a class=\"back\" href=\"dashboard.html\">‹ Retour à l’app</a>\n    </div>\n  </aside>",
  sidebar: function(active){
    var el = document.getElementById('cs-side');
    el.outerHTML = this.ASIDE;
    var a = document.querySelector('.nav a[data-k="'+active+'"]');
    if(a) a.setAttribute('aria-current', 'page');
  },
  // Session obligatoire et rôle admin ; sinon renvoi vers l'app.
  gate: async function(){
    var r = await sb.auth.getSession();
    if(!r.data || !r.data.session){ location.href = 'index.html'; return null; }
    var uid = r.data.session.user.id;
    var me = await sb.from('profiles').select('role,prenom').eq('id', uid).single();
    if(!me.data || me.data.role !== 'admin'){ location.href = 'dashboard.html'; return null; }
    var prenom = me.data.prenom || 'Admin';
    var n = document.getElementById('me-name'); if(n) n.textContent = prenom;
    var i = document.getElementById('me-init'); if(i) i.textContent = prenom.charAt(0).toUpperCase();
    return { uid: uid, prenom: prenom };
  },
  // Pastilles du menu (messages en attente, bilans à traiter, brouillons).
  badges: async function(){
    var res = await Promise.all([
      sb.from('messages').select('user_id,is_admin_sender,created_at,deleted_at').order('created_at', { ascending:true }),
      sb.from('bilans').select('user_id,date,souhaite_en_parler,parler_traite,kcal_ajustement_status').order('date', { ascending:false }),
      sb.from('changelog').select('id,published')
    ]);
    var last = {}; (res[0].data || []).forEach(function(m){ if(!m.deleted_at) last[m.user_id] = m; });
    var att = Object.keys(last).filter(function(k){ return !last[k].is_admin_sender; }).length;
    var seen = {}, b = 0; (res[1].data || []).forEach(function(x){ if(x.kcal_ajustement_status === 'pending') b++; if(seen[x.user_id]) return; seen[x.user_id] = 1; if(x.souhaite_en_parler && !x.parler_traite) b++; });
    var d = (res[2].data || []).filter(function(c){ return !c.published; }).length;
    CS_ADM.setBadge('nb-messages', att); CS_ADM.setBadge('nb-bilans', b); CS_ADM.setBadge('nb-maj', d);
  },
  setBadge: function(id, n){ var e = document.getElementById(id); if(e) e.textContent = n || ''; }
};
