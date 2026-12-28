// RÉPÉTITION (28/12, lot 7 de la revue « musicien professionnel ») : « hors ligne, gros caractères, écran qui reste allumé, liste de concert ».
// Un écran à part, en LECTURE SEULE : il montre les morceaux tels qu'ils sont rangés dans la bibliothèque, sans jamais ouvrir ni modifier celui sur lequel on travaille. Passer d'un
// morceau à l'autre pendant un concert ne peut donc ni demander « enregistrer les modifications ? », ni rien abîmer. Le morceau ouvert, lui, se montre tel qu'il est à l'écran,
// modifications en cours comprises. Chargé avant script.js : rien ici ne s'exécute avant la construction de l'appli.
const CLE_CONCERTS = 'harmohubConcerts';                 // [{ id, nom, morceaux: [identifiants] }] : suivi par la synchro (synchro-harmohub.js), la liste faite à l'ordinateur est sur le téléphone
const CLE_CONCERT_ACTIF = 'harmohubConcertActif';        // celle qu'on a sous les yeux : propre à l'appareil
const CLE_REP_TAILLE = 'harmohubRepetitionTaille';       // la taille du texte dépend de l'écran et de la distance : propre à l'appareil
const CLE_REP_VUE = 'harmohubRepetitionVue';             // « accords » ou « paroles »
const REP_TAILLES = [18, 22, 27, 33, 40, 48, 58];        // en pixels, un cran = un cinquième de plus

function lireConcerts() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(CLE_CONCERTS)); } catch (e) { v = null; }
    return (Array.isArray(v) ? v : []).filter(l => l && l.id).map(l => ({ id: String(l.id), nom: String(l.nom || '').trim() || 'Concert', morceaux: (Array.isArray(l.morceaux) ? l.morceaux : []).map(String) }));
}

// Une ligne de paroles, mot par mot : chaque accord reste au-dessus de SA syllabe quand la ligne passe à la suivante, ce que des colonnes de texte ne savent pas faire en gros caractères.
function motsAvecAccords({ texte, accords }) {
    const mots = [], re = /\S+\s*|^\s+/g;
    let m;
    while ((m = re.exec(texte))) mots.push({ debut: m.index, texte: m[0], accords: [] });
    if (!mots.length) mots.push({ debut: 0, texte: '', accords: [] });
    accords.forEach(a => {
        const mot = mots.filter(x => x.debut <= a.colonne).pop() || mots[0];
        mot.accords.push(a);
    });
    return mots.map(mot => {
        const bouts = [];
        let pos = 0;
        mot.accords.forEach(a => {
            const ici = Math.min(mot.texte.length, Math.max(pos, a.colonne - mot.debut));
            if (ici > pos || (!bouts.length && ici > 0)) bouts.push({ accord: bouts.length ? bouts.pop().accord : '', texte: mot.texte.slice(pos, ici) });
            bouts.push({ accord: a.symbole, texte: '' });
            pos = ici;
        });
        if (bouts.length) bouts[bouts.length - 1].texte = mot.texte.slice(pos); else bouts.push({ accord: '', texte: mot.texte });
        return bouts;
    });
}

