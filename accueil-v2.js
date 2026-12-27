// Cap Santé — nouvel accueil (maquettes 1, 4 et 5) : en-tête nuit avec la
// montagne, raccourcis, thème clair ou sombre. Ne change aucun calcul.
(function(){
  var MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  var JOURS = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var MONTAGNE = '<svg viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'
    + '<circle cx="600" cy="48" r="50" fill="#e8935a" opacity=".10"/><circle cx="600" cy="48" r="28" fill="#e8935a" opacity=".12"/>'
    + '<circle cx="455" cy="38" r="1.3" fill="#f3efe6" opacity=".6"/><circle cx="725" cy="30" r="1.1" fill="#f3efe6" opacity=".5"/><circle cx="250" cy="52" r="1.2" fill="#f3efe6" opacity=".45"/><circle cx="980" cy="40" r="1.2" fill="#f3efe6" opacity=".45"/>'
    + '<path d="M0 160 L150 112 L260 128 L395 98 L465 105 L520 120 L600 44 L660 104 L700 88 L790 132 L900 104 L1030 126 L1200 96 L1200 160 Z" fill="#1f3a24"/>'
    + '<path d="M600 44 L623 81 L611 78 L600 91 L588 75 L577 85 Z" fill="#f3efe6" opacity=".9"/>'
    + '<path d="M0 160 L180 134 L320 148 L505 130 L605 150 L705 120 L860 146 L1010 128 L1200 144 L1200 160 Z" fill="#2d4f1c"/>'
    + '<path d="M490 160 C520 142 545 128 560 110 C573 94 587 79 600 61" fill="none" stroke="#e8935a" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>'
    + '<line x1="600" y1="61" x2="600" y2="30" stroke="#f3efe6" stroke-width="2"/><path d="M602 31 L621 37 L602 43 Z" fill="#e8935a"/>'
    + '<circle cx="555" cy="115" r="9" fill="#e8935a" opacity=".25"/><circle cx="555" cy="115" r="5" fill="#e8935a" stroke="#f3efe6" stroke-width="2"/></svg>';

  function prenom(){ var p = window.PROF; return (p && (p.prenom || p.first_name)) || ''; }
  function heroTexte(){
    var d = new Date(), h = d.getHours();
    var salut = h < 5 ? 'Bonsoir' : (h < 18 ? 'Bonjour' : 'Bonsoir');
    var el = document.getElementById('cs-hero');
    if(!el) return;
    el.querySelector('.cs-hero-date').textContent = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
    el.querySelector('h1').textContent = salut + (prenom() ? ' ' + prenom() : '');
  }
  function poserHero(){
    var pg = document.getElementById('pg-dashboard');
    if(!pg || document.getElementById('cs-hero')) return;
    var h = document.createElement('div'); h.className = 'cs-hero'; h.id = 'cs-hero';
    h.innerHTML = '<div class="cs-hero-date"></div><h1></h1>' + MONTAGNE;
    pg.insertBefore(h, pg.firstChild);
    heroTexte();
  }
  // Raccourcis : Mon plan, Recettes, Annonces (sortis de la barre du bas) et Faire mon bilan.
  function poserRaccourcis(){
    var ql = document.getElementById('quick-log');
    if(!ql || document.getElementById('cs-pills')) return;
    var p = document.createElement('div'); p.className = 'cs-pills'; p.id = 'cs-pills';
    p.innerHTML = '<button type="button" class="cs-pill" onclick="goPage(\'mealplan\')">Mon plan</button>'
      + '<a class="cs-pill" href="recette.html">Recettes</a>'
      + '<a class="cs-pill" href="annonces.html">Annonces<span class="cs-badge" id="annonces-badge" style="display:none"></span></a>'
      + '<button type="button" class="cs-pill accent" onclick="goPage(\'weekly\')">Faire mon bilan</button>';
    var after = ql.nextElementSibling && ql.nextElementSibling.classList.contains('ql-btn') ? ql.nextElementSibling : ql;
    after.parentNode.insertBefore(p, after.nextSibling);
  }
  // Journal : lien direct vers « Mon plan », qui n'a plus d'onglet à lui.
  function lienPlanJournal(){
    var pg = document.getElementById('pg-journal');
    if(!pg || document.getElementById('cs-journal-plan')) return;
    var t = pg.querySelector('.stitle');
    if(!t) return;
    var w = document.createElement('div'); w.id = 'cs-journal-plan';
    w.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px';
    t.parentNode.insertBefore(w, t); w.appendChild(t); t.style.marginBottom = '0';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cs-plan-link'; b.textContent = 'Mon plan';
    b.onclick = function(){ goPage('mealplan'); };
    w.appendChild(b);
  }
  // Logo : version claire sur l'en-tête nuit de l'accueil.
  function logo(home){
    var img = document.querySelector('.t-logo img');
    if(img) img.src = home ? 'logo-capsante.png?v=2' : 'logo-capsante-fonce.png?v=2';
  }
  function maj(p){
    var home = (p || 'dashboard') === 'dashboard';
    document.body.classList.toggle('cs-home', home);
    logo(home || document.documentElement.getAttribute('data-theme') === 'dark');
    if(p === 'mealplan'){ var j = document.getElementById('nav-journal'); if(j) j.classList.add('on'); }
    if(home) heroTexte();
  }

  // ── Thème : clair, sombre ou comme le téléphone ──
  function themeChoisi(){ try { return localStorage.getItem('cs_theme') || 'clair'; } catch(e){ return 'clair'; } }
  function appliquerTheme(){
    var t = themeChoisi(), sombre = t === 'sombre' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', sombre ? 'dark' : 'light');
    var m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content', sombre ? '#13241a' : '#2d4f1c');
    logo(document.body && document.body.classList.contains('cs-home') || sombre);
    document.querySelectorAll('.cs-theme button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-t') === t); b.setAttribute('aria-pressed', b.getAttribute('data-t') === t); });
  }
  function choisirTheme(t){ try { localStorage.setItem('cs_theme', t); } catch(e){} appliquerTheme(); }
  function poserReglageTheme(){
    var pg = document.getElementById('pg-profile');
    if(!pg || document.getElementById('cs-theme-card')) return;
    var c = document.createElement('div'); c.className = 'card mb-12'; c.id = 'cs-theme-card';
    c.innerHTML = '<div class="card-header"><span class="card-title">Apparence</span></div><div class="card-body"><div style="font-size:.8rem;color:var(--text2);line-height:1.45">Le mode sombre repose les yeux le soir.</div>'
      + '<div class="cs-theme" role="group" aria-label="Apparence"><button type="button" data-t="clair" onclick="CS_ACCUEIL.theme(\'clair\')">Clair</button><button type="button" data-t="sombre" onclick="CS_ACCUEIL.theme(\'sombre\')">Sombre</button><button type="button" data-t="auto" onclick="CS_ACCUEIL.theme(\'auto\')">Comme le téléphone</button></div></div>';
    var adv = Array.prototype.filter.call(pg.querySelectorAll('details, .card'), function(x){ return /r[ée]glages avanc/i.test(x.textContent.slice(0, 200)); })[0];
    if(adv) adv.parentNode.insertBefore(c, adv); else pg.appendChild(c);
    appliquerTheme();
  }

  appliquerTheme();
  if(window.matchMedia) try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', appliquerTheme); } catch(e){}

  function demarrer(){
    poserHero(); poserRaccourcis(); lienPlanJournal(); poserReglageTheme();
    var g = window.goPage;
    if(typeof g === 'function' && !g._csAccueil){
      var w = function(p){ var r = g.apply(this, arguments); maj(p); return r; };
      w._csAccueil = true; window.goPage = w;
    }
    var actif = document.querySelector('.page.on');
    maj(actif ? actif.id.replace('pg-', '') : 'dashboard');
    // Le prénom arrive avec le profil, un peu après l'ouverture.
    var n = 0, t = setInterval(function(){ n++; if(prenom() || n > 40){ heroTexte(); clearInterval(t); } }, 250);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
  window.CS_ACCUEIL = { theme: choisirTheme, maj: maj };
})();