class Repetition {
    constructor(app) {
        this.app = app;
        this.ouvert = false;
        this.songId = null;
        this.verrou = null;          // l'écran tenu allumé
        this.ajout = false;          // le panneau de la liste montre-t-il toute la bibliothèque ?
        const $ = (id) => document.getElementById(id);
        this.el = $('repetition');
        if (!this.el) return;        // index.html en cache : mieux vaut un bouton sans effet qu'une appli qui ne démarre pas
        $('rep-fermer').onclick = () => this.fermer();
        $('rep-petit').onclick = () => this.changerTaille(-1);
        $('rep-grand').onclick = () => this.changerTaille(1);
        this.el.querySelectorAll('[data-rep-vue]').forEach(b => { b.onclick = () => { localStorage.setItem(CLE_REP_VUE, b.dataset.repVue); this.afficher(); }; });
        $('rep-precedent').onclick = () => this.changerMorceau(-1);
        $('rep-suivant').onclick = () => this.changerMorceau(1);
        $('rep-liste-btn').onclick = () => this.basculerListe();
        $('rep-liste').addEventListener('click', (e) => this.clicListe(e));
        $('rep-liste').addEventListener('change', (e) => this.saisieListe(e));
        // Le téléphone rend l'écran à sa mise en veille dès qu'on quitte la page : on le reprend au retour.
        document.addEventListener('visibilitychange', () => { if (this.ouvert && document.visibilityState === 'visible') this.tenirEcranAllume(); });
        window.addEventListener('resize', () => { if (this.ouvert) this.ajusterMesures(); });
        // Une liste changée ailleurs (autre onglet, synchro) se voit tout de suite.
        window.addEventListener('storage', (e) => { if (this.ouvert && (e.key === CLE_CONCERTS || e.key === 'harmohubSongs')) this.afficher(); });
        // Les touches passent ICI avant tout le reste : les raccourcis de la grille (Espace joue, Suppr efface…) ne doivent rien faire derrière cet écran. Une pédale Bluetooth envoie
        // les mêmes touches qu'un clavier : Page suivante, ou les flèches.
        window.addEventListener('keydown', (e) => this.touche(e), true);
    }

    // ---------- ouvrir, fermer ----------
    ouvrir() {
        if (!this.el || this.ouvert) return;
        this.app.stopAll();
        this.ouvert = true;
        this.ajout = false;
        this.songId = getCurrentSongId() || null;
        this.el.hidden = false;
        document.body.classList.add('repetition-ouverte');
        this.montrerListe(false);
        this.afficher();
        pieger(this.el, document.getElementById('tb-titre'));
        document.getElementById('rep-corps').focus({ preventScroll: true });
        this.tenirEcranAllume();
    }

    fermer() {
        if (!this.ouvert) return;
        this.ouvert = false;
        this.el.hidden = true;
        document.body.classList.remove('repetition-ouverte');
        liberer(this.el);
        if (this.verrou) { this.verrou.release().catch(() => { /* déjà rendu par le navigateur */ }); this.verrou = null; }
    }

    async tenirEcranAllume() {
        if (this.verrou && !this.verrou.released) return;
        try {
            if (!navigator.wakeLock) throw new Error('absent');
            const v = await navigator.wakeLock.request('screen');
            if (!this.ouvert) { v.release(); return; }        // refermé pendant la demande
            this.verrou = v;
        } catch (e) {
            if (this.ouvert && !this._prevenuEcran) { this._prevenuEcran = true; this.app.flashHint('Ce navigateur ne peut pas garder l\'écran allumé', 5000); }   // une fois suffit
        }
    }

    // ---------- le morceau ----------
    bibliotheque() { return loadSongs().filter(s => !estArchive(s)); }

    morceau(id) {
        if (id === (getCurrentSongId() || null)) return { ...this.app.instantaneTampon(), id, name: this.app.getCurrentSongName() };
        return this.bibliotheque().find(s => s.id === id) || null;
    }

    // Le morceau DANS L'ORDRE où on le joue : sa structure s'il en a une, sinon ses parties. Un refrain qui revient est réécrit en entier : on ne remonte pas la page en jouant.
    passages(song) {
        const parties = (song.sections || []).filter(p => p && Array.isArray(p.chords));
        const nom = (p) => (p.title && p.title.trim()) || `Partie ${parties.indexOf(p) + 1}`;
        if (!Array.isArray(song.structure)) return parties.filter(p => p.chords.length).map(p => ({ partie: p, nom: nom(p), fois: repeatCountOf(p), notes: [] }));
        return structureEffective(parties, song.structure).items
            .map(it => ({ it, partie: parties.find(p => p.sid === it.sid) })).filter(x => x.partie && x.partie.chords.length)
            .map(({ it, partie }) => ({ partie, nom: it.label || nom(partie), fois: it.rep, notes: it.notes.map(n => n.texte) }));
    }

    infos(song) {
        const ton = `${noteNameForPc(NOTES.indexOf(song.root || 'C'), useFlatsForKey(NOTES.indexOf(song.root || 'C'), song.mode || 'maj'))} ${MODE_LABELS[song.mode || 'maj'] || 'majeur'}`;
        return [ton, `${song.bpm || 120} BPM`, song.timeSig || '4/4', song.capo ? `Capo ${song.capo}` : ''].filter(Boolean).join(' · ');
    }

    mesuresHtml(partie, song) {
        const racine = NOTES.indexOf(song.root || 'C'), mode = song.mode || 'maj', bemols = useFlatsForKey(racine, mode);
        const temps = TIME_SIG_BEATS[partie.timeSig] || TIME_SIG_BEATS[song.timeSig] || 4, mesures = [];
        let courante = [], restant = temps;
        partie.chords.forEach(c => {
            let duree = beatsFromData(c), premier = true;
            while (duree > 1e-6) {
                const pris = Math.min(duree, restant);
                courante.push({ data: premier ? c : null, temps: pris });
                premier = false; duree -= pris; restant -= pris;
                if (restant <= 1e-6) { mesures.push(courante); courante = []; restant = temps; }
            }
        });
        if (courante.length) { courante.push({ vide: true, temps: restant }); mesures.push(courante); }
        const accord = (x, seul) => {
            if (x.vide) return `<span class="rep-accord" style="flex-grow:${x.temps}"></span>`;
            if (!x.data) return `<span class="rep-accord rep-tenu" style="flex-grow:${x.temps}" title="L'accord continue">${seul ? '%' : '–'}</span>`;   // « % » veut dire « même mesure » : jamais pour un bout de mesure
            const nom = chordSymbolForData(x.data, useFlatsForChordRoot(NOTES.indexOf(x.data.root), racine, mode, bemols));
            // Le guitariste lit la forme sous le nom réel, comme dans la grille : seulement si sa guitare est affichée.
            const forme = song.capo && this.app.showGuitarViz() ? this.app.formeCapo(x.data, { capo: song.capo, root: song.root, mode }) : '';
            return `<span class="rep-accord" style="flex-grow:${x.temps}"><b>${flatTight(escapeHtml(nom))}</b>${forme ? `<small>${flatTight(escapeHtml(forme))}</small>` : ''}</span>`;
        };
        return `<div class="rep-mesures">${mesures.map(m => `<div class="rep-mesure">${m.map(x => accord(x, m.length === 1)).join('')}</div>`).join('')}</div>`;
    }

    parolesHtml(lignes) {
        return `<div class="rep-paroles">${lignes.map(l => {
            const avec = l.accords.length > 0;
            const mots = motsAvecAccords(l).map(bouts => `<span class="rep-mot">${bouts.map(b => `<span class="rep-bout">${avec ? `<b>${flatTight(escapeHtml(b.accord)) || '&nbsp;'}</b>` : ''}<span>${escapeHtml(b.texte) || '&nbsp;'}</span></span>`).join('')}</span>`).join('');
            return `<p class="rep-ligne">${mots}</p>`;
        }).join('')}</div>`;
    }

    afficher() {
        const $ = (id) => document.getElementById(id);
        if (!this.morceau(this.songId)) this.songId = getCurrentSongId() || null;      // supprimé entre-temps
        const song = this.morceau(this.songId), passages = this.passages(song);
        const paroles = this.app.parolesParPartie(this.songId, song.sections || []);
        const aParoles = paroles.some(Boolean);
        const vue = aParoles && localStorage.getItem(CLE_REP_VUE) === 'paroles' ? 'paroles' : 'accords';
        $('rep-nom').textContent = song.name || 'Sans titre';
        $('rep-infos').textContent = this.infos(song);
        this.el.querySelectorAll('[data-rep-vue]').forEach(b => {
            const oui = b.dataset.repVue === vue;
            b.classList.toggle('active', oui); b.setAttribute('aria-pressed', String(oui));
            if (b.dataset.repVue === 'paroles') { b.disabled = !aParoles; b.title = aParoles ? '' : 'Ce morceau n\'a pas de paroles'; }
        });
        const corps = $('rep-corps');
        corps.innerHTML = passages.map(({ partie, nom, fois, notes }) => {
            const ecart = [partie.timeSig, partie.bpm ? `${partie.bpm} BPM` : ''].filter(Boolean).join(' · ');
            const texte = vue === 'paroles' ? paroles[song.sections.indexOf(partie)] : null;
            return `<section class="rep-partie"><h3><span>${escapeHtml(nom)}</span>${fois > 1 ? `<span class="rep-fois">×${fois}</span>` : ''}${ecart ? `<span class="rep-ecart">${ecart}</span>` : ''}</h3>`
                + notes.map(n => `<p class="rep-note">${escapeHtml(n)}</p>`).join('')
                + (texte ? this.parolesHtml(texte) : this.mesuresHtml(partie, song)) + '</section>';     // une partie sans paroles (intro, solo) garde ses accords
        }).join('') || '<p class="rep-vide">Aucun accord dans ce morceau</p>';
        this.ajusterMesures();
        this.afficherPied();
        if (!$('rep-liste').hidden) this.afficherListe();
    }

    // La synchro vient d'apporter quelque chose (une liste préparée ailleurs, un morceau corrigé). On ne touche à rien pendant que la liste est en train d'être renommée.
    recevoir() { if (this.ouvert && document.activeElement !== document.getElementById('rep-l-nom')) this.afficher(); }

    // Quatre mesures par ligne quand elles tiennent, sinon deux, sinon une : jamais trois, une grille se lit par deux. Un nom trop long pour sa mesure rapetisse, lui seul.
    ajusterMesures() {
        const corps = document.getElementById('rep-corps'), px = this.taille();
        corps.style.setProperty('--rep-px', px + 'px');
        const large = corps.clientWidth / (px * 4.6);
        corps.style.setProperty('--rep-colonnes', large >= 4 ? 4 : large >= 2 ? 2 : 1);
        const mesures = [...corps.querySelectorAll('.rep-mesure')];
        mesures.forEach(m => { m.style.fontSize = ''; });
        mesures.map(m => [m, m.clientWidth / m.scrollWidth]).forEach(([m, r]) => { if (r < 1) m.style.fontSize = `${Math.max(0.4, r * 0.97).toFixed(3)}em`; });
        document.getElementById('rep-petit').disabled = px <= REP_TAILLES[0];
        document.getElementById('rep-grand').disabled = px >= REP_TAILLES[REP_TAILLES.length - 1];
    }

    taille() {
        const v = Number(localStorage.getItem(CLE_REP_TAILLE));
        return REP_TAILLES.includes(v) ? v : (window.matchMedia('(min-width: 900px)').matches ? 40 : 27);
    }

    changerTaille(sens) {
        const v = REP_TAILLES[REP_TAILLES.indexOf(this.taille()) + sens];
        if (!v) return;
        // On garde sous les yeux la partie qu'on lisait : agrandir ne doit pas renvoyer trois lignes plus haut.
        const corps = document.getElementById('rep-corps'), haut = corps.getBoundingClientRect().top;
        const repere = [...corps.querySelectorAll('.rep-partie')].find(s => s.getBoundingClientRect().bottom > haut + 4);
        const avant = repere ? (haut - repere.getBoundingClientRect().top) / repere.offsetHeight : 0;
        localStorage.setItem(CLE_REP_TAILLE, String(v));
        this.ajusterMesures();
        if (repere) corps.scrollTop += repere.getBoundingClientRect().top - haut + avant * repere.offsetHeight;
    }

    // ---------- tourner les pages ----------
    touche(e) {
        if (!this.ouvert) return;
        e.stopPropagation();
        const listeOuverte = !document.getElementById('rep-liste').hidden;
        if (e.key === 'Escape') { e.preventDefault(); if (listeOuverte) { this.montrerListe(false); document.getElementById('rep-liste-btn').focus(); } else this.fermer(); return; }
        if (e.key === 'Tab') { if (this.el._piege) this.el._piege(e); return; }   // l'écoute de la fenêtre passe avant celle qui garde le focus ici
        if (e.ctrlKey || e.metaKey || e.altKey || (listeOuverte && e.target.closest && e.target.closest('#rep-liste'))) return;
        if (e.key === ' ' && e.target.closest && e.target.closest('button')) return;
        const sens = ['PageDown', 'ArrowRight', 'ArrowDown', ' '].includes(e.key) ? 1 : ['PageUp', 'ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0;
        if (sens) { e.preventDefault(); this.tourner(sens); }
    }

    // Une page à la fois, en gardant la dernière ligne sous les yeux ; au bout du morceau, le suivant de la liste.
    tourner(sens) {
        const corps = document.getElementById('rep-corps'), max = corps.scrollHeight - corps.clientHeight;
        const depart = this._cible != null ? this._cible : corps.scrollTop;               // deux appuis rapprochés comptent double, même pendant le défilement
        if (sens > 0 ? depart >= max - 4 : depart <= 4) { this.changerMorceau(sens, sens < 0); return; }
        const cible = Math.max(0, Math.min(max, depart + sens * Math.max(80, corps.clientHeight - this.taille() * 3)));
        this._cible = cible;
        clearTimeout(this._cibleFin);
        this._cibleFin = setTimeout(() => { this._cible = null; }, 600);
        corps.scrollTo({ top: cible, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    // ---------- la liste de concert ----------
    concert() { const l = lireConcerts(); return l.find(x => x.id === localStorage.getItem(CLE_CONCERT_ACTIF)) || l[0] || null; }
    // Les morceaux de la liste qui existent encore : un morceau supprimé ne laisse pas de trou.
    morceauxDuConcert(concert = this.concert()) { const b = this.bibliotheque(); return concert ? concert.morceaux.map(id => b.find(s => s.id === id)).filter(Boolean) : []; }

    changerMorceau(sens, parLaFin = false) {
        const l = this.morceauxDuConcert(), i = l.findIndex(s => s.id === this.songId), vers = i < 0 ? (sens > 0 ? l[0] : null) : l[i + sens];
        if (vers) this.montrer(vers.id, parLaFin);
    }

    montrer(id, parLaFin = false) {
        this.songId = id;
        this._cible = null;
        const corps = document.getElementById('rep-corps');
        this.afficher();
        corps.scrollTo({ top: parLaFin ? corps.scrollHeight : 0, behavior: 'auto' });   // revenir en arrière ramène à la fin du morceau d'avant
    }

    afficherPied() {
        const $ = (id) => document.getElementById(id), l = this.morceauxDuConcert(), i = l.findIndex(s => s.id === this.songId);
        $('rep-pied').hidden = !l.length;
        const poser = (b, s) => { b.disabled = !s; b.querySelector('span').textContent = s ? s.name : ''; };
        poser($('rep-precedent'), i > 0 ? l[i - 1] : null);
        poser($('rep-suivant'), l[i + 1] || null);                                       // hors de la liste, i vaut -1 : le suivant est le premier
        $('rep-rang').textContent = i < 0 ? `${l.length} morceau${l.length > 1 ? 'x' : ''}` : `${i + 1} / ${l.length}`;
    }

    basculerListe() { this.montrerListe(document.getElementById('rep-liste').hidden); }
    montrerListe(oui) {
        document.getElementById('rep-liste').hidden = !oui;
        const b = document.getElementById('rep-liste-btn');
        b.classList.toggle('active', oui); b.setAttribute('aria-expanded', String(oui));
        if (oui) { this.ajout = !this.morceauxDuConcert().length; this.afficherListe(); }   // une liste vide s'ouvre sur ce qu'il y a à y mettre
        if (this.ouvert) this.ajusterMesures();
    }

    afficherListe() {
        const $ = (id) => document.getElementById(id), listes = lireConcerts(), c = this.concert(), dedans = this.morceauxDuConcert(c);
        const choix = $('rep-l-choix');
        choix.innerHTML = listes.map(l => `<option value="${escapeHtml(l.id)}"${c && l.id === c.id ? ' selected' : ''}>${escapeHtml(l.nom)}</option>`).join('');
        choix.hidden = listes.length < 2;
        $('rep-l-nom').value = c ? c.nom : '';
        $('rep-l-nom').disabled = $('rep-l-supprimer').disabled = $('rep-l-nouvelle').disabled = !c;
        const ajouter = $('rep-l-ajouter');
        ajouter.classList.toggle('active', this.ajout); ajouter.setAttribute('aria-pressed', String(this.ajout));
        ajouter.textContent = this.ajout ? 'Terminé' : 'Ajouter des morceaux';
        const corps = $('rep-l-corps'), haut = corps.scrollTop;
        if (this.ajout) {
            const tous = this.bibliotheque().sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
            corps.innerHTML = tous.map(s => {
                const rang = c ? c.morceaux.indexOf(s.id) : -1;
                return `<button type="button" class="rep-l-ligne" role="checkbox" aria-checked="${rang >= 0}" data-rep-mettre="${escapeHtml(s.id)}"><span class="rep-l-rang">${rang >= 0 ? '✓' : ''}</span><span class="rep-l-titre">${escapeHtml(s.name)}</span><small>${escapeHtml(this.infos(s))}</small></button>`;
            }).join('') || '<p class="rep-vide">Aucun morceau enregistré</p>';
        } else {
            const fleche = (d) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
            corps.innerHTML = dedans.map((s, i) => `<div class="rep-l-rangee${s.id === this.songId ? ' actif' : ''}"><button type="button" class="rep-l-ligne" data-rep-voir="${escapeHtml(s.id)}"${s.id === this.songId ? ' aria-current="true"' : ''}><span class="rep-l-rang">${i + 1}</span><span class="rep-l-titre">${escapeHtml(s.name)}</span><small>${escapeHtml(this.infos(s))}</small></button>`
                + `<button type="button" class="icon-btn" data-rep-bouger="-1" data-id="${escapeHtml(s.id)}" title="Monter" aria-label="Monter ${escapeHtml(s.name)}"${i ? '' : ' disabled'}>${fleche('M12 19V5M5 12l7-7 7 7')}</button>`
                + `<button type="button" class="icon-btn" data-rep-bouger="1" data-id="${escapeHtml(s.id)}" title="Descendre" aria-label="Descendre ${escapeHtml(s.name)}"${i < dedans.length - 1 ? '' : ' disabled'}>${fleche('M12 5v14M5 12l7 7 7-7')}</button>`
                + `<button type="button" class="icon-btn" data-rep-retirer="${escapeHtml(s.id)}" title="Retirer de la liste" aria-label="Retirer ${escapeHtml(s.name)} de la liste">${fleche('M18 6 6 18M6 6l12 12')}</button></div>`).join('')
                || '<p class="rep-vide">Liste vide</p>';
        }
        corps.scrollTop = haut;
    }

    ecrire(listes, actif) {
        localStorage.setItem(CLE_CONCERTS, JSON.stringify(listes));
        if (actif) localStorage.setItem(CLE_CONCERT_ACTIF, actif);
        this.afficherListe();
        this.afficherPied();
    }

    // Change la liste affichée. La première naît avec le premier morceau qu'on y met : pas de « créer une liste » à comprendre d'abord.
    modifier(fn) {
        const listes = lireConcerts(), c = this.concert();
        let l = c && listes.find(x => x.id === c.id);
        if (!l) { l = { id: 'c' + Date.now().toString(36), nom: 'Concert', morceaux: [] }; listes.push(l); }
        const existe = new Set(this.bibliotheque().map(s => s.id));
        l.morceaux = l.morceaux.filter(id => existe.has(id));                          // les morceaux supprimés sortent de la liste à la première retouche
        fn(l);
        this.ecrire(listes, l.id);
    }

    clicListe(e) {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.repVoir) { this.montrer(d.repVoir); if (!window.matchMedia('(min-width: 900px)').matches) this.montrerListe(false); }   // au téléphone, la liste couvre le morceau : elle s'efface
        else if (d.repMettre) { this.modifier(l => { const i = l.morceaux.indexOf(d.repMettre); if (i < 0) l.morceaux.push(d.repMettre); else l.morceaux.splice(i, 1); }); this.refocus(`[data-rep-mettre="${CSS.escape(d.repMettre)}"]`); }
        else if (d.repRetirer) this.modifier(l => { l.morceaux = l.morceaux.filter(id => id !== d.repRetirer); });
        else if (d.repBouger) {
            this.modifier(l => { const i = l.morceaux.indexOf(d.id), v = i + Number(d.repBouger); if (l.morceaux[v] != null) [l.morceaux[i], l.morceaux[v]] = [l.morceaux[v], l.morceaux[i]]; });
            this.refocus(`[data-rep-bouger="${d.repBouger}"][data-id="${CSS.escape(d.id)}"]`);
        }
        else if (b.id === 'rep-l-ajouter') { this.ajout = !this.ajout; this.afficherListe(); }
        else if (b.id === 'rep-l-fermer') this.montrerListe(false);
        else if (b.id === 'rep-l-nouvelle') { const l = { id: 'c' + Date.now().toString(36), nom: `Concert ${lireConcerts().length + 1}`, morceaux: [] }; this.ajout = true; this.ecrire([...lireConcerts(), l], l.id); const n = document.getElementById('rep-l-nom'); n.focus(); n.select(); }
        else if (b.id === 'rep-l-supprimer') {
            // Tout de suite, avec « Annuler », comme une partie de la grille : une question à chaque fois finit par ne plus être lue.
            const avant = lireConcerts(), c = this.concert();
            if (!c) return;
            this.ecrire(avant.filter(l => l.id !== c.id), null);
            this.app.flashHint(`Liste « ${c.nom} » supprimée`, 8000, { libelle: 'Annuler', fait: () => { if (this.ouvert) this.ecrire(avant, c.id); else localStorage.setItem(CLE_CONCERTS, JSON.stringify(avant)); } });
        }
    }
    // La ligne vient d'être redessinée sous le doigt ou le clavier : le bouton qu'on venait d'utiliser garde le focus.
    refocus(selecteur) { const b = document.querySelector('#rep-l-corps ' + selecteur); if (b && !b.disabled) b.focus({ preventScroll: true }); }

    saisieListe(e) {
        if (e.target.id === 'rep-l-choix') { localStorage.setItem(CLE_CONCERT_ACTIF, e.target.value); this.ajout = false; this.afficherListe(); this.afficherPied(); }
        else if (e.target.id === 'rep-l-nom') this.modifier(l => { l.nom = e.target.value.trim() || l.nom; });
    }
}

// HORS LIGNE (sw.js) : « l'appli ne s'ouvre pas sans réseau, ce qui est risqué en répétition ». Une fois la page chargée, on demande au gardien d'en garder une copie complète.
// Seulement sur le site publié : en local et dans les tests, une copie gardée masquerait le fichier qu'on vient de modifier (la clé ci-dessous l'allume pour les tests qui la visent).
function preparerHorsLigne() {
    if (!('serviceWorker' in navigator)) return;
    let force = false;
    try { force = localStorage.getItem('harmohubHorsLigneTest') === '1'; } catch (e) { force = false; }
    if (location.protocol !== 'https:' && !force) return;
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { if (r.active) r.active.postMessage('garder'); })
        .catch(e => console.error('Copie hors ligne impossible :', e));
}
if (document.readyState === 'complete') preparerHorsLigne(); else window.addEventListener('load', preparerHorsLigne);
