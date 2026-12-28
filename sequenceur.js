// =====================================================================================================================================
// LE SÉQUENCEUR (refonte du séquenceur, point D, premier sous-lot — cahier `docs/refonte-sequenceur.md`, sections 3 et 3 bis ; maquette v17,
// planche A v26). Écrit de zéro, dessiné d'un seul bloc : « très compliqué à utiliser, beaucoup de problèmes d'affichage » (l'utilisateur, 11/11)
// → UN séquenceur, UNE LIGNE PAR VOIX (basse, voix 2, voix 3, aiguë) et non une ligne par demi-ton, HUIT CROCHES par mesure, pas de zoom, pas de
// loupe, pas de « Étendre » : toute la partie tient à l'écran. L'ancien séquenceur (renderSequencer, #seq-dock-panel) reste en place jusqu'à la
// bascule (cahier, section 5) ; les deux écrivent le MÊME motif enregistré dans l'accord (arpPattern), lu par la lecture de toujours.
//
// Le modèle de stockage ne change pas : un motif est une liste de cases de DOUBLE-croche (SEQ_STEPS_PER_BEAT = 4 par temps) avec des liaisons.
// Ce module le lit et l'écrit à la CROCHE (2 cases) : une croche k allumée pour la voix v = cases 2k et 2k+1 ; deux croches voisines « soudées »
// = une seule note tenue (la case 2k est alors liée à la précédente). Une croche posée à côté d'une autre s'y soude (« une note tenue = une barre
// continue », maquette) ; les soudures qu'on ne touche pas sont gardées telles quelles, pour ne pas changer le son d'un accord ancien qui répète
// ses attaques (un « Noire maintenu » reste quatre attaques).
//
// Il dépend des globales de script.js (Chord, loadProgressionSections, saveProgressionSections, parseSeqPattern, serializeSeqPattern,
// beatsFromData, octaveFromData, midiToDisplayName, ROLE_COLOR, SEQ_STEPS_PER_BEAT…) et de l'appli (window.app), lues au moment de l'appel : l'ordre
// de chargement des deux fichiers n'importe donc pas.
// =====================================================================================================================================
(function () {
    'use strict';

    // Les MOTIFS FOURNIS, écrits PAR POSITION (basse, voix 2, voix 3, aiguë) et non par note (cahier : « un motif est écrit par position »), sur
    // huit croches. Ceux de la maquette v17, à l'identique. « Le premier temps n'est pas plus appuyé que les autres » : tout en « normal ».
    const TOUT = [0, 1, 2, 3, 4, 5, 6, 7];
    const MOTIFS = [
        { id: 'plaque', nom: 'Plaqué', v: [TOUT, TOUT, TOUT, TOUT] },
        { id: 'monte', nom: 'Arpège ↑', v: [TOUT, [1, 5], [2, 6], [3, 7]] },
        { id: 'descend', nom: 'Arpège ↓', v: [TOUT, [3, 7], [2, 6], [1, 5]] },
        { id: 'pompe', nom: 'Pompe', v: [[0, 1, 4, 5], [2, 6], [2, 6], [2, 6]] },
        { id: 'ballade', nom: 'Ballade', v: [TOUT, [1, 4, 7], [2, 5], [0, 3, 6]] },
        { id: 'main', nom: 'À la main', v: [[], [], [], []] },
    ];
    const MOTIF_PAR_ID = Object.fromEntries(MOTIFS.map(m => [m.id, m]));

    // DEUXIÈME SOUS-LOT : les FORMES de l'utilisateur et les RETOUCHES des motifs fournis (synchro-formes.js, au compte). Un motif, quel qu'il soit,
    // a la même forme : { id, nom, v: croches des quatre positions, s: soudures (null = croches voisines soudées), n: intensités (null = tout normal) }.
    // Une retouche se pose PAR-DESSUS le motif fourni (« l'original n'est jamais perdu » : MOTIFS ne change pas, « Rétablir l'original » la retire).
    const magasin = () => (typeof window !== 'undefined' && window.FormesSequenceur) ? window.FormesSequenceur : null;
    function motifParId(id) {
        if (!id) return null;
        const f = magasin();
        const base = MOTIF_PAR_ID[id];
        if (base) {
            const r = id !== 'main' && f ? f.retouche(id) : null;
            return r ? { id, nom: r.nom || base.nom, v: r.v, s: r.s, n: r.n, fourni: true, retouche: true }
                     : { id, nom: base.nom, v: base.v, s: null, n: null, fourni: true, retouche: false };
        }
        const x = f ? f.lire(id) : null;
        return x && x.type === 'forme' ? { id, nom: x.nom, v: x.v, s: x.s, n: x.n, fourni: false, forme: true } : null;
    }
    const formesUtilisateur = () => { const f = magasin(); return f ? f.formes() : []; };
    // La vignette d'un rythme : quatre lignes de huit croches, dessinées comme le séquenceur (croches voisines soudées en barre).
    // Les voix que garde un rythme sur une TRIADE : [milieu, aiguë] parmi les quatre positions du motif (la troisième se tait).
    const TRIADES = { monte: [1, 2], descend: [2, 3], ballade: [1, 3] };
    // `triade` : la vignette montre ce que l'accord choisi jouera vraiment (trois lignes, la quatrième vide) ; sinon le modèle à quatre voix.
    function vignetteHtml(m, triade) {
        const p = [], T = triade ? TRIADES[m.id] : null;
        for (let pos = 3; pos >= 0; pos--) {
            const x = positionDe(m, T ? [0, T[0], T[1]][pos] ?? 99 : pos, 8);
            for (let k = 0; k < 8; k++) {
                const lit = x.ks.has(k), av = lit && x.sd.has(k), ap = lit && x.sd.has(k + 1);
                p.push(`<span class="${lit ? 'lit' : ''}${av ? ' g' : ''}${ap ? ' d' : ''}"></span>`);
            }
        }
        return p.join('');
    }

    // Trois niveaux seulement (maquette : « normal → fort → doux → enlevée »). « Normal » = pas de réglage propre : la note suit l'intensité de
    // l'accord (data.intensity) ; doux et fort reprennent les valeurs des cinq niveaux de l'appli (NIVEAUX_INTENSITE : Doux 55, Fort 90).
    const NIVEAU_VALEUR = { doux: 55, fort: 90 };
    const CYCLE_INTENSITE = { normal: 'fort', fort: 'doux', doux: null };

    // 14/11, L1 (« Proposé ») : la ligne passe de 30 à 26 px par défaut, et la croche a sa propre largeur — 34 px au plus par défaut, entre 14 (une mesure = 112 px)
    // et 90 px (poignée de largeur, double-clic = 34). Les deux se retiennent par appareil.
    const LIGNE_MIN = 14, LIGNE_MAX = 48, LIGNE_DEFAUT = 26;   // hauteur des LIGNES (Paramètres › Affichage : de 22 à 48 px, 26 par défaut)
    const CROCHE_MIN = 14, CROCHE_MAX = 90, CROCHE_DEFAUT = 34;
    const LARGEUR_POIGNEE = 18;                                // la piste de la poignée de largeur, juste après la dernière croche
    const CLE_CROCHE = 'harmohubSequenceurCroche';
    const CLE_LIGNE = 'harmohubSequenceurLigne', CLE_LIGNE_CHOISIE = 'harmohubSequenceurLigneChoisie';   // la seconde : « c'est moi qui l'ai réglée », même à 26 px
    const CLE_OUVERT = 'harmohubSequenceurOuvert';
    const CLE_PORTEE = 'harmohubSequenceurPortee';
    const CLE_CONTENU = 'harmohubSequenceurContenu';   // ce qu'écrivent les barres : 'rien', 'notes' ou 'degres'
    const CLE_PARTIE = 'harmohubSequenceurPartieEntiere';   // '1' : toute la partie d'un coup au lieu de la ligne de la grille (ordinateur)
    const CLE_REGLE = 'harmohubSequenceurRegle';       // '0' : règle des temps masquée
    const CLE_AUTO = 'harmohubSequenceurAuto';         // '1' : hauteur des barres adaptée au nombre de lignes
    const CLE_NOMS_RYTHMES = 'harmohubNomsRythmes';    // '1' / '0' : noms des rythmes dans la barre ; sans réglage, oui au-dessus de 1340 px
    const CROCHE_MAX_ROUE = 60;
    const DEGRES = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'];
    const CLE_MASQUES = 'harmohubRythmesMasques';   // les rythmes FOURNIS masqués de la barre (clic droit › Masquer), par appareil
    const CLE_VUE = 'harmohubSequenceurVue';   // 'voix' (une ligne par voix) ou 'notes' (« Toutes les notes » : une ligne par hauteur utilisée)
    const NOMS_LIBRES = NOTES_SQ();            // C, C#, D… : les noms proposés par la bande « Note libre » (maquette v17)
    function NOTES_SQ() { return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']; }
    const midiDe = (note, octave) => NOMS_LIBRES.indexOf(note) + 12 * (octave + 1);
    const noteDe = (midi) => ({ note: NOMS_LIBRES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1 });
    // « Renommer directement » (l'utilisateur, 16/11) : un nom tapé (C, C#4, Db3, eb, B♭2…) devient une hauteur MIDI ; sans octave, celle de `octaveParDefaut`. Null si ce n'est pas une note (ou hors C1-C8).
    function lireNomNote(texte, octaveParDefaut) {
        const m = /^\s*([A-Ga-g])\s*([#♯b♭]?)\s*(-?\d{1,2})?\s*$/.exec(texte || '');
        if (!m) return null;
        const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()];
        const alt = (m[2] === '#' || m[2] === '♯') ? 1 : ((m[2] === 'b' || m[2] === '♭') ? -1 : 0);
        const midi = 12 * ((m[3] != null ? parseInt(m[3], 10) : octaveParDefaut) + 1) + base + alt;
        return midi >= 24 && midi <= 108 ? midi : null;
    }
    const APPUI_LONG_MS = 380; // l'appui long au doigt : menu de la note
    const SEUIL_DOIGT = 10;    // un doigt qui bouge de moins de 10 px TOUCHE ; au-delà il glisse (24/12 : un toucher qui tremblait de 9 px était perdu)
    const DOUBLE_TOUCHER_MS = 450;
    // VUE PIANO (L6bis, 15/11) : de vraies lignes de demi-tons sur une fenêtre BORNÉE autour des notes de la partie — de 5 demi-tons sous la plus grave à une octave au-dessus de la plus aiguë, jamais
    // hors de C2-C7 — et douze lignes visibles au départ (le reste défile dans la grille). « Je ne peux pas tâtonner pour trouver une note aiguë qui n'est pas encore jouée ailleurs » (l'utilisateur).
    const PIANO_MIN = 24, PIANO_MAX = 108, PIANO_SOUS = 5, PIANO_AU_DESSUS = 12, VISIBLES_PIANO = 12;
    // À l'ouverture, la vue Piano montre TOUTES les notes de la partie (essai du 23/12, EF-13 : les basses de F et de C étaient sous la douzième ligne, sans un signe) : des lignes plus
    // fines d'abord, puis plus de lignes, jusqu'à un plafond de la fenêtre : C3 à G4, l'étendue d'accords de septième, tient à 900 px de haut.
    // 27/12 : « sur Garageband, les lignes sont plus petites ». De 14 à 20 px (elles faisaient 18 à 26), et la part de la fenêtre qu'on vise baisse d'autant (0,4 avant) : on voit autant de
    // notes, la place gagnée va à la grille d'accords. Le plafond reste à 47 % : il ne sert qu'aux parties très étendues, dont on voit alors plus de notes qu'avant dans la même place.
    const LIGNE_PIANO_MIN = 14, LIGNE_PIANO_MAX = 20, PART_PIANO = 0.324, PART_PIANO_MAX = 0.47;
    const CLE_OCT_HAUT = 'harmohubSequenceurOctavesHaut', CLE_OCT_BAS = 'harmohubSequenceurOctavesBas';   // octaves de marge de la vue Piano : au-dessus (1 au départ), en dessous (0 : cinq demi-tons)
    const GRILLE_AVEC_BANDE = 190; // idem quand l'éditeur de schéma est ouvert : une rangée d'accords et le cadre « Ajouter section » restent entiers
    const GRILLE_MIN = 40; // ce que la poignée laisse au moins à la grille au-dessus (l'en-tête de partie reste lisible)

    const cle = (v, k) => v + ':' + k;
    const lireLocal = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; /* stockage refusé : réglage par défaut */ } };
    const ecrireLocal = (k, val) => { try { localStorage.setItem(k, val); } catch (e) { /* stockage plein ou refusé : vaut pour la session */ } };
    const borner = (x, a, b) => Math.max(a, Math.min(b, x));

    // ---------------------------------------------------------------------------------------------------------------------------------
    // MODÈLE (fonctions pures, exposées pour les bancs dans window.SequenceurHarmo)
    // ---------------------------------------------------------------------------------------------------------------------------------

    function chordDe(data) {
        return new Chord(data.root, data.quality, beatsFromData(data), data.inversion, data.drop, octaveFromData(data), data.bass, data.guitarLock, data.extraNotes);
    }

    // Les voix d'un accord, dans l'ordre STABLE du stockage (getSeqVoices : corps de l'accord, puis notes libres, puis basse différente), et leur
    // rangement du plus grave au plus aigu « d'après les notes réellement jouées (renversement, octave, drop compris) » (cahier, section 3).
    function voixDe(data) {
        const chord = chordDe(data);
        const voix = chord.getSeqVoices().map((x, i) => ({ index: i, midi: x.midi, role: x.role, degre: x.degree }));
        const corps = chord.getIntervals().length;
        const libres = (data.extraNotes || []).length;
        const basse = chord.bass ? corps + libres : null; // chord.bass et non data.bass : un « N.C. » n'a pas de basse, même si l'accord d'avant en avait une
        voix.forEach(x => { x.libre = x.index >= corps && x.index < corps + libres; x.basse = x.index === basse; });
        const positions = voix.filter(x => !x.libre).sort((a, b) => a.midi - b.midi || a.index - b.index).map(x => x.index);
        const indexLibres = voix.filter(x => x.libre).map(x => x.index);
        return { chord, voix, corps, positions, libres: indexLibres, basse, croches: chord.beats * SEQ_STEPS_PER_BEAT / 2 };
    }

    // Niveau d'une attaque : réglage propre à la voix (intensiteVoix, écrit par ce séquenceur), sinon l'ancien réglage par case (intensityPerStep,
    // mode studio d'avant), sinon « normal ».
    function niveauDeValeur(val) {
        if (val == null || isNaN(val)) return 'normal';
        if (val < 65) return 'doux';
        if (val >= 83) return 'fort';
        return 'normal';
    }

    // Lit le motif JOUÉ de l'accord (resolveSeqPatternForData : le motif-type de son style s'il n'a jamais été retouché) à la croche.
    // `app` : l'appli qui construit le séquenceur (window.app n'existe pas encore pendant sa construction, où le séquenceur peut déjà se dessiner).
    function lireAccord(data, app = window.app) {
        const info = voixDe(data);
        const { pattern, tie } = app.resolveSeqPatternForData(info.chord, data);
        const on = new Set(), soude = new Set(), niveaux = new Map();
        const iv = data.intensiteVoix || {}, ips = data.intensityPerStep || {};
        for (const x of info.voix) {
            const v = x.index;
            for (let k = 0; k < info.croches; k++) {
                const a = 2 * k, b = a + 1;
                const pa = (pattern[a] || []).includes(v), pb = (pattern[b] || []).includes(v);
                if (!pa && !pb) continue;
                on.add(cle(v, k));
                // Soudée à la précédente : la croche commence par une case LIÉE (ou, sans attaque sur sa première moitié, par sa seconde moitié liée).
                const lieeA = pa && (tie[a] || []).includes(v);
                const lieeB = !pa && pb && (tie[b] || []).includes(v);
                if (k > 0 && on.has(cle(v, k - 1)) && (lieeA || lieeB)) soude.add(cle(v, k));
            }
            for (let k = 0; k < info.croches; k++) {
                if (!on.has(cle(v, k)) || soude.has(cle(v, k))) continue;
                const pas = (pattern[2 * k] || []).includes(v) ? 2 * k : 2 * k + 1;
                const val = iv[cle(v, pas)] != null ? iv[cle(v, pas)] : ips[pas];
                const n = niveauDeValeur(val);
                if (n !== 'normal') niveaux.set(cle(v, k), n);
            }
        }
        return { info, on, soude, niveaux, motif: motifActuel(data) };
    }

    // Le motif que l'accord suit : celui qu'on lui a appliqué (data.motifSeq), « Plaqué » pour un accord jamais retouché qui se joue tenu (le
    // réglage d'origine de tout accord), « À la main » pour le reste.
    // Une forme supprimée (ici ou sur un autre appareil) n'existe plus : l'accord qui la suivait passe « À la main » en gardant ses notes (cahier,
    // section 4 : « les accords qui la suivaient passent À la main ») — sans réécrire aucun morceau.
    function motifActuel(data) {
        if (data.motifSeq && motifParId(data.motifSeq)) return data.motifSeq;
        if (!data.seqEdited && (data.playStyle || 'held') === 'held') return 'plaque';
        return 'main';
    }

    // Écrit l'état lu (et retouché) dans l'accord : arpPattern + seqEdited, intensiteVoix (l'ancien réglage par case est repris dedans puis vidé,
    // pour qu'une seule source dise l'intensité d'une note).
    function ecrireAccord(data, etat) {
        const { info, on, soude, niveaux } = etat;
        const steps = info.croches * 2;
        const pattern = Array.from({ length: steps }, () => []);
        const tie = Array.from({ length: steps }, () => []);
        const iv = {};
        for (const x of info.voix) {
            const v = x.index;
            for (let k = 0; k < info.croches; k++) {
                if (!on.has(cle(v, k))) continue;
                pattern[2 * k].push(v); pattern[2 * k + 1].push(v);
                tie[2 * k + 1].push(v);
                if (soude.has(cle(v, k))) tie[2 * k].push(v);
                else if (niveaux.has(cle(v, k))) iv[cle(v, 2 * k)] = NIVEAU_VALEUR[niveaux.get(cle(v, k))];
            }
        }
        data.arpPattern = serializeSeqPattern(pattern, tie);
        data.seqEdited = true;
        data.intensiteVoix = iv;
        data.intensityPerStep = {};
    }

    // UN ACCORD DONT LES VOIX CHANGENT HORS DE L'ÉDITEUR (la fenêtre d'accord : une basse arrive, un autre type ; la retape du nom) GARDE SON RYTHME. Retour de l'utilisateur : « l'ajout de la
    // basse (C) n'a pas été comprise par l'appli : pas de C mis à la basse » — le motif stocké (arpPattern) ne connaissait pas la voix neuve, qui restait muette. Un motif NOMMÉ (data.motifSeq,
    // jamais retouché à la main) est réappliqué aux nouvelles voix (la basse prend le rythme de la basse du motif, comme à l'application d'un motif) ; un rythme « À la main » garde ses
    // notes et la basse neuve reprend celui de la voix la plus grave du corps de l'accord. Un accord au motif-type jamais retouché n'a rien à faire : son motif suit tout seul ses voix.
    // `avant` : l'accord tel qu'il était (copie), `data` : tel qu'il vient d'être écrit (modifié en place). Rend vrai s'il a réécrit le rythme.
    function resynchroniser(avant, data, app = window.app) {
        const a = voixDe(avant), n = voixDe(data);
        if (a.voix.length === n.voix.length && (a.basse == null) === (n.basse == null)) return false;
        if (!data.seqEdited && (data.playStyle || 'held') !== 'arpeggio') return false;
        const etat = lireAccord(data, app);
        const m = data.motifSeq ? motifParId(data.motifSeq) : null;
        if (m) { ecrireAccord(data, etatAvecMotif(etat, m)); return true; }
        // Un « N.C. » ouvert au séquenceur y a écrit un rythme vide : l'accord qui le remplace repart du rythme ordinaire, sinon il resterait muet.
        if (!a.voix.length && !etat.on.size) { data.seqEdited = false; return true; }
        const v = etat.info.basse;
        if (v == null) return false;
        for (let k = 0; k < etat.info.croches; k++) if (etat.on.has(cle(v, k))) return false; // une basse qui sonne déjà (rythme déjà écrit pour elle) : rien à faire
        const ref = etat.info.positions.find(x => x !== v);
        if (ref == null) return false;
        for (let k = 0; k < etat.info.croches; k++) {
            const c = cle(ref, k);
            if (!etat.on.has(c)) continue;
            etat.on.add(cle(v, k));
            if (etat.soude.has(c)) etat.soude.add(cle(v, k));
            if (etat.niveaux.has(c)) etat.niveaux.set(cle(v, k), etat.niveaux.get(c));
        }
        ecrireAccord(data, etat);
        return true;
    }

    // Les croches d'une position du motif sur toute la durée de l'accord : le motif fait une mesure de 4/4 (8 croches), il se répète au-delà et
    // s'arrête où l'accord s'arrête (une mesure de 3/4 en garde les six premières).
    // Une POSITION du motif sur la durée de l'accord : ses croches (ks), celles qui sont soudées à la précédente (sd : une note tenue) et les niveaux
    // de ses attaques (nv). Motif fourni : croches voisines soudées, tout en « normal ». Forme ou retouche : soudures et intensités enregistrées
    // (« la forme garde les croches ET leurs intensités »). La croche 0 soudée = soudée à la croche 7 de la mesure d'avant (le motif qui se répète).
    function positionDe(motif, p, croches) {
        const liste = motif.v[p] || [], s = motif.s ? (motif.s[p] || []) : null, n = motif.n ? (motif.n[p] || {}) : null;
        const ks = new Set(), sd = new Set(), nv = new Map();
        for (let k = 0; k < croches; k++) if (liste.includes(k % 8)) ks.add(k);
        ks.forEach(k => {
            if (k > 0 && ks.has(k - 1) && (!s || s.includes(k % 8))) sd.add(k);
            else if (n && n[k % 8]) nv.set(k, n[k % 8]);
        });
        return { ks, sd, nv };
    }
    // Deux positions fondues en une voix (accord de moins de quatre sons) : leurs croches s'ajoutent ; une croche reste soudée seulement si elle
    // l'est partout où elle sonne (une attaque d'une des deux voix se réentend).
    function unionPositions(...P) {
        const ks = new Set(), sd = new Set(), nv = new Map();
        P.forEach(x => x.ks.forEach(k => ks.add(k)));
        ks.forEach(k => {
            const ou = P.filter(x => x.ks.has(k));
            if (ks.has(k - 1) && ou.every(x => x.sd.has(k))) sd.add(k);
            else { const a = ou.find(x => x.nv.has(k)); if (a) nv.set(k, a.nv.get(k)); }
        });
        return { ks, sd, nv };
    }
    const copiePosition = (x) => ({ ks: new Set(x.ks), sd: new Set(x.sd), nv: new Map(x.nv) });
    const memesCroches = (a, b) => a.size === b.size && [...a].every(k => b.has(k));

    // APPLIQUER UN MOTIF À UN ACCORD (cahier, « Accords de 3, 5 ou 6 notes » et « Renversements, basses différentes ») : renvoie, pour chaque
    // voix (hors notes libres, qu'un motif ne touche jamais), l'ensemble de ses croches.
    //  - 4 voix : une position chacune, de la plus grave à la plus aiguë ;
    //  - moins de voix : on garde toujours la basse et l'aiguë, les voix du milieu en trop « se fondent dans la voisine » (leurs croches s'ajoutent) ;
    //  - plus de voix (9e, 11e, 13e) : les voix en plus prennent le rythme COMMUN des voix au-dessus de la basse s'il existe (Plaqué, Pompe), sinon
    //    celui de la basse (Arpège) — règle confirmée le 11/11 (« Ok ça me va ») ; basse muette → la voix la plus proche en hauteur ;
    //  - une basse différente (C_E) est la voix la plus grave : elle prend le rythme de la basse, et le corps de l'accord se range au-dessus comme
    //    un accord sans elle.
    // Rend, pour chaque voix, une position { ks, sd, nv } (voir positionDe). La règle des notes en plus compare les croches seules (« sans tenir
    // compte des intensités ») ; la note en plus prend ensuite les intensités de la voix qu'elle suit.
    function motifSurVoix(motif, info) {
        const P = [0, 1, 2, 3].map(p => positionDe(motif, p, info.croches)); // [basse, voix 2, voix 3, aiguë]
        const out = new Map();
        let ordre = info.positions.slice();
        if (info.basse != null) {
            out.set(info.basse, copiePosition(P[0]));
            ordre = ordre.filter(i => i !== info.basse);
        }
        const n = ordre.length;
        if (n === 0) return out;
        if (n === 1) { out.set(ordre[0], unionPositions(...P)); return out; }
        if (n === 2) { out.set(ordre[0], unionPositions(P[0], P[1])); out.set(ordre[1], unionPositions(P[2], P[3])); return out; }
        if (n === 3) {
            // Les ARPÈGES et la BALLADE d'une triade (essais du 20/11, ES-08 puis EB-07 : « A C C E » puis « A C E C », qui ne montait pas) : un motif écrit pour QUATRE voix perd
            // celle qu'une triade n'a pas, et la note qu'il laisse libre se tait (la basse tenue sonne). Montant : la tierce puis la quinte, deux fois par mesure ; descendant : la quinte puis la
            // tierce ; Ballade : la quinte, la tierce, un silence. Les autres rythmes (plaqué, pompe) gardent la fusion des deux voix du milieu.
            const TRIADE = TRIADES[motif.id];
            if (TRIADE) { out.set(ordre[0], copiePosition(P[0])); out.set(ordre[1], copiePosition(P[TRIADE[0]])); out.set(ordre[2], copiePosition(P[TRIADE[1]])); return out; }
            out.set(ordre[0], copiePosition(P[0])); out.set(ordre[1], unionPositions(P[1], P[2])); out.set(ordre[2], copiePosition(P[3])); return out;
        }
        out.set(ordre[0], copiePosition(P[0])); out.set(ordre[1], copiePosition(P[1])); out.set(ordre[n - 2], copiePosition(P[2])); out.set(ordre[n - 1], copiePosition(P[3]));
        if (n > 4) {
            const hautCommun = memesCroches(P[1].ks, P[2].ks) && memesCroches(P[2].ks, P[3].ks);
            for (let j = 2; j < n - 2; j++) {
                let r;
                if (hautCommun) r = P[1];
                else if (P[0].ks.size > 0) r = P[0];
                else r = (j - 1 <= (n - 2) - j) ? P[1] : P[2]; // basse muette : la voix la plus proche (voix 2 en dessous, voix 3 au-dessus)
                out.set(ordre[j], copiePosition(r));
            }
        }
        return out;
    }

    // ENREGISTRER LA FORME (cahier, barre d'outils, point 3) : le rythme de l'accord choisi PAR POSITION, sur une mesure de huit croches — l'inverse
    // de motifSurVoix, pour qu'une forme prise sur un accord de trois sons se rejoue à l'identique sur lui (et par position sur les autres). Une basse
    // différente n'est pas une position : elle joue la basse du motif, c'est la voix juste au-dessus qui la dit. Les notes libres n'en font pas partie
    // (une forme a quatre voix).
    function formeDepuisEtat(etat) {
        const { info } = etat;
        let ordre = info.positions.filter(v => v !== info.basse);
        if (!ordre.length) ordre = info.positions.slice();
        const n = ordre.length;
        const source = n >= 4 ? [ordre[0], ordre[1], ordre[n - 2], ordre[n - 1]]
                     : n === 3 ? [ordre[0], ordre[1], ordre[1], ordre[2]]
                     : n === 2 ? [ordre[0], ordre[0], ordre[1], ordre[1]]
                     : n === 1 ? [ordre[0], ordre[0], ordre[0], ordre[0]] : [null, null, null, null];
        const v = [], s = [], niv = [];
        source.forEach((voix, p) => {
            v[p] = []; s[p] = []; niv[p] = {};
            if (voix == null) return;
            for (let k = 0; k < Math.min(8, info.croches); k++) {
                const c = cle(voix, k);
                if (!etat.on.has(c)) continue;
                v[p].push(k);
                if (etat.soude.has(c)) s[p].push(k);
                else if (etat.niveaux.has(c)) niv[p][k] = etat.niveaux.get(c);
            }
            // La croche 0 soudée à la mesure d'avant : l'accord tient sa note d'une mesure à l'autre.
            if (info.croches > 8 && etat.soude.has(cle(voix, 8)) && v[p].includes(0) && v[p].includes(7)) s[p].push(0);
        });
        return { v, s, n: niv };
    }

    // État d'un accord une fois le motif appliqué : les voix de l'accord prennent le motif (croches voisines soudées : une note tenue), niveaux
    // remis à « normal » ; les notes libres gardent leurs croches, leurs soudures et leurs niveaux.
    function etatAvecMotif(etat, motif) {
        const { info } = etat;
        const on = new Set(), soude = new Set(), niveaux = new Map();
        info.libres.forEach(v => {
            for (let k = 0; k < info.croches; k++) {
                const c = cle(v, k);
                if (etat.on.has(c)) on.add(c);
                if (etat.soude.has(c)) soude.add(c);
                if (etat.niveaux.has(c)) niveaux.set(c, etat.niveaux.get(c));
            }
        });
        motifSurVoix(motif, info).forEach((x, v) => {
            x.ks.forEach(k => {
                on.add(cle(v, k));
                if (x.sd.has(k)) soude.add(cle(v, k));
                else if (x.nv.has(k)) niveaux.set(cle(v, k), x.nv.get(k));
            });
        });
        return { info, on, soude, niveaux };
    }

    // ---- Notes libres (cahier, barre d'outils, point 5) ----------------------------------------------------------------------------------------
    // Une note libre est une LIGNE de la partie (« une ligne en pointillés sur tous les accords ») : la partie la retient (sec.notesLibres), et un
    // accord ne la porte dans ses notes (data.extraNotes) que lorsqu'on y pose une croche — une note libre sans croche n'est pas une voix fantôme
    // de l'accord (comptée dans ses diagrammes, sa pastille « voicing personnalisé »). Ajouter ou retirer une note libre décale l'index des voix qui
    // la suivent (la basse différente est rangée après elles, voir getSeqVoices) : l'état est donc RENUMÉROTÉ, jamais réécrit à la main.
    function renumeroter(etat, info2, f) {
        const on = new Set(), soude = new Set(), niveaux = new Map();
        const map = (c) => { const [v, k] = c.split(':').map(Number); const w = f(v); return w == null ? null : cle(w, k); };
        etat.on.forEach(c => { const d = map(c); if (d) on.add(d); });
        etat.soude.forEach(c => { const d = map(c); if (d) soude.add(d); });
        etat.niveaux.forEach((n, c) => { const d = map(c); if (d) niveaux.set(d, n); });
        return { info: info2, on, soude, niveaux };
    }
    // `m` : { etat, extraNotes } d'un accord en cours d'écriture ; `data` : l'accord (pour ses autres réglages). Rend l'index de la nouvelle voix.
    function ajouterLibre(m, data, midi) {
        const extra = (m.extraNotes || []).concat([noteDe(midi)]);
        const info2 = voixDe({ ...data, extraNotes: extra });
        const ancienne = m.etat.info.basse;
        m.etat = renumeroter(m.etat, info2, v => (ancienne != null && v === ancienne) ? info2.basse : v);
        m.extraNotes = extra;
        return info2.libres[info2.libres.length - 1];
    }
    function retirerLibre(m, data, v) {
        const corps = m.etat.info.corps, j = v - corps;
        const extra = (m.extraNotes || []).filter((_, i) => i !== j);
        const info2 = voixDe({ ...data, extraNotes: extra });
        m.etat = renumeroter(m.etat, info2, w => w < v ? w : (w === v ? null : w - 1));
        m.extraNotes = extra;
    }
    // La voix d'un accord à une hauteur donnée : une voix de l'accord d'abord, une note libre ensuite (vue « Toutes les notes ») ; `libre` : parmi
    // les notes libres seulement (vue Voix).
    function voixALaHauteur(info, midi, libre) {
        const ok = (x) => x.midi === midi && (libre ? x.libre : true);
        const corps = info.voix.find(x => ok(x) && !x.libre);
        if (corps && !libre) return corps.index;
        const l = info.voix.find(x => ok(x) && x.libre);
        return l ? l.index : null;
    }

    // Allumer / éteindre une croche en gardant le reste.
    // RETOUR DE L'UTILISATEUR (12/11, séquenceur du téléphone) : « 2 notes créées côte à côte = une note longue de 2 temps au lieu de 2 temps staccato. 2 notes
    // consécutives ne doivent pas constituer une note tenue » — une croche posée reste donc une attaque À PART, même collée à une autre. Une note tenue se fait
    // exprès : en peignant d'un trait (le glissé à la souris, l'appui long puis le glissé au doigt, voir peindre), ou par « Prolonger » au clic droit.
    // « Il est difficile de supprimer une note longue : elle se scinde en plusieurs notes au lieu de se supprimer complètement » — enlever UNE croche d'une note
    // longue enlève la note ENTIÈRE ; pour la scinder on le demande (« clic droit / Scinder la note », voir scinderNote).
    function poserCroche(etat, v, k, allumer) {
        const c = cle(v, k);
        if (allumer) {
            if (etat.on.has(c)) return false;
            etat.on.add(c);
            etat.soude.delete(c); etat.niveaux.delete(c);
            return true;
        }
        if (!etat.on.has(c)) return false;
        const [d, f] = bornesBarre(etat, v, k);
        for (let j = d; j <= f; j++) { const x = cle(v, j); etat.on.delete(x); etat.soude.delete(x); etat.niveaux.delete(x); }
        return true;
    }

    // Enlever UNE croche d'une note tenue en coupant la barre en deux (l'ancien geste) : réservé à l'éditeur de schéma d'un motif (clic droit sur une vignette),
    // petite grille de 4 × 8 sans menu où « Plaqué » est fait de longues barres qu'on raccourcit croche par croche.
    function couperCroche(etat, v, k) {
        const c = cle(v, k), apres = cle(v, k + 1);
        if (!etat.on.has(c)) return false;
        const niveauBarre = niveauDe(etat, v, k);
        etat.on.delete(c); etat.soude.delete(c); etat.niveaux.delete(c);
        if (etat.soude.has(apres)) { etat.soude.delete(apres); if (niveauBarre !== 'normal') etat.niveaux.set(apres, niveauBarre); }
        return true;
    }

    // Les croches de la note qui contient k : de son attaque à sa dernière croche soudée (une note seule : [k, k]).
    function bornesBarre(etat, v, k) {
        let d = k, f = k;
        while (d > 0 && etat.on.has(cle(v, d - 1)) && etat.soude.has(cle(v, d))) d--;
        while (etat.on.has(cle(v, f + 1)) && etat.soude.has(cle(v, f + 1))) f++;
        return [d, f];
    }

    // Soude la croche k à la précédente (la note devient tenue) : la croche de droite ne porte plus de niveau propre, c'est l'attaque de la barre qui le porte.
    function souder(etat, v, k) {
        if (!etat.on.has(cle(v, k)) || !etat.on.has(cle(v, k - 1))) return false;
        etat.soude.add(cle(v, k)); etat.niveaux.delete(cle(v, k));
        return true;
    }

    // « Scinder la note » : la croche k devient l'attaque d'une nouvelle note, qui garde le niveau de la barre dont elle sort. Impossible sur une attaque.
    function scinderNote(etat, v, k) {
        if (!etat.on.has(cle(v, k)) || !etat.soude.has(cle(v, k))) return false;
        const niveau = niveauDe(etat, v, k);
        etat.soude.delete(cle(v, k));
        if (niveau !== 'normal') etat.niveaux.set(cle(v, k), niveau);
        return true;
    }

    // « Prolonger » : la note qui contient k tient une croche de plus, si la place est libre et dans la mesure montrée.
    function prolongerNote(etat, v, k, croches) {
        const f = bornesBarre(etat, v, k)[1];
        if (!etat.on.has(cle(v, k)) || f + 1 >= croches || etat.on.has(cle(v, f + 1))) return false;
        etat.on.add(cle(v, f + 1)); etat.soude.add(cle(v, f + 1)); etat.niveaux.delete(cle(v, f + 1));
        return true;
    }

    // ÉTIRER / RACCOURCIR UNE NOTE AUX POIGNÉES (13/11 : « ajoute des poignées à droite et à gauche des notes pour pouvoir les étirer ou les raccourcir. On l'avait mis
    // en place pour HarmoHub »). `fixe` est une croche de la note qui ne bougera pas (son attaque quand on tire la poignée de DROITE, sa dernière croche quand on tire
    // celle de GAUCHE) ; `k` est la croche sous le pointeur, qui devient le nouveau bout. Une note garde au moins UNE croche, et ne passe jamais sur sa voisine : elle
    // s'arrête contre elle (rien n'est écrasé en silence). Le niveau d'intensité est porté par l'attaque : il la suit quand c'est le bord gauche qui bouge.
    function etirerNote(etat, v, fixe, cote, k, croches) {
        if (!etat.on.has(cle(v, fixe))) return false;
        const [d, f] = bornesBarre(etat, v, fixe);
        let nd = d, nf = f;
        if (cote === 'd') {
            let haut = croches - 1;
            for (let j = f + 1; j < croches; j++) if (etat.on.has(cle(v, j))) { haut = j - 1; break; }
            nf = borner(k, d, haut);
        } else {
            let bas = 0;
            for (let j = d - 1; j >= 0; j--) if (etat.on.has(cle(v, j))) { bas = j + 1; break; }
            nd = borner(k, bas, f);
        }
        if (nd === d && nf === f) return false;
        const niveau = niveauDe(etat, v, d);
        for (let j = d; j <= f; j++) { const x = cle(v, j); etat.on.delete(x); etat.soude.delete(x); etat.niveaux.delete(x); }
        for (let j = nd; j <= nf; j++) { const x = cle(v, j); etat.on.add(x); if (j > nd) etat.soude.add(x); }
        if (niveau !== 'normal') etat.niveaux.set(cle(v, nd), niveau);
        return true;
    }

    // Jusqu'où une poignée peut aller (même règle que etirerNote : une note ne passe ni sur la suivante de sa voix ni hors de l'accord) : [plus petite, plus grande] croche de SON bord.
    function limitesEtirement(etat, v, fixe, cote, croches) {
        const [d, f] = bornesBarre(etat, v, fixe);
        if (cote === 'd') {
            let haut = croches - 1;
            for (let j = f + 1; j < croches; j++) if (etat.on.has(cle(v, j))) { haut = j - 1; break; }
            return [d, haut];
        }
        let bas = 0;
        for (let j = d - 1; j >= 0; j--) if (etat.on.has(cle(v, j))) { bas = j + 1; break; }
        return [bas, f];
    }

    // LA DERNIÈRE NOTE ÉCRITE GAGNE (essai du 23/12, EF-03) : fait la place des croches a à b de la voix v. Une note commencée avant est raccourcie jusque-là ; une note commencée dedans
    // garde ce qui dépasse à droite, ou disparaît si elle est toute recouverte.
    function faireLaPlace(etat, v, a, b) {
        for (let j = a; j <= b; j++) {
            if (!etat.on.has(cle(v, j))) continue;
            const [d, f] = bornesBarre(etat, v, j);
            const niveau = etat.niveaux.get(cle(v, d));
            if (d < a) { retirerCroches(etat, v, a, f); continue; }
            retirerCroches(etat, v, d, Math.min(f, b));
            if (f > b) { etat.soude.delete(cle(v, b + 1)); if (niveau) etat.niveaux.set(cle(v, b + 1), niveau); }
        }
    }

    // Efface une note ENTIÈRE (de la croche d à la croche f de la voix v) : ses croches, leurs soudures et son niveau.
    function retirerCroches(etat, v, d, f) {
        for (let j = d; j <= f; j++) { const x = cle(v, j); etat.on.delete(x); etat.soude.delete(x); etat.niveaux.delete(x); }
    }

    // Début de la barre qui contient la croche k, et son niveau (il est porté par l'attaque).
    function debutBarre(etat, v, k) {
        let d = k;
        while (d > 0 && etat.soude.has(cle(v, d))) d--;
        return d;
    }
    function niveauDe(etat, v, k) {
        return etat.niveaux.get(cle(v, debutBarre(etat, v, k))) || 'normal';
    }

    // ---------------------------------------------------------------------------------------------------------------------------------
    // LE COMPOSANT
    // ---------------------------------------------------------------------------------------------------------------------------------

    class Sequenceur {
        constructor(app) {
            this.app = app;
            this.racine = document.getElementById('sequenceur');
            this.grille = document.getElementById('sq-grille');
            // TÉLÉPHONE (troisième sous-lot de D) : le même nœud est DÉPLACÉ dans le panneau d'accord, onglet « Rythme » (placerTelephone), jamais
            // dupliqué — mêmes adresses, mêmes écouteurs, comme la carte Accord dans « Réglages du son ». On retient sa place pour l'y remettre.
            this._origine = this.racine ? { parent: this.racine.parentElement, suivant: this.racine.nextSibling } : null;
            this._telVisible = false;
            this.bouton = document.getElementById('vue-sequenceur');
            this.repere = document.getElementById('sq-tete');   // la fine barre verte de la tête de lecture (ordinateur)
            this.presse = null;          // rythme copié : { de: nom, voix: [ [croches], ... ] par position, niveaux }
            this.portee = lireLocal(CLE_PORTEE) === 'accord' ? 'accord' : 'partie';
            const h = parseInt(lireLocal(CLE_LIGNE), 10);
            this.ligne = borner(isNaN(h) ? LIGNE_DEFAUT : h, LIGNE_MIN, LIGNE_MAX);
            const w = parseInt(lireLocal(CLE_CROCHE), 10);
            this.croche = borner(isNaN(w) ? CROCHE_DEFAUT : w, CROCHE_MIN, CROCHE_MAX);
            // Nombre de lignes montrées (« je préfère pouvoir voir plus de notes ») : 0 = toutes. Les barres gardent leur hauteur ; la poignée du haut change ce nombre.
            this._visibles = 0;
            this._plein = false;   // L9a : le séquenceur couvre toute la page sous la barre du haut (body.sequenceur-plein)
            this._visParVue = { voix: 0, notes: 0 };   // le nombre de lignes visibles se retient PAR VUE (douze lignes de piano ne doivent pas écraser les quatre voix)
            const contenu = lireLocal(CLE_CONTENU);
            this.contenu = contenu === 'rien' || contenu === 'degres' ? contenu : 'notes';
            const oh = parseInt(lireLocal(CLE_OCT_HAUT), 10), ob = parseInt(lireLocal(CLE_OCT_BAS), 10);
            this.octHaut = borner(isNaN(oh) ? 1 : oh, 0, 3);
            this.octBas = borner(isNaN(ob) ? 0 : ob, 0, 3);
            this.regle = lireLocal(CLE_REGLE) !== '0';
            this.partieEntiere = lireLocal(CLE_PARTIE) === '1';
            this.auto = lireLocal(CLE_AUTO) === '1';
            this._ligneChoisie = this.ligne !== LIGNE_DEFAUT || lireLocal(CLE_LIGNE_CHOISIE) === '1';   // une hauteur de barres réglée par l'utilisateur n'est jamais rabaissée par la vue Piano
            this._besoinPiano = VISIBLES_PIANO; this._cleBesoin = null;   // le nombre de lignes qu'il faut pour voir toutes les notes de la partie
            this.longueur = 1;   // la longueur (en croches) que pose un simple clic : celle de la dernière note tracée ou étirée (EF-07). Vaut pour la session.
            // La ligne de la grille montrée (L1c) : { s, i } = la partie et l'accord où l'on était. Sans accord choisi, le séquenceur y reste (ou suit la lecture) au lieu de
            // sauter au premier accord ; `_montres` = les accords de cette ligne, `_s` / `_i` la partie et l'accord réglés (posés par rafraichir).
            // LA SÉLECTION DE NOTES (L2) : { c, k, midi } par note — l'accord, la croche d'attaque et la hauteur (pas un numéro de ligne : poser une note libre en ajoute une et
            // décale les lignes). Elle ne vaut que pour la ligne montrée (`_selCle`) et se vide dès qu'on en change.
            this.sel = [];
            this._selCle = null;
            this._vise = null;
            this._viseActive = null;   // la partie active au moment où `_vise` a été posée : si elle change (monter, supprimer, ajouter une partie), la ligne visée est périmée
            this._montres = [];
            this._tete = null;
            this._geste = null;
            this.vue = lireLocal(CLE_VUE) === 'notes' ? 'notes' : 'voix';
            this.schema = null;          // le schéma en cours de retouche (clic droit sur une vignette), voir ouvrirSchema
            this.libre = { ouvert: false, note: 'C', octave: 4 };   // la bande « Note libre » (maquette : « Ajouter C4 »)
            if (!this.racine || !this.grille) return;
            this.brancher();
            // Une forme enregistrée, retouchée ou supprimée — ici, dans un autre onglet ou sur un autre appareil : les vignettes et le motif suivi changent.
            const f = magasin();
            if (f) f.surChangement(() => this.rafraichir());
        }

        estOrdinateur() { return window.matchMedia('(min-width: 900px)').matches; }
        estOuvert() { return !!this.racine && !this.racine.hidden; }
        // Au téléphone, dans le panneau d'accord : on ne montre que l'accord du panneau (maquette `Telephone.dc.html` : huit croches, une ligne par voix).
        modeTel() { return !this.estOrdinateur() && !!this.racine && !!this.racine.closest('#pa-rythme'); }
        // Au téléphone, le séquenceur occupe tout l'écran entre la barre du haut et la barre de lecture (12/11 : « sur portable, il serait peut-être plus simple de
        // l'afficher en plein écran ») : « Toute la partie » y montre tous les accords, qu'on fait défiler de côté, « Cet accord » le seul accord du panneau.
        // L7c (14/11, « sur tablette, mettre au minimum 2 mesures dans le séquenceur ») : sous 900 px le panneau d'accord montre PLUSIEURS mesures, celles de la LIGNE de la grille de l'accord
        // choisi, par pages de N — N = mesures qui tiennent avec la croche tactile de 30 px : ⌊(largeur du panneau − 56) / 240⌋ (240 = 8 croches de 30 px ; 56 = colonne des notes et marge).
        // Mesuré : 390 px → 1, 600 px → 2, 820 px → 3. Un seul accord n'est donc montré que si N vaut 1 (et que la portée est « Cet accord »).
        nbMesuresTel() {
            const p = document.getElementById('pa-rythme');
            const l = p && p.clientWidth > 0 ? p.clientWidth : window.innerWidth - 24;
            return Math.max(1, Math.floor((l - 56) / 240));
        }
        uneSeule() { return this.modeTel() && this.portee === 'accord' && this.nbMesuresTel() < 2; }
        // À l'ordinateur tout agit sur l'accord choisi (L3, 14/11 : plus de choix de portée) ; le choix « Toute la partie | Cet accord » n'existe plus que pour le téléphone (L7).
        porteeEffective() { return this.estOrdinateur() ? 'accord' : this.portee; }
        // Mode « Dessiner » : sur un écran tactile LARGE seulement, il empêche la grille de défiler sous le doigt. Au téléphone il a disparu le 24/12 : de côté le doigt dessine toujours,
        // de haut en bas il défile toujours (voir surAppui) ; un mode à allumer, dont l'explication n'était que dans une infobulle, faisait se tromper de geste.
        basculerDessin(oui) { this.dessin = oui === undefined ? !this.dessin : !!oui; this.majDessin(); }
        majDessin() {
            const b = document.getElementById('sq-dessin');
            if (b) {
                b.setAttribute('aria-pressed', String(!!this.dessin));
                b.title = this.dessin ? 'Dessiner allumé : le doigt peint d\'un trait une note tenue et la grille ne défile plus. Cliquer pour revenir au défilement' : 'Dessiner éteint : le doigt fait défiler, un toucher pose ou enlève une note. Cliquer pour peindre d\'un trait une note tenue';
            }
            if (this.racine) this.racine.classList.toggle('sq-dessin', !!this.dessin);
        }

        // Ouvert ou fermé : retenu par l'appareil À L'ORDINATEUR. Au téléphone, le séquenceur n'existe que dans le panneau d'accord (onglet
        // « Rythme ») : le bouton « Séquenceur » du panneau Lecture ouvre ce panneau sur l'onglet (app.ouvrirRythmeTelephone), sans toucher au réglage
        // de l'ordinateur.
        voulu() { return lireLocal(CLE_OUVERT) === '1'; }
        basculer(ouvrir) {
            if (!this.estOrdinateur()) {
                // APRÈS le clic qui nous appelle : il remonte encore jusqu'au document, où la fermeture « au clic à côté » (this._popups) refermerait
                // aussitôt le panneau qu'on vient d'ouvrir (le bouton n'est pas dans le panneau). Constaté au premier essai : le panneau ne s'ouvrait pas.
                const voulu = ouvrir == null ? !this._telVisible : !!ouvrir;
                if (this.app.ouvrirRythmeTelephone) setTimeout(() => this.app.ouvrirRythmeTelephone(voulu), 0);
                return;
            }
            const o = ouvrir == null ? !this.voulu() : !!ouvrir;
            ecrireLocal(CLE_OUVERT, o ? '1' : '0');
            this.synchroniser();
        }

        // Appelé par le panneau d'accord du téléphone : onglet « Rythme » ouvert (le séquenceur y vient) ou quitté (il retourne à sa place, au-dessus du
        // tiroir, où l'ordinateur le retrouve si l'écran s'élargit).
        placerTelephone(oui) {
            if (!this.racine || !this._origine) return;
            const hote = document.getElementById('pa-rythme');
            this._telVisible = !!(oui && hote);
            if (this._telVisible) {
                if (this.racine.parentElement !== hote) hote.appendChild(this.racine);
            } else if (this.racine.parentElement !== this._origine.parent) {
                const o = this._origine;
                o.parent.insertBefore(this.racine, o.suivant && o.suivant.parentNode === o.parent ? o.suivant : null);
            }
            this.synchroniser();
            // L'onglet vient de s'afficher : sa grille n'avait pas de mise en page au premier dessin (offsetLeft à 0), on la replace sur l'accord du panneau.
            if (this._telVisible) requestAnimationFrame(() => { this._vuAccord = null; this.rafraichir(); });
        }

        synchroniser() {
            if (!this.racine) return;
            const montrer = this.estOrdinateur() ? (this.voulu() && !this._telVisible) : this._telVisible;
            this.racine.hidden = !montrer;
            if (!montrer) { this.poserPlein(false); this.majTrait(); }   // fermé : la grille est de retour, et plus de trait sous la ligne dans la grille
            if (this.bouton) {
                this.bouton.setAttribute('aria-pressed', String(montrer));
                this.bouton.classList.toggle('active', montrer);
            }
            if (montrer) this.rafraichir();
        }

        // Partie et accord montrés : la partie de l'accord choisi (ou la partie active), l'accord choisi, sinon le premier.
        cible() {
            const sections = loadProgressionSections();
            const s = borner(this.app.activeSection || 0, 0, Math.max(0, sections.length - 1));
            const sec = sections[s];
            const accords = (sec && sec.chords) || [];
            let i = this.app.selectedIndex;
            if (i == null && this.app.editingIndex != null) i = this.app.editingIndex;
            // Au téléphone, l'accord du panneau (‹ › le changent) : c'est lui qu'on règle.
            const z = this.app._bulle;
            if (this.modeTel() && z && z.telephone && sections[z.section] && sections[z.section].chords[z.index]) {
                const sz = sections[z.section];
                return { sections, s: z.section, sec: sz, accords: sz.chords, i: z.index };
            }
            // L1c (14/11, « je ne veux pas de séquenceur inerte ») : sans accord choisi, il reste sur la ligne où il était, au lieu de retomber sur le premier accord de la partie.
            if (i == null && this._vise && !this.modeTel() && this._viseActive === (this.app.activeSection || 0)) {
                const sv = sections[this._vise.s];
                if (sv && sv.chords[this._vise.i]) return { sections, s: this._vise.s, sec: sv, accords: sv.chords, i: this._vise.i };
            }
            if (i == null || i >= accords.length) i = accords.length ? 0 : null;
            return { sections, s, sec, accords, i };
        }

        // ---- Rendu ----------------------------------------------------------------------------------------------------------------
        rafraichir() {
            if (!this.estOuvert()) return;
            const { sec, accords, s, i } = this.cible();
            this._s = s; this._i = i;
            if (!this.modeTel()) { this._vise = i != null ? { s, i } : null; this._viseActive = this.app.activeSection || 0; }
            this.poserLigne();
            this.majBarreOutils(accords, i);
            if (!sec || accords.length === 0) {
                this.grille.innerHTML = '<p class="sq-vide">Ajoute un accord à la partie pour régler son rythme ici.</p>';
                this._htmlPose = null;
                this._etats = [];
                this._montres = [];
                this.limiterHauteur();
                this.majLigne();
                this.majTrait();
                return;
            }
            const etats = accords.map(d => lireAccord(d, this.app));
            this._etats = etats;
            // Une partie qui n'a que des « N.C. » n'a aucune voix : trois lignes vides, pour qu'il reste une grille où poser une note libre.
            const nPos = Math.max(...etats.map(e => e.info.positions.length)) || 3;
            // Les notes libres de la partie, PAR HAUTEUR : celles qu'elle retient (ajoutées par la bande « Note libre ») et celles que ses accords
            // portent déjà (posées avec l'ancien séquenceur). Une ligne par hauteur, la même sur tous les accords.
            const midisLibres = new Set();
            (sec.notesLibres || []).forEach(x => { const m = midiDe(x.note, x.octave); if (!isNaN(m)) midisLibres.add(m); });
            etats.forEach(e => e.info.libres.forEach(v => midisLibres.add(e.info.voix[v].midi)));
            const lignes = [];
            if (this.vue === 'notes') {
                // « TOUTES LES NOTES » (planche 2) : seulement les hauteurs utilisées par la partie (jamais 60 lignes), de la plus aiguë à la plus grave.
                const toutes = new Set(midisLibres);
                etats.forEach(e => e.info.voix.forEach(x => toutes.add(x.midi)));
                const utilisees = [...toutes].sort((a, b) => b - a);
                if (this.pianoLarge()) {
                    // VUE PIANO (L6bis) : TOUS les demi-tons de la fenêtre, de l'aigu au grave ; les lignes que la partie utilise sont repérées (`utilisee`), les autres sont libres pour tâtonner.
                    if (!utilisees.length) utilisees.push(67, 60); // que des « N.C. » : la fenêtre se pose autour du do du milieu
                    const haut = Math.max(utilisees[0], Math.min(PIANO_MAX, utilisees[0] + 12 * this.octHaut));
                    const bas = Math.min(utilisees[utilisees.length - 1], Math.max(PIANO_MIN, utilisees[utilisees.length - 1] - PIANO_SOUS - 12 * this.octBas));
                    for (let m = haut; m >= bas; m--) lignes.push({ type: 'hauteur', midi: m, utilisee: toutes.has(m) });
                } else utilisees.forEach(midi => lignes.push({ type: 'hauteur', midi }));
            } else {
                // Lignes de haut en bas : notes libres (en pointillés), puis les voix de l'aiguë à la basse. Un accord plus pauvre que le plus riche de
                // la partie laisse ses lignes du haut vides (cahier : « vides, sans hachures »).
                // L9d (16/11, « lorsque j'ajoute une note, elle doit se mettre au bon endroit dans le piano : là elle reste en haut, même si c'est une note grave ») : les notes libres
                // s'intercalent entre les voix À LEUR HAUTEUR, d'après l'accord de référence (le choisi, sinon le premier) dont les noms sont écrits à gauche ; au-dessus de sa voix la plus
                // aiguë elles restent tout en haut, en dessous de la basse tout en bas. Les voix gardent leur ordre (une ligne par voix : le rang, pas la hauteur, pour les autres accords).
                const ref = etats[i != null ? i : 0];
                const hauteurVoix = (p) => { const v = ref.info.positions[p]; return v != null && ref.info.voix[v] ? ref.info.voix[v].midi : null; };
                const libresHaut = [...midisLibres].sort((a, b) => b - a);
                const reels = [];
                for (let p = nPos - 1; p >= 0; p--) { const h = hauteurVoix(p); if (h != null) reels.push(h); }
                const hMax = reels.length ? Math.max(...reels) : Infinity;
                const dessus = libresHaut.filter(m => m > hMax), reste = libresHaut.filter(m => m <= hMax);
                dessus.forEach(midi => lignes.push({ type: 'libre', midi }));
                for (let p = nPos - 1; p >= 0; p--) {
                    const h = hauteurVoix(p);
                    if (h != null) while (reste.length && reste[0] > h) lignes.push({ type: 'libre', midi: reste.shift() });
                    lignes.push({ type: 'voix', p });
                }
                reste.forEach(midi => lignes.push({ type: 'libre', midi }));
            }
            this._lignes = lignes;
            const voixLigne = (e, L) => L.type === 'voix' ? (e.info.positions[L.p] != null ? e.info.positions[L.p] : null)
                                                      : voixALaHauteur(e.info, L.midi, L.type === 'libre');
            this._voixLigne = voixLigne;

            const bpb = this.app.beatsPerBar(loadProgressionSections()[this._s]);
            const flats = (d) => this.app.useFlatsForRoot(d.root);
            // Une voix de l'accord s'écrit d'après son DEGRÉ, comme au clavier du bas (27/12 : F7♭9 = « E♭ G♭ », le séquenceur disait « D# F# » à côté) ; une note étrangère garde l'orthographe générale.
            const nomNote = (e, v, d) => { const x = e.info.voix[v]; return x ? spellChordTone(NOTES.indexOf(d.root), flats(d), x.degre, x.midi) : ''; };
            const rgb = (role) => {
                const hex = (ROLE_COLOR[role] || ROLE_COLOR.neutral).replace('#', '');
                return [0, 2, 4].map(o => parseInt(hex.substr(o, 2), 16)).join(',');
            };

            // Colonnes : étiquettes (46 px), un petit jour (10 px), puis les croches de chaque accord, un trait de 4 px entre deux accords.
            // (On compte les PISTES une à une : un « repeat(8, …) » en vaut huit.)
            // Au téléphone : l'accord du panneau seul (les autres sont à un ‹ › de là). Les index restent ceux de la partie (data-c, écriture).
            // À l'ordinateur (L1c) : les accords de LA LIGNE de la grille où se trouve l'accord choisi, comme elle est dessinée (au nombre de mesures de la Vue) ; au téléphone
            // l'accord du panneau seul, ou toute la partie qui défile de côté — rien n'y change.
            const montres = this.uneSeule() && i != null ? [i] : this.ligneMontree(s, i, accords);
            this._montres = montres;
            this.mesurerBesoinPiano(etats, `${s}|${montres.join()}`);
            const colDebut = [];
            const crochesParAccord = [];
            let piste = 3;
            montres.forEach((c, n) => {
                // L'écart entre deux accords est nul (14/11, « les mesures se touchent ») : le trait de début de mesure suffit à les séparer.
                colDebut[c] = piste; // indexé par l'accord (au téléphone, un seul est montré : l'index n'est pas le rang)
                crochesParAccord.push(etats[c].info.croches);
                piste += etats[c].info.croches;
            });
            // La poignée de largeur est une piste de la grille elle-même, juste après la dernière croche : elle suit les croches quand on les élargit et ne demande aucun calcul
            // de position. Ordinateur seulement (au téléphone la croche reste à 30 px au moins et la grille défile de côté).
            const poigneeLargeur = !this.modeTel() && lignes.length > 0;
            this._plan = { croches: crochesParAccord, poignee: poigneeLargeur };
            this._nCroches = crochesParAccord.reduce((a, b) => a + b, 0);
            this.poserColonnes();
            const regle = this.estOrdinateur() ? this.regle : true;
            this.racine.classList.toggle('sans-regle', !regle);
            this.grille.style.gridTemplateRows = `auto ${regle ? '20px' : '0px'} repeat(${lignes.length}, var(--sq-ligne))`;

            this._colDebut = colDebut;
            const boucle = this.boucleMontree(s);
            const html = [];
            // Rangée 1 : nom et degré de chaque accord (un clic le choisit) ; rangée 2 : la règle, numéros de temps seulement.
            const gRoot = (document.getElementById('global-root') || {}).value, gMode = (document.getElementById('global-mode') || {}).value;
            const tel = this.modeTel(), multi = this.app.multiSelect, groupe = !tel && multi && multi.size >= 2 && (this.app.activeSection || 0) === s ? multi : new Set();
            let tempsAvant = 0;
            for (let c = 0; c < montres[0]; c++) tempsAvant += etats[c].info.croches / 2; // le premier temps montré : celui de l'accord dans la partie
            montres.forEach((c) => {
                const d = accords[c];
                const e = etats[c], col = colDebut[c];
                const nom = flatTight(e.info.chord.getLabel(flats(d)));
                let degre = '';
                try { degre = this.app.getRomanNumeral(gRoot, gMode, d.root, d.quality) || ''; } catch (err) { degre = ''; /* tonalité illisible : pas de degré */ }
                html.push(`<div class="sq-nom${c === i ? ' choisi' : ''}${groupe.has(c) ? ' groupe' : ''}" data-c="${c}" style="grid-row:1;grid-column:${col} / span ${e.info.croches}" title="${tel ? `Choisir ${escapeHtml(nom)}` : `Choisir ${escapeHtml(nom)} (glisser ou Maj + clic : plusieurs accords)`}">${nom}${degre ? ` <span class="sq-degre">${escapeHtml(degre)}</span>` : ''}</div>`);
                for (let k = 0; k < e.info.croches; k++) {
                    const temps = tempsAvant + k / 2;
                    const mot = k % 2 === 0 ? String((Math.floor(temps) % bpb) + 1) : '';
                    const dans = boucle && c >= boucle[0] && c <= boucle[1];
                    html.push(`<div class="sq-temps${dans ? ' dans-boucle' : ''}${k % 2 === 0 ? ' temps' : ''}${k === 0 ? ' mesure' : ''}" data-c="${c}" data-k="${k}"${k % 2 === 0 ? ` data-temps="${temps}"` : ''} style="grid-row:2;grid-column:${col + k}">${mot}</div>`);
                }
                tempsAvant += e.info.croches / 2;
            });
            if (boucle) html.push(this.htmlBoucle(boucle, colDebut, etats));
            // Les lignes : étiquette (le nom de la note de l'accord choisi, dessiné comme une touche de piano), puis les cases.
            // NOTE LIBRE : le bouton « note de musique » est À GAUCHE, dans la colonne des noms de notes, juste au-dessus d'eux, en face de la règle
            // (« ni en dessous, où il se déplaçait à chaque ligne ajoutée, ni dans la barre d'outils », 11/11).
            html.push('<div class="sq-coin" aria-hidden="true" style="grid-row:1 / span 2;grid-column:1 / 3"></div>'); // L6bis : le coin en haut à gauche, collé comme la règle (rien ne défile à travers)
            // « En mode piano, tu peux enlever l'option ajouter une note, elles sont déjà toutes là » (l'utilisateur, 15/11) : pas de bouton « Note libre » en vue Piano ; il reste en vue Voix et au téléphone.
            if (!this.pianoLarge()) html.push(`<button type="button" class="sq-libre-btn" aria-pressed="${this.libre.ouvert}" aria-label="Ajouter une note libre" title="Ajouter une note libre : choisir son nom et son octave, puis la poser dans le séquenceur" style="grid-row:1 / 3;grid-column:1"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M4 4h4M6 2v4"/></svg></button>`);
            const flatsPartie = flats(accords[i != null ? i : 0]);
            const eSel = i != null ? etats[i] : etats[0], dSel = i != null ? accords[i] : accords[0];
            const nomChoisi = eSel ? eSel.info.chord.getLabel(flatsPartie).replace(/<[^>]*>/g, '') : '';   // EB-12 : les étiquettes d'une vue Accord sont celles de CET accord
            lignes.forEach((L, ri) => {
                const row = ri + 3;
                const vSel = voixLigne(eSel, L);
                // Vue Voix : le nom de la note de l'accord choisi ; une note libre ou une ligne de « Toutes les notes » : SA hauteur, la même partout.
                const nomSel = L.type === 'voix' ? (vSel != null ? nomNote(eSel, vSel, dSel) : '') : midiToDisplayName(L.midi, flatsPartie);
                const diese = L.type === 'voix' ? /[#♯♭b]/.test(nomSel.replace(/^[A-G]/, '').replace(/-?\d+$/, '')) : [1, 3, 6, 8, 10].includes(((L.midi % 12) + 12) % 12);
                const retirer = L.type === 'libre'
                    ? `<button type="button" class="sq-libre-retirer" data-midi="${L.midi}" aria-label="Retirer la note libre ${escapeHtml(nomSel)}" title="Retirer la note libre ${escapeHtml(nomSel)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : '';
                // Vue Piano : l'étiquette est une TOUCHE qu'on joue (data-midi : un clic la fait entendre), les Do sont marqués, les lignes que la partie n'utilise pas sont plus discrètes.
                const touche = L.type === 'hauteur' && this.pianoLarge();
                const cl = `${diese ? ' diese' : ''}${L.type === 'libre' ? ' libre' : ''}${touche ? ` touche${L.utilisee ? ' utilisee' : ''}${((L.midi % 12) + 12) % 12 === 0 ? ' do' : ''}` : ''}`;
                // L9d : le nom d'une note ajoutée se RENOMME au clic (ordinateur) : on tape D4, Eb3…, la note change de hauteur avec toutes ses croches.
                const nomHtml = (L.type === 'libre' && !this.modeTel())
                    ? `<span class="sq-libre-nom" data-midi="${L.midi}" role="button" tabindex="0" title="Renommer cette note : taper son nom (D4, Eb3…)">${escapeHtml(nomSel)}</span>` : escapeHtml(nomSel);
                const rang = L.type === 'voix' && vSel != null && !this.modeTel() ? eSel.info.positions.indexOf(vSel) + 1 : 0;   // 1 = la voix la plus grave de l'accord choisi (amélioration 10 du 2e essai)
                html.push(`<div class="sq-etiq${cl}" data-r="${ri}"${rang > 0 ? ` data-voix="${rang}"` : ''} style="grid-row:${row};grid-column:1"${touche ? ` data-midi="${L.midi}" title="Jouer ${escapeHtml(nomSel)}"` : (L.type === 'voix' ? ` title="${escapeHtml(vSel != null ? `Note de l’accord choisi (${nomChoisi}) : les autres accords ont leurs propres notes sur cette ligne` : `L’accord choisi (${nomChoisi}) n’a pas de note sur cette ligne : un autre accord de la ligne en a une`)}"` : '')}>${retirer}${L.type === 'voix' && vSel == null ? '–' : nomHtml}</div>`);
                montres.forEach((c) => {
                    const d = accords[c];
                    const e = etats[c], v = voixLigne(e, L), col = colDebut[c];
                    // ES-20 (essai neutre du 20/11) : le nom accessible d'une case dit AUSSI l'accord (« Am, E4, croche 1 »), sinon les quatre accords d'une partie portent
                    // exactement le même nom de case pour un lecteur d'écran.
                    const nomAcc = e.info.chord.getLabel(flats(d)).replace(/<[^>]*>/g, '');
                    for (let k = 0; k < e.info.croches; k++) {
                        const cls = ['sq-case'];
                        if (k % 2 === 0) cls.push('temps');
                        if (k === 0) cls.push('mesure');
                        if (c === i) cls.push('choisi');
                        if (boucle && c >= boucle[0] && c <= boucle[1]) cls.push('dans-boucle');
                        // Lignes par HAUTEUR (vue Piano, « Toutes » au téléphone) : la ligne d'une touche noire est plus sombre, et un trait plus net passe sous chaque Do. Vue Accord : un seul ton (25/12).
                        if (L.type === 'hauteur' && diese) cls.push('noire');
                        if (L.type === 'hauteur' && ((L.midi % 12) + 12) % 12 === 0) cls.push('do');
                        if (v == null && L.type === 'voix') {
                            html.push(`<div class="${cls.join(' ')} sans-voix" style="grid-row:${row};grid-column:${col + k}"></div>`);
                            continue;
                        }
                        if (v == null) {
                            // Une note libre (ou une hauteur) que cet accord ne porte pas encore : case normale et cliquable (« c'est bizarre », les cases
                            // grisées) — y poser une croche ajoute la note à l'accord.
                            html.push(`<div class="${cls.join(' ')}" role="gridcell" aria-label="${escapeHtml(`${nomAcc}, ${nomSel}, croche ${k + 1} : vide`)}" data-c="${c}" data-k="${k}" data-r="${ri}" style="grid-row:${row};grid-column:${col + k}"></div>`);
                            continue;
                        }
                        const x = e.info.voix[v];
                        const allume = e.on.has(cle(v, k));
                        let note = '', label = `${nomAcc}, ${nomNote(e, v, d)}, croche ${k + 1}`;
                        if (allume) {
                            const g = e.soude.has(cle(v, k)), dr = e.soude.has(cle(v, k + 1)) && e.on.has(cle(v, k + 1));
                            const niv = niveauDe(e, v, k);
                            cls.push('on');
                            if (g) cls.push('soude-g');
                            if (dr) cls.push('soude-d');
                            if (x.libre) cls.push('libre');
                            cls.push('niv-' + niv);
                            // Les POIGNÉES aux deux bouts de la note (13/11) : à gauche sur son attaque, à droite sur sa dernière croche ; une note d'une croche porte les deux.
                            const poigneeG = g ? '' : '<i class="sq-bord g" title="Tirer pour étirer ou raccourcir la note" aria-hidden="true"></i>';
                            const poigneeD = dr ? '' : '<i class="sq-bord d" title="Tirer pour étirer ou raccourcir la note" aria-hidden="true"></i>';
                            note = `<span class="sq-note" style="--sq-rgb:${rgb(x.role)}">${poigneeG}${g ? '' : `<span class="sq-note-nom">${escapeHtml(this.texteBarre(e, v, d, nomNote))}</span>`}${poigneeD}</span>`;
                            label += ` : ${niv}`;
                        } else label += ' : vide';
                        html.push(`<div class="${cls.join(' ')}" role="gridcell" aria-label="${escapeHtml(label)}" data-c="${c}" data-v="${v}" data-k="${k}" data-r="${ri}" style="grid-row:${row};grid-column:${col + k}">${note}</div>`);
                    }
                });
            });
            if (poigneeLargeur) html.push(`<div class="sq-poignee-largeur" role="separator" aria-orientation="vertical" aria-label="Largeur des croches du séquenceur" title="Tirer pour élargir ou resserrer les croches — double-clic : largeur d'origine (${CROCHE_DEFAUT} px)" style="grid-row:3 / span ${lignes.length};grid-column:${piste}"></div>`);
            const defile = this.grille.scrollLeft; // le défilement de côté survit aux rendus (poser une croche redessine toute la grille)
            const defileV = this.grille.scrollTop; // idem pour le défilement vertical de la vue Piano
            const racineX = this.racine.scrollLeft;
            this.poserCases(html);
            this._colDebut = colDebut;
            if (this.toutePartie()) {
                this.grille.scrollLeft = defile; this.racine.scrollLeft = racineX;
                // L'accord qu'on vient de choisir (dans la grille, avec ▲ ▼) entre dans la vue ; un simple redessin ne déplace rien.
                const vu = `${s}/${i}`;
                if (vu !== this._vuPartie) { this._vuPartie = vu; if (i != null) this.montrerAccord(i); }
            } else this._vuPartie = null;
            if (this.modeTel()) {
                // Au téléphone, l'accord du panneau vient sous le doigt dès qu'il change (‹ ›, un autre accord touché) ; sinon on garde la place où l'on était.
                const el = i != null ? this.grille.querySelector(`.sq-nom[data-c="${i}"]`) : null;
                // … mais pas quand c'est le doigt qui vient de toucher une de ses notes : elle filait sous lui (24/12).
                const changement = this._vuAccord !== `${s}/${i}` && !this._gardeVueTel;
                this._vuAccord = `${s}/${i}`;
                this.grille.scrollLeft = changement && el ? Math.max(0, el.offsetLeft - 56 - 12) : defile;
            }
            this._tete = null;
            // La sélection de notes ne survit qu'à un redessin de la MÊME ligne (poser, déplacer, étirer) : autre partie, autre ligne ou autre vue, elle se vide.
            const cleSel = `${s}|${this.vue}|${montres.join()}`;
            if (cleSel !== this._selCle) { this._selCle = cleSel; this.sel = []; }
            this.marquerSelection();
            if ((this.auto || this.pianoLarge()) && !this.modeTel()) this.poserLigne();   // le nombre de lignes vient d'être connu
            this.majNomsRythmes();
            this.limiterHauteur();
            if (this.modeTel()) this.placerVueTel(defileV, `${s}|${this.vue}|${montres.join()}`);
            if (this.pianoLarge()) {
                // Une autre ligne de la grille ou une autre partie : la grille d'une douzaine de lignes se pose sur la note la plus aiguë utilisée (une ligne d'air au-dessus). Un simple redessin
                // (poser une croche) garde la place où l'on était.
                const cleDefile = `${s}|${montres.join()}`;
                if (cleDefile !== this._cleDefilePiano) { this._cleDefilePiano = cleDefile; this.amenerPianoSurLesNotes(); }
                // Même ligne : on garde la place. Si la fenêtre s'est agrandie vers l'aigu (une note posée tout en haut), les lignes d'avant descendent d'autant : on suit, pour que ce qu'on
                // regarde ne saute pas.
                else if (this.grille.style.overflowY === 'auto') this.grille.scrollTop = Math.max(0, defileV + (lignes[0].midi - (this._pianoHaut != null ? this._pianoHaut : lignes[0].midi)) * (this.hauteurLigne() + 3));
                // Un geste en cours (peindre, étirer, déplacer) tient sa ligne par son NUMÉRO : si la fenêtre s'est agrandie vers l'aigu (la note qu'on vient de poser est tout en haut), les numéros ont glissé
                // d'autant — sans cette correction la peinture continuait sur une autre hauteur (une 9e tirée sur quatre croches posait aussi une autre note).
                if (this._geste && this._pianoHaut != null && lignes[0].midi !== this._pianoHaut) {
                    const delta = lignes[0].midi - this._pianoHaut;
                    if (this._geste.r != null) this._geste.r += delta;
                    if (this._geste.note && this._geste.note.r != null) this._geste.note.r += delta;
                }
                this._pianoHaut = lignes[0].midi;
            }
            this.majLigne();
            this.majTrait();
            this.placerReglages();
            this.ajusterBarre();
        }

        // LE REDESSIN NE TOUCHE QUE CE QUI A CHANGÉ (23/12, « l'utilisation me paraît bien plus fluide » dans d'autres logiciels). Avant, poser une croche recréait les 800 cases de la vue
        // Piano : l'écran se figeait à chaque geste, et la ligne éclairée sous la souris s'éteignait. `html` a UN élément par entrée, dans l'ordre des enfants de la grille : on compare donc
        // entrée par entrée avec le dessin précédent. Qui retouche la grille à la main (plage à boucler, renommage d'une note) met `_htmlPose` à null : le redessin suivant est alors entier.
        poserCases(html) {
            const g = this.grille, avant = this._htmlPose, enfants = g.children;
            let change = null;
            if (avant && avant.length === html.length && enfants.length === html.length) {
                change = [];
                for (let j = 0; j < html.length; j++) if (html[j] !== avant[j]) change.push(j);
                if (change.length > html.length / 2) change = null;   // presque tout a changé : une seule écriture va plus vite
            }
            if (change) {
                const moule = document.createElement('template');
                moule.innerHTML = change.map(j => html[j]).join('');
                const neufs = [...moule.content.children], vieux = change.map(j => enfants[j]);
                vieux.forEach((el, j) => el.replaceWith(neufs[j]));
                // Les marques passagères d'un geste ou de la lecture disparaissaient avec les cases : elles s'effacent ici comme avant.
                g.querySelectorAll('.tete, .sq-fantome, .sq-cible, .sq-refus').forEach(x => x.classList.remove('tete', 'sq-fantome', 'sq-cible', 'sq-cible-g', 'sq-cible-d', 'sq-refus'));
            } else g.innerHTML = html.join('');
            this._htmlPose = html;
            // La ligne sous la souris reste éclairée après un redessin (elle s'éteignait jusqu'au changement de ligne suivant).
            const r = this._ligneSurvolee;
            if (r != null) { this._ligneSurvolee = null; this.survolerLigne(r); this.survolerNote(g.querySelector('.sq-case.on:hover')); this.survolerVide(g.querySelector('.sq-case[data-r]:hover')); }
        }

        amenerPianoSurLesNotes() {
            const g = this.grille, premiere = g.querySelector('.sq-case[data-r="0"]'), cible = g.querySelector('.sq-etiq.utilisee');
            if (!premiere || !cible || g.style.overflowY !== 'auto') return;
            // Une ligne d'air au-dessus, sauf quand elle pousserait la note la plus grave hors de la vue.
            const midis = this._lignes.filter(L => L.utilisee).map(L => L.midi), air = Math.max(...midis) - Math.min(...midis) + 1 === this._visAffichees ? 0 : 1;
            g.scrollTop = Math.max(0, cible.offsetTop - premiere.offsetTop - air * (this.hauteurLigne() + 3));
        }

        // La barre d'outils reste sur UNE ligne (L3) : quand les rythmes de l'utilisateur la font déborder, on serre d'abord (les noms disparaissent), puis les dernières formes
        // quittent la barre une à une — elles restent dans la popover du signet (« Mes formes »), jamais perdues. Les rythmes fournis ne se masquent que par le clic droit.
        ajusterBarre() {
            const barre = this.racine && this.racine.querySelector('.sq-outils');
            if (!barre || this.modeTel() || !this.estOuvert()) return;
            this.racine.classList.remove('barre-serree', 'formes-courtes', 'vues-courtes');
            barre.querySelectorAll('.sq-deborde').forEach(x => x.classList.remove('sq-deborde'));
            const trop = () => barre.scrollWidth > barre.clientWidth + 1;
            if (!trop()) return;
            // D'abord seules les FORMES de l'utilisateur perdent leur nom : enregistrer une forme faisait tomber d'un coup les six noms de rythmes (essai du 20/11, EB-14).
            this.racine.classList.add('formes-courtes');
            if (!trop()) return;
            // Puis « Accord | Piano » se réduit à ses logos, si cela suffit à garder les noms des rythmes (p · mf · f, toujours là depuis EF-08, prend 66 px de plus que le bouton « mf »).
            this.racine.classList.add('vues-courtes');
            if (!trop()) return;
            this.racine.classList.remove('vues-courtes');
            this.racine.classList.add('barre-serree');
            if (trop()) this.racine.classList.add('vues-courtes');   // écran de 1024 px : il faut les deux, sinon la croix sort de l'écran
            const formes = [...barre.querySelectorAll('#sq-formes > .sq-motif')];
            for (let i = formes.length - 1; i >= 0 && trop(); i--) formes[i].classList.add('sq-deborde');
        }

        // Ce qu'écrit une barre (L3, roue des réglages : « Barres : Rien | Notes | Degrés ») : le nom de la note, son degré dans l'accord, ou rien. Le téléphone écrit toujours les noms.
        texteBarre(e, v, d, nomNote) {
            if (this.modeTel() || this.contenu === 'notes') return nomNote(e, v, d);
            if (this.contenu === 'rien') return '';
            const x = e.info.voix[v], racine = NOTES.indexOf(d.root);
            const ecart = (((x ? x.midi - racine : 0) % 12) + 12) % 12;
            // Les altérations d'un accord enrichi portent le nom que dit l'accord : dans C7♯9, le ré dièse est la ♯9, pas une tierce mineure.
            const altere = x && { '1:3': '♯9', '3:6': '♯11', '5:8': '♭13', '4:8': '♯5' }[`${x.degre}:${ecart}`];
            return x && racine >= 0 ? altere || DEGRES[ecart] : '';
        }

        // La ligne de la grille où se trouve l'accord `i` de la partie `s` : ses index d'accords (ceux qui y ont une case), dans l'ordre. Tous les accords de la partie si la grille
        // n'a pas (encore) de lignes, au téléphone, ou sans accord choisi.
        // « TOUTE LA PARTIE » (26/12, réglage du séquenceur, éteint au départ, ordinateur seulement) : on MONTRE tous les accords, la grille défile de côté s'il le faut. Rien d'autre
        // ne change : on règle toujours l'accord choisi (le choix de portée, retiré le 14/11, ne revient pas).
        toutePartie() { return this.partieEntiere && this.estOrdinateur(); }
        ligneMontree(s, i, accords) {
            const tous = accords.map((_, c) => c);
            if (this.toutePartie()) return tous;
            if (i == null || !this.app.lignesDePartie) return tous;
            const ligne = this.app.lignesDePartie(s).find(l => l.includes(i));
            let g = ligne && ligne.length ? ligne : tous;
            // L7c : au téléphone la ligne se montre par PAGES de N mesures (la page qui contient l'accord choisi) ; ‹ › du panneau tournent les pages d'eux-mêmes.
            if (this.modeTel()) {
                const n = this.nbMesuresTel();
                if (g.length > n) { const rang = Math.max(0, g.indexOf(i)); const debut = Math.floor(rang / n) * n; g = g.slice(debut, debut + n); }
            }
            return g;
        }
        // La ligne voisine (delta = -1 ou 1), en passant d'une partie à l'autre ; l'accord visé garde son rang dans la ligne. Null au premier ou au dernier bout.
        voisine(delta) {
            if (this.modeTel()) return null;
            const c = this.cible();
            if (c.i == null) return null;
            if (this.toutePartie()) {   // la partie entière est à l'écran : ▲ ▼ vont au début de la partie voisine (une partie vide se saute)
                for (let k = c.s + delta; k >= 0 && k < c.sections.length; k += delta) if (c.sections[k].chords.length) return { s: k, i: 0 };
                return null;
            }
            const L = this.app.lignesDePartie(c.s), n = L.findIndex(l => l.includes(c.i));
            if (n < 0) return null;
            const rang = L[n].indexOf(c.i), m = n + delta;
            if (m >= 0 && m < L.length) return { s: c.s, i: L[m][Math.min(rang, L[m].length - 1)] };
            for (let k = c.s + delta; k >= 0 && k < c.sections.length; k += delta) {
                const L2 = this.app.lignesDePartie(k);
                if (!L2.length) continue;
                const ligne = delta > 0 ? L2[0] : L2[L2.length - 1];
                return { s: k, i: ligne[Math.min(rang, ligne.length - 1)] };
            }
            return null;
        }
        // ▲ ▼ : changer de ligne sans recliquer. Avec un accord choisi la sélection SUIT (même rang sur la nouvelle ligne) ; sans, seul le séquenceur change.
        allerLigne(delta) {
            const v = this.voisine(delta);
            if (!v) return;
            this._vise = v;
            this._viseActive = this.app.activeSection || 0;
            if (this.app.selectedIndex != null) {
                this.app.activeSection = v.s;
                this._viseActive = v.s;
                this.app.selectedIndex = v.i;
                if (this.app.multiSelect) this.app.multiSelect = new Set();
                this.app.loadProgression();   // redessine la grille, puis le séquenceur (fin de loadProgression)
            } else this.rafraichir();
        }
        // Les deux flèches (grisées, mais visibles, à chaque bout) et le bandeau « où suis-je » au-dessus des notes (23/12, « je ne sais pas dans quelle partie je me situe ») : le
        // nom de la partie et sa ligne, à toute largeur. Au-delà de 1500 px il n'était qu'en petit dans la barre d'outils : le bandeau est maintenant le seul à le dire (26/12).
        majLigne() {
            const prec = document.getElementById('sq-ligne-prec'), suiv = document.getElementById('sq-ligne-suiv'), ban = document.getElementById('sq-partie');
            if (!prec || !suiv || !ban) return;
            const ok = !this.modeTel() && this._i != null, toute = this.toutePartie();
            prec.disabled = !ok || !this.voisine(-1);
            suiv.disabled = !ok || !this.voisine(1);
            const dire = (b, texte) => { if (b.title !== texte) { b.title = texte; b.setAttribute('aria-label', texte); } };
            dire(prec, toute ? 'Partie précédente' : 'Ligne précédente de la grille');
            dire(suiv, toute ? 'Partie suivante' : 'Ligne suivante de la grille');
            const sec = loadProgressionSections()[this._s];
            const L = ok ? this.app.lignesDePartie(this._s) : [], rang = ok ? L.findIndex(l => l.includes(this._i)) : -1;
            const titre = sec ? ((sec.title && sec.title.trim()) || 'Partie ' + (this._s + 1)) : '';
            ban.hidden = !ok || !titre;
            const bn = ban.querySelector('.sq-partie-nom'), bl = ban.querySelector('.sq-partie-n');
            const ligne = toute ? 'toute la partie' : rang >= 0 && L.length > 1 ? `ligne ${rang + 1} sur ${L.length}` : '';
            if (bn.textContent !== titre) bn.textContent = titre;
            if (bl.textContent !== ligne) bl.textContent = ligne;
        }
        // LE TRAIT sous la ligne montrée, dans la grille (« un trait continu avec une lumière un petit peu diffuse », S1) : un seul élément, posé dans le .chord-grid de la partie, de
        // la première à la dernière case de la ligne ; il glisse d'une ligne à l'autre quand c'est la même grille (▲ ▼). Retiré si le séquenceur est fermé ou au téléphone.
        majTrait() {
            const anciens = [...document.querySelectorAll('.sq-vu-trait')];
            const g = this.estOuvert() && !this.modeTel() && this._i != null && this._montres.length
                ? document.querySelector(`#progression-sections .chord-grid[data-section="${this._s}"]`) : null;
            const ref = g ? g.querySelector(`.grid-cell[data-index="${this._i}"]`) : null;
            if (!ref || ref.getBoundingClientRect().width === 0) { anciens.forEach(x => x.remove()); return; }   // grille masquée (séquenceur en plein écran) : pas de trait
            const haut = ref.getBoundingClientRect().top, gr = g.getBoundingClientRect();
            let x0 = Infinity, x1 = -Infinity, bas = 0;
            g.querySelectorAll('.grid-cell[data-index]').forEach(el => {
                if (!this._montres.includes(+el.dataset.index)) return;
                const r = el.getBoundingClientRect();
                if (Math.abs(r.top - haut) > 3) return;   // un accord coupé sur deux lignes n'a ici que la case de SA ligne
                x0 = Math.min(x0, r.left); x1 = Math.max(x1, r.right); bas = Math.max(bas, r.bottom);
            });
            if (x1 < x0) { anciens.forEach(x => x.remove()); return; }
            let t = anciens.find(x => x.parentElement === g);
            anciens.forEach(x => { if (x !== t) x.remove(); });
            if (!t) { t = document.createElement('div'); t.className = 'sq-vu-trait'; t.setAttribute('aria-hidden', 'true'); g.appendChild(t); }
            t.style.left = Math.round(x0 - gr.left + 4) + 'px';
            t.style.width = Math.max(10, Math.round(x1 - x0 - 8)) + 'px';
            t.style.top = Math.round(bas - gr.top - 2) + 'px';
        }

        // Barre d'outils : motif de l'accord choisi enfoncé, vignettes dessinées comme le séquenceur (croches voisines soudées en barre), portée,
        // Intensité, Coller grisé tant que rien n'est copié.
        majBarreOutils(accords, i) {
            const d = i != null ? accords[i] : null;
            const actuel = d ? motifActuel(d) : null;
            // Les formes de l'utilisateur, après les motifs fournis : vignette et nom. AUCUNE croix (14/11, « un peu dangereux ») : on les modifie, on les supprime (avec
            // confirmation) et on masque les rythmes fournis par un clic droit (menu du rythme).
            const zone = document.getElementById('sq-formes');
            if (zone) {
                const formes = formesUtilisateur();
                const sig = formes.map(f => f.id + '@' + f.at).join('|');
                if (zone.dataset.sig !== sig) {
                    zone.dataset.sig = sig;
                    zone.innerHTML = formes.map(f => `<button type="button" class="sq-motif" data-sq-motif="${escapeHtml(f.id)}" aria-pressed="false" title="${escapeHtml(f.nom)} — clic droit : modifier, supprimer"><span class="sq-vignette" aria-hidden="true"></span><span>${escapeHtml(f.nom)}</span></button>`).join('');
                }
            }
            this.racine.querySelectorAll('[data-sq-motif]').forEach(b => {
                const id = b.dataset.sqMotif, m = motifParId(id);
                if (!m) return;
                b.setAttribute('aria-pressed', String(id === actuel));
                b.classList.toggle('retouche', !!m.retouche);
                const nom = b.querySelector(':scope > span:not(.sq-vignette)');
                if (nom && id !== 'main' && nom.textContent !== m.nom) nom.textContent = m.nom;   // « + » porte son propre balisage (« À la main » au téléphone, « + » à l'ordinateur)
                // ES-20 : le nom accessible d'un rythme est son NOM, stable ; l'infobulle (qui change quand on retouche le schéma) ne le remplace plus.
                if (id !== 'main') b.setAttribute('aria-label', m.nom);
                if (id !== 'main') b.title = `${m.nom} — clic droit : modifier ce schéma${m.retouche ? ' (retouché)' : ''}`;
                const vg = b.querySelector('.sq-vignette');
                if (vg) {
                    // Redessinée à chaque fois : une retouche (ici ou ailleurs) change le dessin d'un motif fourni.
                    const eSel = this._etats && this._i != null ? this._etats[this._i] : null;
                    const html = vignetteHtml(m, !!eSel && eSel.info.positions.length - (eSel.info.basse != null ? 1 : 0) === 3);
                    if (vg.innerHTML !== html) vg.innerHTML = html;
                }
            });
            // Les rythmes fournis masqués par l'utilisateur (clic droit) disparaissent de la barre ; « ↺ Rétablir (n) » les ramène.
            const masq = this.masques();
            this.racine.querySelectorAll('.sq-motifs > .sq-motif[data-sq-motif]').forEach(b => { b.hidden = b.dataset.sqMotif !== 'main' && masq.has(b.dataset.sqMotif); });
            const retab = document.getElementById('sq-rythmes-retablir'), nm = document.getElementById('sq-n-masques');
            const nMasques = [...masq].filter(x => MOTIF_PAR_ID[x] && x !== 'main').length;
            if (retab) retab.hidden = nMasques === 0 || this.modeTel();
            if (nm && nm.textContent !== String(nMasques)) nm.textContent = String(nMasques);
            const vv = document.getElementById('sq-vue-voix'), vn = document.getElementById('sq-vue-notes');
            if (vv) vv.setAttribute('aria-pressed', String(this.vue === 'voix'));
            if (vn) vn.setAttribute('aria-pressed', String(this.vue === 'notes'));
            const pp = document.getElementById('sq-portee-partie'), pa = document.getElementById('sq-portee-accord');
            if (pp) pp.setAttribute('aria-pressed', String(this.portee === 'partie'));
            if (pa) pa.setAttribute('aria-pressed', String(this.portee === 'accord'));
            this.majDessin();
            this.majNiveaux();
            const col = document.getElementById('sq-coller');
            if (col) {
                col.disabled = !this.presse || !d;
                const t = this.presse && d ? `Coller le rythme de ${this.presse.de} sur ${flatTight(chordDe(d).getLabel(this.app.useFlatsForRoot(d.root)))}` : 'Coller un rythme copié (rien de copié)';
                col.title = t; col.setAttribute('aria-label', t);
            }
            ['sq-copier', 'sq-effacer'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = !d; });
        }

        // Rien n'est jamais caché (cahier 3 bis, poignée, règle 3) : le séquenceur ne dépasse pas la place entre la barre du haut et le tiroir des
        // diagrammes (moins un peu de grille) ; au-delà il défile en interne, barre d'outils et règle collées en haut.
        // L9a (15/11, « étirer le séquenceur au-dessus de la barre d'outils […] une seule ligne visible si je suis en plein écran pour le séquenceur ») :
        // `placeTotale()` est TOUTE la place entre la barre du haut (la seule ligne de l'appli qui reste) et le tiroir + la barre de lecture ; `placeLibre()`
        // en retire GRILLE_MIN, ce qu'on laisse à la grille tant qu'elle est là. Quand les lignes demandées par la poignée ne tiennent plus avec la grille,
        // la grille est MASQUÉE (`body.sequenceur-plein`, voir limiterHauteur) et le séquenceur prend `placeTotale()` : la barre de lecture reste à l'écran.
        placeTotale() {
            const haut = document.querySelector('.top-bar');
            const yHaut = haut ? haut.getBoundingClientRect().bottom : 0;
            const tiroir = document.getElementById('vues-tiroir');
            const lecture = document.getElementById('barre-lecture');
            const hT = tiroir && !tiroir.hidden && !tiroir.classList.contains('vues-libre') ? tiroir.getBoundingClientRect().height : 0;
            const hL = lecture ? lecture.getBoundingClientRect().height : 0;
            return Math.max(120, window.innerHeight - yHaut - hT - hL);
        }
        // Éditeur de schéma ouvert : la grille d'accords garde de quoi se lire (essai du 20/11, ES-15 : « Section 4 mesures » passait sous le cadre « Ajouter section » et les
        // cases disparaissaient, le séquenceur et sa bande prenant toute la place).
        placeLibre() { return Math.max(120, this.placeTotale() - (this.schema ? GRILLE_AVEC_BANDE : GRILLE_MIN)); }
        // Le séquenceur occupe tout l'écran sous la barre du haut : la grille d'accords est masquée (CSS : body.sequenceur-plein).
        poserPlein(oui) {
            oui = !!oui;
            if (this._plein === oui) return;
            this._plein = oui;
            document.body.classList.toggle('sequenceur-plein', oui);
            // La grille (et son trait lumineux) change de place : la bulle d'accord, ancrée à sa case, se referme d'elle-même (case sans taille).
            if (this.app && this.app._bulle && this.app.placerBulleAccord) this.app.placerBulleAccord();
            this.majTrait();
        }
        // L9c (15/11) — « il faut que la règle en haut reste toujours visible, quand je scrolle je dois pouvoir la voir » (l'utilisateur, sur l'artefact ordinateur), porté au téléphone : quand les lignes
        // ne tiennent pas dans le panneau d'accord (beaucoup de notes libres), la GRILLE défile elle-même sous la barre d'outils, et les noms d'accords et la règle des temps restent collés en haut
        // (CSS : position sticky dans #pa-rythme). Avant, c'était tout le panneau qui défilait et la règle partait avec. Rien ne change tant que tout tient (cas courant : quatre voix).
        limiterGrilleTel() {
            const g = this.grille, corps = document.querySelector('#panneau-accord .pa-corps');
            if (!g || !corps) return;
            const place = g.scrollTop;   // relâcher la hauteur pour mesurer remet le défilement à zéro : la vue remontait d'un coup à chaque note posée (24/12, « la vue saute »)
            g.style.maxHeight = ''; g.style.overflowY = '';
            const dispo = Math.floor(corps.getBoundingClientRect().bottom - 10 - g.getBoundingClientRect().top);   // 10 px = le pied de .pa-corps
            if (dispo > 120 && g.scrollHeight > dispo + 1) { g.style.maxHeight = dispo + 'px'; g.style.overflowY = 'auto'; g.scrollTop = place; }
            // Plus large que l'écran (un accord de deux mesures) : la ligne des noms, plus haute, est l'endroit où l'on fait glisser la grille de côté (style.css, `sq-large`).
            g.classList.toggle('sq-large', g.scrollWidth > g.clientWidth + 1);
        }
        // Au téléphone, une note posée ou enlevée peut ajouter ou retirer une LIGNE au-dessus de ce qu'on regarde : on suit la ligne du haut de la vue par sa hauteur de note, pour que rien ne
        // bouge sous le doigt. Une autre page ou une autre vue : on ne défile que si une note des accords montrés est cachée, et du strict nécessaire.
        placerVueTel(defileV, cleVue) {
            const g = this.grille, pas = this.hauteurLigne() + 3, avant = this._midisTel, apres = this._lignes.map(L => (L.midi != null ? L.midi : null));
            this._midisTel = apres;
            const meme = this._cleVueTel === cleVue;
            this._cleVueTel = cleVue;
            if (g.style.overflowY !== 'auto') return;
            let y = defileV;
            if (avant && apres.length !== avant.length) {
                const n = Math.floor(defileV / pas);
                for (let j = n; j < avant.length; j++) {
                    const k = avant[j] == null ? -1 : apres.indexOf(avant[j]);
                    if (k >= 0) { y += (k - j) * pas; break; }
                }
            }
            if (!meme) {
                const c0 = g.querySelector('.sq-case[data-r]'), entete = c0 ? c0.offsetTop - g.offsetTop : 47, vue = g.clientHeight - entete;
                const rangs = this._lignes.map((L, r) => (this._montres.some(c => { const v = this._voixLigne(this._etats[c], L); return v != null && [...this._etats[c].on].some(x => x.startsWith(v + ':')); }) ? r : -1)).filter(r => r >= 0);
                if (rangs.length) {
                    const haut = Math.min(...rangs) * pas, bas = (Math.max(...rangs) + 1) * pas - 3;
                    if (bas > y + vue) y = bas - vue;
                    if (haut < y) y = haut;   // si tout ne tient pas, l'aigu l'emporte
                }
            }
            g.scrollTop = Math.max(0, y);
        }
        // Voix | Piano : le réglage « lignes visibles » (poignée du haut) est retenu pour CHAQUE vue.
        changerVue(v) {
            if (this._visParVue) this._visParVue[this.vue] = this._visibles;
            this.vue = v;
            ecrireLocal(CLE_VUE, v);
            this._visibles = (this._visParVue && this._visParVue[v]) || 0;
            if (v === 'notes' && this.libre && this.libre.ouvert && !this.modeTel()) this.ouvrirBandeLibre(false);   // plus de bande « Note libre » en vue Piano
            this._cleDefilePiano = null;   // on revient en Piano : la grille se repose sur les notes jouées
            this.rafraichir();
            this.dessinerReglages();   // les octaves ne se règlent qu'en vue Piano
        }
        // La vue Piano a ses lignes de demi-tons à l'ordinateur seulement : au téléphone elle garde « seulement les hauteurs utilisées » (rien n'y change avant L7).
        // L'INTENSITÉ n'est plus un mode, ni à l'ordinateur (23/12, EF-08) ni au téléphone (24/12) : on choisit une note, puis p · mf · f (comme Logic, Ableton et GarageBand).
        pianoLarge() { return this.vue === 'notes' && !this.modeTel(); }
        // Nombre de lignes visibles : le réglage de la poignée, sinon de quoi voir toutes les notes en vue Piano (douze au moins), sinon tout.
        visiblesEffectives(nb) { return this._visibles || (this.pianoLarge() ? Math.min(this.visiblesPiano(), nb) : nb); }
        // Des lignes fines : la vue Piano à la souris, tant qu'on n'a pas choisi soi-même une hauteur. Au doigt, elles seraient trop fines à toucher.
        lignesFines() { return this.pianoLarge() && !this._ligneChoisie && !this.auto && !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
        visiblesPiano() {
            const place = Math.max(VISIBLES_PIANO * (LIGNE_DEFAUT + 3), window.innerHeight * PART_PIANO_MAX);
            return Math.max(VISIBLES_PIANO, Math.min(this._besoinPiano, Math.floor(place / (this.hauteurLigne() + 3))));
        }
        // De la note la plus aiguë à la plus grave de la partie, et une ligne libre au-dessus. Recompté quand on change de ligne, de partie ou d'accords, PAS quand on pose une note : la
        // hauteur des lignes changerait sous la souris.
        mesurerBesoinPiano(etats, ou) {
            if (!this.pianoLarge()) { this._cleBesoin = null; return; }
            const accords = etats.map(e => e.info.voix.filter(x => !e.info.libres.includes(x.index)).map(x => x.midi).join('.')).join('/');
            const id = `${ou}|${accords}`;
            if (id === this._cleBesoin) return;
            this._cleBesoin = id;
            const midis = this._lignes.filter(L => L.utilisee).map(L => L.midi);
            // Au doigt (tablette), douze lignes de 26 px comme avant : des lignes fines seraient impossibles à viser.
            const doigt = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
            this._besoinPiano = midis.length && !doigt ? Math.max(VISIBLES_PIANO, Math.max(...midis) - Math.min(...midis) + 2) : VISIBLES_PIANO;
        }
        // La hauteur RÉELLE d'une ligne : le réglage, « Auto », ou en vue Piano des lignes resserrées quand la partie s'étend sur plus de douze demi-tons.
        hauteurLigne() {
            if (this.modeTel()) return window.innerHeight < 720 ? 36 : 40; // au téléphone, 40 px (elles étaient à 44) ; 36 sur un écran court, où deux lignes seulement tenaient (24/12)
            if (this.auto) return this.hauteurAuto();
            if (!this.lignesFines()) return this.ligne;
            const place = Math.max(VISIBLES_PIANO * (LIGNE_PIANO_MAX + 3), window.innerHeight * PART_PIANO);
            return borner(Math.floor(place / this._besoinPiano) - 3, LIGNE_PIANO_MIN, LIGNE_PIANO_MAX);
        }
        limiterHauteur() {
            if (!this.estOuvert()) { this.poserPlein(false); return; }
            this.appliquerVisibles();
            if (this.modeTel()) { this.racine.style.maxHeight = ''; this.racine.style.minHeight = ''; this.poserPlein(false); this.limiterGrilleTel(); return; } // au téléphone, c'est le panneau d'accord qui défile
            // PLEIN ÉCRAN (L9a) : seulement quand la poignée a demandé plus de lignes que la grille n'en laisse la place (`_visibles` posé à la main ; « tout visible » et les
            // douze lignes de départ de la vue Piano ne masquent jamais la grille). Mesuré SANS étirement : sa hauteur naturelle est ce que le séquenceur voudrait.
            this.racine.style.minHeight = '';
            this.racine.style.maxHeight = 'none';   // sans plafond, sa hauteur est celle de ses lignes (sous un plafond, la grille rétrécit et scrollHeight mentirait)
            const total = Math.floor(this.placeTotale()), libre = Math.floor(this.placeLibre());
            const plein = this._visibles > 0 && this.racine.offsetHeight > libre;
            // Vue Piano à son nombre de lignes d'origine : sur une fenêtre basse, elle en montre moins (douze au moins) plutôt que de faire défiler aussi sa barre d'outils.
            const trop = this.racine.offsetHeight - libre;
            if (trop > 0 && !this._visibles && this.pianoLarge()) {
                const vis = this.visiblesEffectives((this._lignes || []).length);
                this.appliquerVisibles(Math.max(Math.min(VISIBLES_PIANO, vis), vis - Math.ceil(trop / (this.hauteurLigne() + 3))));
            }
            this.racine.style.maxHeight = (plein ? total : libre) + 'px';
            // Il remplit alors la place jusqu'en bas (le reste d'une demi-ligne s'ajoute sous la dernière ligne au lieu de laisser un trou sous la barre du haut).
            if (plein) this.racine.style.minHeight = total + 'px';
            this.poserPlein(plein);
        }

        // Les colonnes de la grille : étiquettes (46 px), un petit jour (10 px), puis les croches de chaque accord — de CROCHE_MIN px à `this.croche` px, calées à gauche : une grille
        // plus étroite que la fenêtre laisse du vide à droite au lieu d'étirer les croches (14/11, « la grille calée à gauche ») — et, à l'ordinateur, la piste de la poignée de
        // largeur. Séparée de rafraichir() pour que la poignée puisse changer la largeur SANS redessiner la grille : redessiner détruirait la poignée qu'on tient.
        poserColonnes() {
            const plan = this._plan;
            if (!plan || !this.grille) return;
            const tel = this.modeTel();
            const cols = ['46px', '10px'];
            plan.croches.forEach(n => {
                // au doigt : une croche garde 30 px au moins (le plancher de probe_seq_adaptatif), la grille défile de côté
                cols.push(`repeat(${n}, minmax(${tel ? 30 : CROCHE_MIN}px, ${tel ? '1fr' : this.croche + 'px'}))`);
            });
            if (plan.poignee) cols.push(LARGEUR_POIGNEE + 'px');
            this.grille.style.gridTemplateColumns = cols.join(' ');
        }

        // Hauteur : les barres gardent leur hauteur (Paramètres › Affichage), la poignée du haut règle le NOMBRE de lignes visibles ; au-delà la grille défile en interne.
        // `_visibles` à 0 (ou au moins le nombre de lignes) = tout est visible, sans plafond.
        appliquerVisibles(limite) {
            const g = this.grille, nb = (this._lignes || []).length;
            if (!g) return;
            const c = g.querySelector('.sq-case[data-r]');
            const vis = limite || this.visiblesEffectives(nb);
            this._visAffichees = Math.min(vis || nb, nb);   // ce que la poignée du haut prend comme point de départ
            if (this.modeTel() || !vis || vis >= nb || !c) { g.style.maxHeight = ''; g.style.overflowY = ''; return; }
            const haut = c.offsetTop - g.offsetTop;   // ce qui précède la première ligne de notes : noms d'accords et règle
            g.style.maxHeight = Math.round(haut + vis * (this.hauteurLigne() + 3)) + 'px';   // 3 px = l'écart entre deux lignes (row-gap)
            g.style.overflowY = 'auto';
        }

        // Réglage Paramètres › Affichage « Barres du séquenceur ».
        reglerHauteur(px) {
            this.ligne = borner(Math.round(px), LIGNE_MIN, LIGNE_MAX);
            this._ligneChoisie = true;
            ecrireLocal(CLE_LIGNE, String(this.ligne)); ecrireLocal(CLE_LIGNE_CHOISIE, '1');
            this.poserLigne();
            this.limiterHauteur();
        }

        // ---- Écriture dans le morceau ---------------------------------------------------------------------------------------------
        // Un geste = une annulation (pushUndo AVANT d'écrire, une seule fois). `modifs` reçoit les données de chaque accord touché (index → état).
        // `surPartie(sec)` : ce que le geste change à la partie elle-même (ses notes libres), dans la même annulation.
        // Un RYTHME appliqué d'un coup (arpège, pompe, effacer…) ne change pas l'accord : pas de proposition de renommage.
        ecrireSansProposer(...args) { this._sansProposition = true; try { this.ecrire(...args); } finally { this._sansProposition = false; } }
        ecrire(modifs, geste, surPartie) {
            const sections = loadProgressionSections();
            const sec = sections[this._s];
            if (!sec) return;
            if (!geste || !geste.annulationPosee) {
                this.app.pushUndo(sections);
                if (geste) geste.annulationPosee = true;
            }
            if (surPartie) surPartie(sec);
            modifs.forEach((m, c) => {
                const d = sec.chords[c];
                if (!d) return;
                if (m.extraNotes) {
                    // Une note libre sans plus une croche dans cet accord le quitte (pas de voix fantôme) ; la LIGNE reste, retenue par la partie,
                    // jusqu'à son × (cahier : « petit × sur la ligne pour la retirer »).
                    let muette;
                    while ((muette = m.etat.info.libres.find(v => ![...m.etat.on].some(c2 => c2.startsWith(v + ':')))) != null) {
                        const x = m.etat.info.voix[muette];
                        const liste = sec.notesLibres || (sec.notesLibres = []);
                        if (!liste.some(n => midiDe(n.note, n.octave) === x.midi)) liste.push(noteDe(x.midi));
                        retirerLibre(m, d, muette);
                    }
                    d.extraNotes = m.extraNotes.map(x => ({ note: x.note, octave: x.octave }));
                }
                ecrireAccord(d, m.etat);
                // « À la main » n'est pas écrit : c'est ce que suit tout accord retouché sans motif (voir motifActuel).
                if (m.motif !== undefined) { if (m.motif && m.motif !== 'main') d.motifSeq = m.motif; else delete d.motifSeq; }
            });
            saveProgressionSections(sections);
            const s = this._s, app = this.app;
            // La proposition suit TOUT geste sur les notes (poser, déplacer, retirer, étirer) et plus seulement l'ajout d'une note libre : déplacer ou retirer
            // une note laissait la case sur l'ancien nom sans un signe (essai neutre du 20/11, ES-01). Pas pour un rythme appliqué d'un coup (arpège, pompe…) :
            // il ne change pas l'accord.
            if (!this._sansProposition) { const touches = [...modifs.keys()]; clearTimeout(this._tProposition); this._tProposition = setTimeout(() => this.proposerRenommage(touches), 800); }
            // L'accord ouvert en modification relit ses réglages (son motif vivant est dans #arpPattern) : sans cela, refermer la fenêtre réécrirait
            // l'ancien rythme par-dessus.
            if (app.editingIndex != null && app.activeSection === s && modifs.has(app.editingIndex)) app.editionParSuivi(s, app.editingIndex);
            else app.loadProgression();
            // La lecture reprend le nouveau rythme en direct. Une exception audio (Tone, instrument pas prêt) ne doit JAMAIS interrompre le geste : la note est déjà écrite et la grille redessinée.
            if (app.isPlaying && app._playMode === 'progression') {
                modifs.forEach((m, c) => { try { app.liveUpdateProgressionChord(s, c); } catch (err) { console.warn('Lecture en direct non mise à jour :', err && err.message); } });
            }
        }

        // ---- Proposer de renommer l'accord quand une note ajoutée le complète (« si j'ajoute une 9e, propose-moi un accord de 9e », 15/11) ----------------------------------------------
        // Une note ajoutée au séquenceur (voix libre) qui, TENUE assez longtemps (au moins un temps de suite, ou la moitié de l'accord : mêmes seuils que l'ancien éditeur), complète exactement
        // une AUTRE qualité d'accord sur la même fondamentale : une petite fenêtre propose « Cmaj7 + D : renommer en Cmaj9 ? ». Rien n'est jamais renommé sans le clic.
        // Ce que SONNENT réellement les notes de l'accord (essai neutre du 20/11 : « si je déplace ou retire une note, la case garde son nom », ES-01 à ES-04).
        // Une voix de l'accord compte dès qu'elle a UNE croche ; une note ajoutée, seulement si elle est TENUE (une croche de passage ne change pas l'accord).
        // L'ensemble des classes de hauteur est comparé à TOUTES les qualités connues : c'est le seul moyen d'avoir Csus4 (et pas Cadd11) quand la tierce est partie.
        qualiteProposee(d, info, etat) {
            const racine = NOTES.indexOf(d.root);
            if (racine < 0) return null;
            const pc = (m) => ((m - racine) % 12 + 12) % 12;
            const nb = (v) => { let on = 0, serie = 0, max = 0; for (let k = 0; k < info.croches; k++) { if (etat.on.has(cle(v, k))) { on++; serie = etat.soude.has(cle(v, k)) || serie === 0 ? serie + 1 : 1; max = Math.max(max, serie); } else serie = 0; } return { on, max }; };
            const sonnantes = info.voix.filter(x => {
                if (x.basse) return false;
                const n = nb(x.index);
                return x.libre ? (n.max >= 2 || n.on >= info.croches / 2) : n.on >= 1;
            });
            const ensemble = new Set(sonnantes.map(x => pc(x.midi)));
            const avant = pitchClassSetForQuality(d.quality);
            const absorbees = sonnantes.filter(x => x.libre && !avant.has(pc(x.midi))).map(x => x.index);
            const retirees = [...avant].filter(p => !ensemble.has(p));
            const ajoutees = [...ensemble].filter(p => !avant.has(p));
            let q = ensemble.has(0) ? findQualityMatchingPitchClasses(ensemble) : null, racineAlt = null, basseAlt = null;
            if (!q) {
                // Même ensemble de notes, autre fondamentale : un renversement (A C F sur Am = F/A). Essai du 20/11, EB-09 : « aucun bandeau, on ne sait pas si l'analyse a eu lieu ».
                for (const p of ensemble) {
                    if (p === 0) continue;
                    const qq = findQualityMatchingPitchClasses(new Set([...ensemble].map(x => (x - p + 12) % 12)));
                    if (qq) { q = qq; racineAlt = NOTES[(racine + p) % 12]; break; }
                }
                if (racineAlt) {
                    const bas = Math.min(...info.voix.filter(x => nb(x.index).on >= 1 && !(x.libre && !sonnantes.includes(x))).map(x => x.midi));
                    const pb = ((bas % 12) + 12) % 12;
                    if (pb !== NOTES.indexOf(racineAlt)) basseAlt = NOTES[pb];
                }
            }
            if (!q) {
                // Rien ne porte ce nom : on le dit (sans bandeau à valider) plutôt que de laisser croire que l'analyse n'a pas eu lieu.
                return ajoutees.length && absorbees.length ? { inconnu: true, ajoutees, retirees } : null;
            }
            if (q === d.quality && !racineAlt) return null;
            if (!absorbees.length && !retirees.length && !ajoutees.length && !racineAlt) return null;
            return { q, racine: racineAlt, basse: basseAlt, absorbees, retirees, ajoutees };
        }
        // La note à `p` demi-tons de la fondamentale, écrite avec la lettre de son DEGRÉ (tierce = 3e lettre après celle de la fondamentale…) ; `ens` (les demi-tons de l'accord
        // de référence) départage les cas ambigus : 3 = tierce mineure ou neuvième augmentée, 6 = quinte bémol ou onzième augmentée, 8 = quinte augmentée ou treizième mineure.
        nomDeDegre(racine, p, ens, flats) {
            const LETTRES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], NAT = [0, 2, 4, 5, 7, 9, 11];
            const rpc = NOTES.indexOf(racine), nomRacine = noteNameForPc(rpc, flats);
            const degre = { 0: 1, 1: 2, 2: 2, 3: ens.has(4) ? 2 : 3, 4: 3, 5: 4, 6: ens.has(7) ? 4 : 5, 7: 5, 8: ens.has(7) ? 6 : 5, 9: 6, 10: 7, 11: 7 }[p];
            const n = (rpc + p) % 12, li = (LETTRES.indexOf(nomRacine[0]) + degre - 1) % 7;
            let acc = ((n - NAT[li]) % 12 + 12) % 12; if (acc > 6) acc -= 12;
            return Math.abs(acc) > 1 ? noteNameForPc(n, bemolsPourFondamentale(n, flats)) : LETTRES[li] + (acc === 1 ? '#' : acc === -1 ? '♭' : '');
        }
        // Le nom que donnerait la proposition : « F/A » pour un renversement, sinon la nouvelle qualité sur la même fondamentale.
        nomProposition(d, r, flats) {
            const racine = r.racine || d.root;
            return flatTight(new Chord(racine, r.q, 4, 0, 'none', 3, null).getLabel(this.app.useFlatsForRoot(racine))) + (r.basse ? '/' + noteNameForPc(NOTES.indexOf(r.basse), this.app.useFlatsForRoot(racine)) : '');
        }
        signatureProposition(s, c, d, r) { return [s, c, d.root, d.quality, r.racine || '', r.q, r.ajoutees.join(','), r.retirees.join(',')].join('|'); }
        proposerRenommage(cs) {
            const bloc = document.getElementById('proposition-nom');
            if (!bloc || this._geste) return;   // L9c (15/11) : aussi au téléphone (la fenêtre se pose sur les onglets du panneau, voir plus bas)
            const sec = loadProgressionSections()[this._s];
            if (!sec) return;
            const ignores = this._ignores || (this._ignores = new Set());
            for (const c of cs) {
                const d = sec.chords[c];
                if (!d) continue;
                const e = lireAccord(d, this.app), r = this.qualiteProposee(d, e.info, e);
                if (!r || (r.inconnu && d.quality === 'nc')) continue; // un riff posé sur un « N.C. » n'a pas à porter un nom d'accord
                const flats = this.app.useFlatsForRoot(d.root);
                const nom = (qual) => flatTight(new Chord(d.root, qual, 4, 0, 'none', 3, null).getLabel(flats));
                // Chaque note est écrite d'après son DEGRÉ dans l'accord (Bb dans C7, G# dans Am maj7, F# dans Am6 : ES-05, EB-02) et non d'après une tonalité qui ne dit rien
                // d'une note altérée. Les notes retirées se lisent dans l'ancien accord, les ajoutées dans le nouveau.
                const apres = r.q ? pitchClassSetForQuality(r.q) : pitchClassSetForQuality(d.quality), avant = pitchClassSetForQuality(d.quality);
                const moins = r.retirees.map(p => this.nomDeDegre(d.root, p, avant, flats)).join(' + '), plus = r.ajoutees.map(p => this.nomDeDegre(d.root, p, apres, flats)).join(' + ');
                const diff = [moins ? `− ${moins}` : '', plus ? `+ ${plus}` : ''].filter(Boolean).join(' ');
                if (r.inconnu) {
                    // Aucun nom d'accord ne correspond : on le dit une fois par combinaison, sans rien proposer (EB-09).
                    const sig = `${this._s}|${c}|${diff}`;
                    if (this._dernierInconnu !== sig) { this._dernierInconnu = sig; this.app.flashHint && this.app.flashHint(`${nom(d.quality)} ${diff} : aucun nom d’accord connu, l’accord garde son nom`); }
                    continue;
                }
                const sig = this.signatureProposition(this._s, c, d, r);
                if (ignores.has(sig)) continue;   // « Ignorer » est retenu tant que la combinaison ne change pas (EB-10)
                document.getElementById('proposition-nom-texte').textContent = `${nom(d.quality)} ${diff} : renommer en ${this.nomProposition(d, r, flats)} ?`;
                this._proposition = { s: this._s, c, sig };
                bloc.hidden = false;
                // Ordinateur : le bandeau se pose juste AU-DESSUS du séquenceur, là où l'on regarde, et non sur le clavier du bas (essai du 20/11, amélioration 2). Téléphone : sa place du CSS.
                if (this.estOrdinateur() && this.racine) { const h = this.racine.getBoundingClientRect(); bloc.style.bottom = Math.max(8, Math.round(window.innerHeight - h.top + 8)) + 'px'; } else {
                    // Téléphone : il recouvrait la note qu'on allait toucher (EB-16) ; il se pose sur les onglets Accord | Voicing | Rythme, dont on ne se sert pas en écrivant des notes.
                    const o = document.querySelector('#panneau-accord .pa-onglets'), h = o && o.getBoundingClientRect();
                    bloc.style.bottom = h && h.height ? Math.max(8, Math.round(window.innerHeight - h.bottom - 4)) + 'px' : '';
                }
                clearTimeout(this._tFermeProposition);
                return;
            }
            // Plus rien à proposer pour l'accord dont le bandeau parlait (la note est revenue, ou l'accord a été renommé à la main) : il se referme.
            if (this._proposition && cs.includes(this._proposition.c)) this.fermerProposition();
        }
        // Après Ctrl+Z / Ctrl+Maj+Z : le bandeau en cours est relu sur les notes restaurées (EB-01 : il restait affiché et l'accepter retirait la tierce).
        apresHistorique() {
            if (!this._proposition) return;
            if (this._proposition.s !== this._s) { this.fermerProposition(); return; }
            this.proposerRenommage([this._proposition.c]);
        }
        fermerProposition(ignorer) {
            if (ignorer && this._proposition && this._proposition.sig) (this._ignores || (this._ignores = new Set())).add(this._proposition.sig);
            const b = document.getElementById('proposition-nom'); if (b) b.hidden = true; this._proposition = null; clearTimeout(this._tFermeProposition);
        }
        // Le renommage : la qualité change, la note ajoutée devient une voix de l'accord, avec SON rythme (les voix sont renumérotées par hauteur, jamais réécrites à la main). Une annulation.
        // La proposition est RECALCULÉE sur les notes d'aujourd'hui : un bandeau resté affiché après un Ctrl+Z ne doit jamais écrire une qualité qui ne correspond plus (EB-01).
        accepterRenommage() {
            const P = this._proposition;
            if (!P) return;
            const sections = loadProgressionSections(), d = sections[P.s] && sections[P.s].chords[P.c];
            this.fermerProposition();
            if (!d) return;
            const avant = lireAccord(d, this.app), r = this.qualiteProposee(d, avant.info, avant);
            if (!r || r.inconnu) { this.app.flashHint && this.app.flashHint('Les notes ont changé : plus rien à renommer'); return; }
            this.app.pushUndo(sections);
            const d2 = { ...d, quality: r.q, inversion: 0, drop: 'none', extraNotes: (d.extraNotes || []).filter(x => !r.absorbees.includes(avant.info.voix.findIndex(y => y.libre && y.midi === midiDe(x.note, x.octave)))) };
            if (r.racine) {
                // Autre fondamentale = un RENVERSEMENT : même notes, mêmes hauteurs. On cherche le renversement dont la note la plus grave est celle qui sonne en bas, puis l'octave
                // qui la remet à sa hauteur (sinon A3 C4 F4 deviendrait F3 A3 C4).
                d2.root = r.racine; delete d2.bass; d2.drop = 'none';
                const sonne = avant.info.voix.filter(x => { for (let k = 0; k < avant.info.croches; k++) if (avant.on.has(cle(x.index, k))) return true; return false; });
                const bas = Math.min(...sonne.map(x => x.midi)), nb = chordDe({ ...d2, inversion: 0 }).getIntervals().length;
                for (let inv = 0; inv < nb; inv++) {
                    const essai = { ...d2, inversion: inv }, corps = voixDe(essai).voix.filter(x => !x.libre && !x.basse).map(x => x.midi), bas2 = Math.min(...corps);
                    if ((((bas2 - bas) % 12) + 12) % 12 === 0) { d2.inversion = inv; d2.octave = octaveFromData(d2) + Math.round((bas - bas2) / 12); break; }
                }
            }
            // La note ajoutée garde SA hauteur (essai du 20/11, ES-03 : G3 devenait G4 et sortait de la vue) : si elle est la plus grave de l'accord, elle en devient
            // la BASSE (Am7/G) ; une basse déjà posée n'est pas touchée.
            else if (!d.bass && r.absorbees.length) {
                const corps = avant.info.voix.filter(x => !x.libre && !x.basse).map(x => x.midi);
                const basse = Math.min(...r.absorbees.map(v => avant.info.voix[v].midi));
                const racine = NOTES.indexOf(d.root);
                if (corps.length && basse < Math.min(...corps) && ((basse % 12) + 12) % 12 !== racine) d2.bass = NOTES[((basse % 12) + 12) % 12];
            }
            const info2 = voixDe(d2), pris = new Set(), pc = (m) => ((m % 12) + 12) % 12;
            const vers = (v) => {
                const m = avant.info.voix[v].midi;
                const w = info2.voix.find(y => y.midi === m && !pris.has(y.index)) || info2.voix.find(y => pc(y.midi) === pc(m) && !pris.has(y.index));
                if (!w) return null; pris.add(w.index); return w.index;
            };
            const table = new Map(avant.info.voix.map(x => [x.index, vers(x.index)]));   // une correspondance PAR VOIX (calculée une fois), pas par croche
            const etat = renumeroter(avant, info2, v => table.get(v));
            Object.assign(d, d2);
            if (!d2.bass) delete d.bass;
            ecrireAccord(d, etat);
            // La note absorbée n'est plus une note ajoutée : sa ligne en pointillés ne reste que si un autre accord de la partie la porte encore (sinon, ligne vide en double : EB-11).
            const sec = sections[P.s], restent = new Set();
            sec.chords.forEach(x => (x.extraNotes || []).forEach(n => restent.add(midiDe(n.note, n.octave))));
            if (sec.notesLibres) {
                const m0 = new Set(r.absorbees.map(v => avant.info.voix[v].midi));
                sec.notesLibres = sec.notesLibres.filter(n => { const m = midiDe(n.note, n.octave); return !m0.has(m) || restent.has(m); });
                if (!sec.notesLibres.length) delete sec.notesLibres;
            }
            saveProgressionSections(sections);
            this.app.loadProgression();
            this.app.flashHint && this.app.flashHint(this.modeTel() ? 'Accord renommé (Annuler pour revenir)' : 'Accord renommé (Ctrl+Z pour annuler)');
        }

        // Choisir un accord SANS le faire entendre en entier (on vient de toucher une de ses notes, c'est elle qu'on entend).
        // `ecritureSuit` : le geste écrit juste après, et cette écriture redessine déjà toute la grille — la redessiner ici aussi doublait l'attente à chaque note posée (23/12).
        choisirSansJouer(c, ecritureSuit = false) {
            const z = this.app._bulle;
            if (this.modeTel() && z && z.telephone && z.section === this._s && z.index !== c) {
                // Au téléphone, l'accord réglé est celui du PANNEAU : il suit la note touchée (son nom en haut, copier / coller), sans que la vue bouge.
                this._gardeVueTel = true;
                this.app.selectedIndex = c; this.app.activeSection = this._s;
                try { this.app.ouvrirPanneauAccord(this._s, c); } finally { this._gardeVueTel = false; }
                return;
            }
            if (this.app.selectedIndex === c && this.app.activeSection === this._s) return;
            this.app.activeSection = this._s;
            this.app.selectedIndex = c;
            if (this.app.multiSelect) this.app.multiSelect = new Set();
            if (!ecritureSuit) this.app.loadProgression();
        }

        async jouerNote(c, midi, niveau) {
            if (midi == null || !window.Tone) return;
            try {
                await Tone.start();
                const inst = this.app.getInstrument(this.app.songInstrument);
                const pct = niveau === 'normal' ? (this.accord(c).intensity || 75) : NIVEAU_VALEUR[niveau];
                const vel = Math.max(0.05, Math.min(1, (pct / 75) * 0.8 * 0.85));
                inst.triggerAttackRelease(Tone.Frequency(midi, 'midi').toNote(), 0.35, undefined, vel);
            } catch (err) {
                console.warn('Note du séquenceur non jouée (instrument pas encore prêt) :', err.message);
            }
        }
        accord(c) { const { accords } = this.cible(); return accords[c] || {}; }
        survolerLigne(r) {
            if (this._ligneSurvolee === r) return;
            this.grille.querySelectorAll('.sq-survol').forEach(x => x.classList.remove('sq-survol'));
            this._ligneSurvolee = r;
            if (r != null) this.grille.querySelectorAll(`[data-r="${r}"]`).forEach(x => x.classList.add('sq-survol'));
        }

        // La note ENTIÈRE s'éclaire sous la souris, pas la seule croche survolée : une ronde avait l'air coupée en huit morceaux (essai du 23/12, EF-16).
        survolerNote(el) {
            this.grille.querySelectorAll('.sq-survol-note').forEach(x => x.classList.remove('sq-survol-note'));
            if (!el || el.dataset.v == null || !this._etats[+el.dataset.c]) return;
            const c = +el.dataset.c, r = el.dataset.r, [d, f] = bornesBarre(this._etats[c], +el.dataset.v, +el.dataset.k);
            for (let k = d; k <= f; k++) { const q = this.grille.querySelector(`.sq-case[data-c="${c}"][data-r="${r}"][data-k="${k}"]`); if (q) q.classList.add('sq-survol-note'); }
        }

        // Une case vide montre AVANT le clic la note qu'il poserait, à sa longueur (EF-10 et EF-07).
        survolerVide(el) {
            this.grille.querySelectorAll('.sq-apercu').forEach(x => x.classList.remove('sq-apercu', 'sq-apercu-g', 'sq-apercu-d'));
            if (!el || el.dataset.k == null || el.classList.contains('on') || el.classList.contains('sans-voix')) return;
            const c = +el.dataset.c, r = +el.dataset.r, k = +el.dataset.k, n = this.longueurAuClic(c, r, k);
            for (let j = 0; j < n; j++) {
                const q = this.grille.querySelector(`.sq-case[data-c="${c}"][data-r="${r}"][data-k="${k + j}"]`);
                if (!q) return;
                q.classList.add('sq-apercu');
                if (j === 0) q.classList.add('sq-apercu-g');
                if (j === n - 1) q.classList.add('sq-apercu-d');
            }
        }

        // ---- Gestes -------------------------------------------------------------------------------------------------------------
        brancher() {
            // Suivre la ligne sous la souris (23/12, « du mal à me raccorder au piano roll sur la gauche ») : la touche à gauche et toute la ligne s'éclairent ensemble. Ordinateur seulement.
            this.grille.addEventListener('pointerover', (e) => {
                if (this.modeTel() || e.pointerType === 'touch') return;
                const el = e.target.closest && e.target.closest('[data-r]');
                this.survolerLigne(el ? el.dataset.r : null);
                this.survolerNote(el && el.classList.contains('on') ? el : null);
                this.survolerVide(el);
            });
            this.grille.addEventListener('pointerleave', () => { this.survolerLigne(null); this.survolerNote(null); this.survolerVide(null); });
            this.racine.addEventListener('click', (e) => this.surClic(e));
            this.grille.addEventListener('pointerdown', (e) => this.surAppui(e));
            // La souris est-elle sur les cases ? (la lecture ne change alors pas la ligne montrée, voir tete). Souris seulement : le « survol » d'un doigt reste collé après le toucher.
            this.grille.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this._survol = true; });
            this.grille.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this._survol = false; });
            window.addEventListener('pointermove', (e) => this.surMouvement(e));
            window.addEventListener('pointerup', (e) => this.surRelache(e));
            window.addEventListener('pointercancel', () => this.annulerGeste());
            this.grille.addEventListener('keydown', (e) => {
                if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('sq-boucle')) { e.preventDefault(); this.retirerBoucle(); }
                if ((e.key === 'Enter' || e.key === 'F2') && e.target.classList && e.target.classList.contains('sq-libre-nom') && !this.modeTel()) { e.preventDefault(); this.ouvrirRenommage(+e.target.dataset.midi); }
            });
            // La bande « Note libre » : le nom se TAPE aussi (« dès la définition d'une note ») — C, Eb3, F#4… ; Entrée ajoute la note. Les puces et l'octave restent.
            const saisie = document.getElementById('sq-libre-saisie');
            if (saisie) {
                saisie.addEventListener('input', () => {
                    const m = lireNomNote(saisie.value, this.libre.octave);
                    if (m == null) { saisie.classList.add('invalide'); return; }
                    saisie.classList.remove('invalide');
                    const n = noteDe(m);
                    this.libre.note = n.note; this.libre.octave = n.octave;
                    this.majBandeLibre(true);
                });
                saisie.addEventListener('keydown', (e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') { e.preventDefault(); if (!saisie.classList.contains('invalide') && saisie.value.trim()) this.ajouterLigneLibre(); }
                    else if (e.key === 'Escape') { e.preventDefault(); this.ouvrirBandeLibre(false); }
                });
                saisie.addEventListener('change', () => { if (!saisie.classList.contains('invalide')) this.jouerMidi(this.midiLibre()); });
            }
            // CLIC DROIT SUR UNE NOTE (12/11 : « si je veux scinder : clic droit / scinder la note ») : son menu. Ailleurs dans la grille, le menu du navigateur n'a
            // rien à faire non plus. Au doigt, l'appui long ouvre le même menu (surAppui) ; sur Android l'évènement natif arrive aussi : même chemin.
            this.grille.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                const el = e.target.closest('.sq-case.on');
                if (el) this.ouvrirMenuNote(el, e.clientX, e.clientY);
            });
            // DOUBLE-CLIC SUR UNE NOTE = L'EFFACER (ordinateur ; essai du 23/12, EF-11 : aucun geste direct pour effacer, et le double-clic ouvrait le même menu que le clic droit). Un double-clic
            // dans le VIDE vient de poser la note : il ne l'efface pas.
            this.grille.addEventListener('dblclick', (e) => {
                if (this.modeTel() || e.ctrlKey || e.metaKey || e.shiftKey || performance.now() - (this._poseeA || -1e9) < 700) return;
                const el = e.target.closest && e.target.closest('.sq-case.on');
                const n = el && el.dataset.r != null ? this.noteDe({ c: +el.dataset.c, k: +el.dataset.k, midi: this.midiDeLigne(+el.dataset.c, +el.dataset.r) }) : null;
                if (!n) return;
                this.sel = [{ c: n.c, k: n.d, midi: n.midi }];
                this.supprimerSelection();
            });
            const menu = document.getElementById('sq-menu-note');
            if (menu) menu.addEventListener('click', (e) => {
                // Le relâchement de l'appui long qui a ouvert le menu n'arrive pas jusqu'ici : voir garderMenusAppuiLong (script.js).
                const b = e.target.closest('button[data-sq-acte]');
                if (b && !b.disabled) this.agirNote(b.dataset.sqActe);
            });
            // CLIC DROIT SUR UN RYTHME (L3) : son menu — Modifier ce schéma, Supprimer cette forme (confirmation) ou Masquer ce rythme ; sur « + » : Créer / Enregistrer une forme.
            // Au téléphone (appui long, L7 plus tard) rien ne change : le schéma s'ouvre directement, « À la main » n'a pas de menu.
            this.racine.addEventListener('contextmenu', (e) => {
                const b = e.target.closest('[data-sq-motif]');
                if (!b) return;
                if (this.modeTel()) { if (b.dataset.sqMotif === 'main') return; e.preventDefault(); e.stopPropagation(); this.ouvrirSchema(b.dataset.sqMotif); return; }
                e.preventDefault();
                e.stopPropagation();
                this.ouvrirMenuRythme(b, e.clientX, e.clientY);
            });
            const menuRythme = document.getElementById('sq-menu-rythme');
            if (menuRythme) menuRythme.addEventListener('click', (e) => { const a = (e.composedPath ? e.composedPath() : [e.target]).find(x => x.matches && x.matches('button[data-a]')); if (a) this.agirMenuRythme(a); });
            // La popover du signet : clics (le formulaire redessine : composedPath), peinture de la grille de « Créer une forme », Entrée / Échap dans le champ de nom.
            const biblio = document.getElementById('sq-biblio');
            if (biblio) {
                biblio.addEventListener('click', (e) => this.surBiblio(e));
                biblio.addEventListener('pointerdown', (e) => {
                    const t = (e.composedPath ? e.composedPath() : [e.target]).find(x => x.matches && x.matches('.bi-case'));
                    if (!t || e.button !== 0 || !this.biblio || !this.biblio.creation) return;
                    e.preventDefault();
                    const pos = +t.dataset.biP, k = +t.dataset.biK, E = this.biblio.creation.etat;
                    this._peinture = { mode: E.on.has(cle(pos, k)) ? 'off' : 'on', fait: new Set(), derniere: null };
                    this.peindreCreation(pos, k);
                });
                biblio.addEventListener('pointerover', (e) => {
                    const t = e.target.closest && e.target.closest('.bi-case');
                    if (t && this._peinture && e.buttons & 1) this.peindreCreation(+t.dataset.biP, +t.dataset.biK);
                });
                window.addEventListener('pointerup', () => { this._peinture = null; });
                // Un nom vide ne s'enregistre pas : « Enregistrer » se grise (enregistrer comme créer une forme).
                biblio.addEventListener('input', (e) => { if (e.target.id !== 'sq-biblio-nom') return; const ok = biblio.querySelector('.bi-ok'); if (ok) ok.disabled = !e.target.value.trim(); });
                biblio.addEventListener('keydown', (e) => {
                    if (e.target.id !== 'sq-biblio-nom') return;
                    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.surBiblio({ composedPath: () => [biblio.querySelector('.bi-ok')], target: biblio.querySelector('.bi-ok') }); }
                    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.fermerBiblio(); const b = document.getElementById('sq-forme-enregistrer'); if (b) b.focus(); }
                });
            }
            // Les champs de nom : Entrée valide, Échap annule (et rien d'autre de l'appli ne réagit à ces touches pendant qu'on tape).
            const touches = (id, valider, annuler) => {
                const champ = document.getElementById(id);
                if (!champ) return;
                champ.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); valider(); }
                    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); annuler(); }
                });
            };
            touches('sq-schema-nom', () => this.enregistrerSchema(), () => this.fermerSchema());
            // Échap dans une bande ouverte (hors champ) la referme.
            this.racine.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (this.schema) { e.stopPropagation(); this.fermerSchema(); }
                else if (this.libre.ouvert) { e.stopPropagation(); this.ouvrirBandeLibre(false); }
            });
            // Échap pendant un glisser : le geste est ANNULÉ, les notes reviennent où elles étaient (essai du 20/11, ES-11 : la note était posée au lâcher). Le geste
            // n'a écrit que sous UNE annulation : on la défait, puis le relâchement n'écrit plus rien.
            // (« Immediate » : l'écouteur suivant, qui vide la sélection, est sur le même document ; les notes choisies le restent après un geste abandonné.)
            document.addEventListener('keydown', (e) => {
                const g = this._geste;
                if (e.key !== 'Escape' || !g || !this.estOuvert() || this.modeTel()) return;
                if (g.type === 'deplace' && g.bouge) {
                    // Un déplacement n'écrit qu'AU RELÂCHÉ : il suffit d'oublier le geste (et de ranger le fantôme).
                    e.stopImmediatePropagation(); e.preventDefault();
                    this.annulerGeste();
                    return;
                }
                if (g.type === 'lasso') { e.stopImmediatePropagation(); e.preventDefault(); this.sel = g.avant; this.annulerGeste(); this.marquerSelection(); return; }
                if (g.type === 'boucle' && g.avant) {
                    // Un tracé de la plage orange : Échap l'abandonne et remet la plage d'avant (essai du 23/12 ; avant, il l'effaçait et le tracé la refaisait aussitôt).
                    e.stopImmediatePropagation(); e.preventDefault();
                    const bande = this.grille.querySelector('.sq-boucle'); if (bande) bande.style.clipPath = '';
                    this._geste = null; this.retirerTrace();
                    this.app.restaurerPlage(g.avant);
                    return;
                }
                if (g.trace && !g.annulationPosee) {
                    // Un tracé au pixel (création ou étirement d'une note) n'a RIEN écrit avant le relâchement : Échap retire la barre et oublie le geste (essai du 23/12 :
                    // la touche ne faisait rien, la note était posée au lâcher malgré Échap).
                    e.stopImmediatePropagation(); e.preventDefault();
                    this.annulerGeste();
                    return;
                }
                if (!g.annulationPosee) return;
                e.stopImmediatePropagation(); e.preventDefault();
                this.annulerGeste();
                this.app.undo();
            }, true);
            // La grille défile PENDANT un tracé (molette, barre de défilement) : la barre est posée sur la page, elle ne suit pas toute seule. On remesure les cases et on la repose
            // sous le pointeur, sinon elle resterait à l'ancienne hauteur, loin de la ligne où la note sera posée (essai du 23/12).
            document.addEventListener('scroll', () => {
                const g = this._geste;
                if (!g || !g.trace || !g.cases || g.xTrace == null || !this.estOuvert() || this.modeTel()) return;
                g.cases.forEach(q => { q.rect = q.el.getBoundingClientRect(); });
                if (g.type === 'etire-groupe') this.tracerGroupe(g, g.xTrace); else if (g.etire) this.tracerEtirement(g, g.xTrace); else this.tracerPeinture(g, g.xTrace);
            }, true);
            // FLÈCHES (amélioration 6) : les notes choisies bougent d'une croche (← →) ou d'une ligne (↑ ↓), comme avec la souris, sous une annulation.
            document.addEventListener('keydown', (e) => {
                if (!this.sel.length || !this.estOuvert() || this.modeTel() || e.ctrlKey || e.metaKey || e.altKey) return;
                const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
                if (!dir) return;
                const a = document.activeElement;
                if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
                e.stopPropagation(); e.preventDefault();
                if (!this.deplacer(dir[0], dir[1]) && this.app.flashHint) this.app.flashHint(this.messageRefus());
            }, true);
            // Échap sans geste en cours : la sélection de notes (Ctrl+A, lasso, clics) se vide (essai du 20/11, EB-19 : « Échap ne désélectionne pas »). Seulement si des notes
            // sont choisies : sinon la touche garde son rôle ordinaire (fermer une fenêtre, quitter la modification).
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape' || this._geste || !this.sel.length || !this.estOuvert() || this.modeTel()) return;
                const a = document.activeElement;
                if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
                e.stopPropagation(); e.preventDefault();
                this.sel = []; this.marquerSelection();
            }, true);
            // Ctrl / Cmd + A : toutes les notes du séquenceur sont choisies (ES-12 : il sélectionnait tout le texte de la page).
            document.addEventListener('keydown', (e) => {
                if (!(e.ctrlKey || e.metaKey) || (e.key !== 'a' && e.key !== 'A') || !this.estOuvert() || this.modeTel()) return;
                const a = document.activeElement;
                if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
                e.stopPropagation(); e.preventDefault();
                const tous = [];
                this.grille.querySelectorAll('.sq-case.on').forEach(el => {
                    if (!el.querySelector('.sq-note')) return;   // le début d'une note seulement
                    const c = +el.dataset.c, r = +el.dataset.r, k = +el.dataset.k;
                    if (Number.isNaN(r)) return;
                    tous.push({ c, k, midi: this.midiDeLigne(c, r) });
                });
                this.sel = tous;
                this.marquerSelection();
            }, true);
            // Ctrl / Cmd + C / V sur des NOTES choisies : on copie les notes, pas l'accord (essai du 20/11, EB-06 : Ctrl+V insérait un accord entier dans la grille, 6 mesures -> 7).
            // Le collage garde le temps des notes et va dans l'accord choisi, ou le suivant (voir collerNotes).
            document.addEventListener('keydown', (e) => {
                if (!(e.ctrlKey || e.metaKey) || e.altKey || !this.estOuvert() || this.modeTel()) return;
                const k = e.key.toLowerCase();
                if (k !== 'c' && k !== 'v') return;
                const a = document.activeElement;
                if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
                if (k === 'c') {
                    if (!this.sel.length) return;   // aucune note choisie : Ctrl+C garde son rôle (copier l'accord de la grille)
                    e.stopPropagation(); e.preventDefault();
                    this.copierNotes();
                    return;
                }
                if (!this.presseNotes || !this.presseNotes.length || this.app.clipboard !== this._refPressePapiers) return;   // un accord a été copié depuis : Ctrl+V reste le sien
                e.stopPropagation(); e.preventDefault();
                this.collerNotes();
            }, true);
            // Suppr / Retour arrière supprime les notes choisies (L2). En capture : sinon l'appli supprimerait l'ACCORD choisi dans la grille.
            document.addEventListener('keydown', (e) => {
                if (!this.sel.length || !this.estOuvert() || this.modeTel() || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
                const a = document.activeElement;
                if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
                e.stopPropagation(); e.preventDefault();
                this.supprimerSelection();
            }, true);
            if (this.bouton) this.bouton.addEventListener('click', () => this.basculer());
            const fermer = document.getElementById('sq-fermer');
            if (fermer) fermer.addEventListener('click', () => this.basculer(false));
            this.brancherPoignee();
            this.brancherPoigneeLargeur();
            this.brancherReglages();
            window.addEventListener('resize', () => { this.synchroniser(); this.majNomsRythmes(); this.ajusterBarre(); });
            // Le tiroir des diagrammes change de taille (poignée, clavier ou guitare allumés) : la place libre du séquenceur change avec lui.
            const tiroir = document.getElementById('vues-tiroir');
            if (tiroir && window.ResizeObserver) new ResizeObserver(() => this.limiterHauteur()).observe(tiroir);
            // La grille change de taille (largeur de la fenêtre, hauteur des cases, fenêtre du navigateur) : le trait sous la ligne montrée la suit.
            const hote = document.getElementById('progression-sections');
            if (hote && window.ResizeObserver) new ResizeObserver(() => this.majTrait()).observe(hote);
            // Premier dessin APRÈS la construction de l'appli (une micro-tâche plus tard) : pendant celle-ci, l'état qu'il lit n'est pas encore entier.
            Promise.resolve().then(() => this.synchroniser());
        }

        surClic(e) {
            const nomLibre = e.target.closest && e.target.closest('.sq-libre-nom');
            if (nomLibre && this.racine.contains(nomLibre) && !this.modeTel()) { this.ouvrirRenommage(+nomLibre.dataset.midi); return; }
            const b = e.target.closest('button');
            if (!b || !this.racine.contains(b) || b.disabled) return;
            // JAMAIS INERTE (L1c, 14/11) : un bouton qui agit sur UN accord, sans accord choisi, choisit d'abord celui que le séquenceur montre — pour qu'on voie dans la grille ce
            // qui va être modifié. (« Toute la partie » agit sur tous les accords : rien à choisir.)
            if (!this.modeTel() && this._i != null && this.app.selectedIndex == null
                && (b.id === 'sq-copier' || b.id === 'sq-coller' || b.id === 'sq-effacer' || (b.dataset.sqMotif && this.porteeEffective() === 'accord'))) this.choisirSansJouer(this._i);
            if (b.id === 'sq-ligne-prec') { this.allerLigne(-1); return; }
            if (b.id === 'sq-ligne-suiv') { this.allerLigne(1); return; }
            if (b.dataset.sqMotif) { this.appliquerMotif(b.dataset.sqMotif); return; }
            if (b.dataset.sqSuppr) { this.supprimerForme(b.dataset.sqSuppr); return; }
            if (b.dataset.sqNote) { this.libre.note = b.dataset.sqNote; this.majBandeLibre(); this.jouerMidi(this.midiLibre()); return; }
            if (b.dataset.sqSchema) { this.basculerSchema(+b.dataset.sqSchema, +b.dataset.k); return; }
            if (b.classList.contains('sq-libre-btn')) { this.ouvrirBandeLibre(!this.libre.ouvert); return; }
            if (b.classList.contains('sq-libre-retirer')) { this.retirerLigneLibre(+b.dataset.midi); return; }
            switch (b.id) {
                case 'sq-portee-partie': this.portee = 'partie'; ecrireLocal(CLE_PORTEE, 'partie'); this.rafraichir(); break;
                case 'sq-portee-accord': this.portee = 'accord'; ecrireLocal(CLE_PORTEE, 'accord'); this.rafraichir(); break;
                case 'sq-vue-voix': this.changerVue('voix'); break;
                case 'sq-vue-notes': this.changerVue('notes'); break;
                case 'sq-niveau-doux': case 'sq-niveau-normal': case 'sq-niveau-fort': this.appliquerNiveau(b.dataset.niveau); break;
                case 'sq-dessin': this.basculerDessin(); break;
                case 'sq-note-effacer': this.supprimerSelection(); break;
                case 'sq-note-fini': this.sel = []; this.marquerSelection(); break;
                case 'sq-copier': this.copier(); break;
                case 'sq-coller': this.coller(); break;
                case 'sq-effacer': this.effacer(); break;
                case 'sq-forme-enregistrer': this.basculerBiblio(); break;
                case 'sq-rythmes-retablir': this.retablirRythmes(); break;
                case 'sq-libre-moins': this.libre.octave = Math.max(1, this.libre.octave - 1); this.majBandeLibre(); this.jouerMidi(this.midiLibre()); break;
                case 'sq-libre-plus': this.libre.octave = Math.min(6, this.libre.octave + 1); this.majBandeLibre(); this.jouerMidi(this.midiLibre()); break;
                case 'sq-libre-ajouter': this.ajouterLigneLibre(); break;
                case 'sq-libre-annuler': this.ouvrirBandeLibre(false); break;
                case 'sq-schema-ecouter': this.ecouterSchema(); break;
                case 'sq-schema-enregistrer': this.enregistrerSchema(); break;
                case 'sq-schema-annuler': this.fermerSchema(); break;
                case 'sq-schema-retablir': this.retablirMotif(); break;
                case 'sq-schema-supprimer': { const id = this.schema && this.schema.id; this.fermerSchema(); if (id) this.supprimerForme(id); break; }
            }
        }

        // ---- Formes enregistrées, menu des rythmes, popover du signet (L3, 14/11) --------------------------------------------------------------
        // Les rythmes fournis masqués par l'utilisateur, par appareil.
        // Les noms des rythmes dans la barre : réglage de l'appareil (Paramètres › Affichage), sinon oui au-dessus de 1340 px (la barre tient alors sur une ligne).
        nomsRythmes() { const v = lireLocal(CLE_NOMS_RYTHMES); return v === '1' ? true : v === '0' ? false : window.innerWidth >= 1340; }
        reglerNomsRythmes(on) { ecrireLocal(CLE_NOMS_RYTHMES, on ? '1' : '0'); this.majNomsRythmes(); }
        majNomsRythmes() { if (this.racine) this.racine.classList.toggle('sans-noms-rythmes', !this.nomsRythmes()); }
        masques() { try { return new Set(JSON.parse(lireLocal(CLE_MASQUES) || '[]')); } catch (e) { return new Set(); } }
        poserMasques(set) { ecrireLocal(CLE_MASQUES, JSON.stringify([...set])); this.rafraichir(); }
        masquerRythme(id) { if (!MOTIF_PAR_ID[id] || id === 'main') return; const m = this.masques(); m.add(id); this.poserMasques(m); this.app.flashHint && this.app.flashHint('Rythme masqué : le signet les retrouve tous'); }
        retablirRythmes() { this.poserMasques(new Set()); }

        // Le MENU d'un rythme (clic droit) : Modifier ce schéma… / Supprimer cette forme (confirmation dans le menu) ou Masquer ce rythme ; sur « + » : Créer / Enregistrer une forme.
        ouvrirMenuRythme(b, x, y) {
            const menu = document.getElementById('sq-menu-rythme');
            if (!menu) return;
            const id = b.dataset.sqMotif, m = motifParId(id);
            if (id !== 'main' && !m) return;
            this._menuRythme = id;
            const nom = id === 'main' ? '+' : m.nom;
            const titre = id === 'main' ? 'Formes' : `Rythme « ${escapeHtml(nom)} »`;
            const items = id === 'main'
                ? '<button type="button" role="menuitem" data-a="creer">Créer une forme…</button><button type="button" role="menuitem" data-a="enregistrer">Enregistrer la forme…</button>'
                : '<button type="button" role="menuitem" data-a="modifier">Modifier ce schéma…</button>'
                    + (m.forme ? '<button type="button" role="menuitem" class="danger" data-a="supprimer">Supprimer cette forme</button>' : '<button type="button" role="menuitem" class="danger" data-a="masquer">Masquer ce rythme</button>');
            menu.innerHTML = `<div class="titre">${titre}</div>${items}`;
            menu.hidden = false;
            const larg = menu.offsetWidth, haut = menu.offsetHeight;
            menu.style.left = Math.max(8, Math.min(x, window.innerWidth - larg - 8)) + 'px';
            menu.style.top = Math.max(8, Math.min(y, window.innerHeight - haut - 8)) + 'px';
        }
        fermerMenuRythme() { const menu = document.getElementById('sq-menu-rythme'); if (menu) menu.hidden = true; this._menuRythme = null; }
        agirMenuRythme(a) {
            const id = this._menuRythme, act = a.dataset.a;
            if (!id) return;
            if (act === 'supprimer' && !a.classList.contains('confirme')) {   // la suppression d'une forme est DÉFINITIVE : un deuxième clic la confirme
                a.classList.add('confirme'); a.textContent = 'Confirmer la suppression'; return;
            }
            this.fermerMenuRythme();
            if (act === 'modifier') this.ouvrirSchema(id);
            else if (act === 'supprimer') this.supprimerForme(id);
            else if (act === 'masquer') this.masquerRythme(id);
            else if (act === 'creer') this.ouvrirBiblio('creer');
            else if (act === 'enregistrer') this.ouvrirBiblio('enregistrer');
        }

        // LA POPOVER DU SIGNET : tous les rythmes (vignette + nom ; les masqués portent « masqué · afficher » ; « Mes formes » au-dessus des formes), puis « ＋ Enregistrer la forme… »
        // et « ＋ Créer une forme… » qui y ouvrent leur petit formulaire. Aucune phrase d'aide : l'information est dans les infobulles.
        basculerBiblio() { const o = document.getElementById('sq-biblio'); if (o && !o.hidden) this.fermerBiblio(); else this.ouvrirBiblio('liste'); }
        // Les rythmes types que la fenêtre d'accord (onglet Rythme, L6b) montre : Libre, puis les fournis non masqués, avec leur vignette ; « autres » = ce qui n'y est pas
        // (les formes de l'utilisateur et les fournis masqués), pour « Autres +n ».
        rythmesPourBulle() {
            const masq = this.masques();
            // Séquenceur fermé, `_i` n'est pas encore posé : on lit l'accord choisi directement (bug A-03 : aucune forme n'était marquée, puis
            // « Plaqué » apparaissait 300 ms après l'ouverture du séquenceur).
            let d = null;
            if (this._i != null) d = this.accord(this._i);
            else { const cb = this.cible(); d = cb.i != null ? cb.accords[cb.i] : null; }
            const actuel = d ? motifActuel(d) : null;
            const liste = MOTIFS.filter(m => m.id === 'main' || !masq.has(m.id)).sort((x, y) => (y.id === 'main') - (x.id === 'main')).map(m => ({ id: m.id, nom: m.id === 'main' ? 'Libre' : m.nom, vignette: vignetteHtml(m), actif: m.id === actuel }));
            const masques = MOTIFS.filter(m => m.id !== 'main' && masq.has(m.id)).length;
            return { liste, autres: formesUtilisateur().length + masques };
        }
        ouvrirBiblio(vue = 'liste', ancreVoulue = null) {
            const pop = document.getElementById('sq-biblio'), ancre = ancreVoulue || document.getElementById('sq-forme-enregistrer');
            if (!pop || !ancre) return;
            // Enregistrer une forme agit sur l'accord choisi : sans accord choisi, celui que le séquenceur vise (jamais inerte) ; la partie vide n'en a pas.
            if (vue === 'enregistrer') {
                if (this._i == null) { this.app.flashHint && this.app.flashHint('Ajoute d\'abord un accord pour en enregistrer la forme'); return; }
                if (this.app.selectedIndex == null) this.choisirSansJouer(this._i);
            }
            this.biblio = { vue };
            if (vue === 'creer') this.biblio.creation = { lignes: 4, etat: { info: { croches: 8 }, on: new Set(), soude: new Set(), niveaux: new Map() } };
            this.dessinerBiblio();
            pop.hidden = false;
            const r = ancre.getBoundingClientRect(), larg = pop.offsetWidth;
            pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - larg - 8)) + 'px';
            // Le séquenceur est en bas de l'écran : la popover s'ouvre AU-DESSUS du signet (sans le recouvrir) quand elle ne tient pas dessous.
            const h = pop.offsetHeight;
            pop.style.top = (r.bottom + 6 + h <= window.innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - h - 8)) + 'px';
            const champ = pop.querySelector('input'); if (champ) { champ.focus(); champ.select(); }
        }
        fermerBiblio() { const pop = document.getElementById('sq-biblio'); if (pop) pop.hidden = true; this.biblio = null; this._peinture = null; }
        nomDeForme() {
            const pris = new Set(formesUtilisateur().map(f => f.nom));
            let n = 1;
            while (pris.has('Forme ' + n)) n++;
            return 'Forme ' + n;
        }
        dessinerBiblio() {
            const pop = document.getElementById('sq-biblio'), B = this.biblio;
            if (!pop || !B) return;
            const masq = this.masques(), actuel = this._i != null ? motifActuel(this.accord(this._i)) : null;
            const ligne = (id) => {
                const m = motifParId(id);
                if (!m) return '';
                const cache = masq.has(id), etat = cache ? 'masqué · afficher' : (id === actuel ? 'actif' : '');
                return `<button type="button" class="bi-item" data-bi-id="${escapeHtml(id)}" aria-pressed="${id === actuel}"><span class="sq-vignette" aria-hidden="true">${vignetteHtml(m)}</span><span class="bi-nom">${escapeHtml(m.nom)}</span><span class="bi-etat">${etat}</span></button>`;
            };
            if (B.vue === 'liste') {
                const formes = formesUtilisateur();
                const tip = this._i == null ? ' title="Ajoute d\'abord un accord"' : '';
                pop.innerHTML = MOTIFS.filter(m => m.id !== 'main').map(m => ligne(m.id)).join('')
                    + (formes.length ? '<div class="bi-sec">Mes formes</div>' + formes.map(f => ligne(f.id)).join('') : '')
                    + `<div class="bi-actions"><button type="button" class="bi-item" data-bi-a="enregistrer"${tip}${this._i == null ? ' disabled' : ''}>＋ Enregistrer la forme…</button><button type="button" class="bi-item" data-bi-a="creer">＋ Créer une forme…</button></div>`;
            } else if (B.vue === 'enregistrer') {
                const d = this.accord(this._i), nom = flatTight(chordDe(d).getLabel(this.app.useFlatsForRoot(d.root)));
                pop.innerHTML = `<div class="bi-titre">Enregistrer la forme · ${escapeHtml(nom)}</div><input id="sq-biblio-nom" class="bi-champ" type="text" autocomplete="off" maxlength="40" aria-label="Nom de la forme" value="${escapeHtml(this.nomDeForme())}">`
                    + '<div class="bi-pied"><button type="button" class="btn-sec" data-bi-a="liste">Annuler</button><button type="button" class="btn-sec bi-ok" data-bi-a="valider-enregistrer">Enregistrer</button></div>';
            } else {
                const C = B.creation, p = [];
                const noms = C.lignes === 3 ? ['Aiguë', 'Milieu', 'Grave'] : ['Aiguë', '3e note', '2e note', 'Grave'];
                for (let r = 0; r < C.lignes; r++) {
                    const pos = C.lignes - 1 - r;
                    for (let k = 0; k < 8; k++) {
                        const c = cle(pos, k), lit = C.etat.on.has(c), sg = lit && C.etat.soude.has(c), sd = lit && C.etat.soude.has(cle(pos, k + 1)) && C.etat.on.has(cle(pos, k + 1));
                        p.push(`<button type="button" class="bi-case${lit ? ' on' : ''}${sg ? ' g' : ''}${sd ? ' d' : ''}${k % 2 === 0 ? ' temps' : ''}" data-bi-p="${pos}" data-bi-k="${k}" aria-pressed="${lit}" aria-label="${noms[r]}, croche ${k + 1}"></button>`);
                    }
                }
                pop.innerHTML = `<div class="bi-titre">Créer une forme</div>`
                    + `<div class="bi-seg" role="group" aria-label="Nombre de lignes"><button type="button" data-bi-lignes="3" aria-pressed="${C.lignes === 3}" title="Triade : trois lignes">Triade · 3</button><button type="button" data-bi-lignes="4" aria-pressed="${C.lignes === 4}" title="Tétrade : quatre lignes">Tétrade · 4</button></div>`
                    + `<div class="bi-grille" data-lignes="${C.lignes}">${p.join('')}</div>`
                    + `<input id="sq-biblio-nom" class="bi-champ" type="text" autocomplete="off" maxlength="40" aria-label="Nom de la forme" value="${escapeHtml(B.nomCree || this.nomDeForme())}">`
                    + '<div class="bi-pied"><button type="button" class="btn-sec" data-bi-a="effacer">Effacer</button><button type="button" class="btn-sec" data-bi-a="liste">Annuler</button><button type="button" class="btn-sec bi-ok" data-bi-a="valider-creer">Enregistrer</button></div>';
            }
        }
        surBiblio(e) {
            const t = (e.composedPath ? e.composedPath() : [e.target]).find(x => x.matches && x.matches('button'));   // un clic qui redessine détache sa cible : composedPath
            const B = this.biblio;
            if (!t || !B || t.disabled) return;
            if (t.dataset.biId) {
                const id = t.dataset.biId, m = this.masques();
                if (m.has(id)) { m.delete(id); ecrireLocal(CLE_MASQUES, JSON.stringify([...m])); }   // « masqué · afficher » : elle revient dans la barre, et s'applique
                this.fermerBiblio();
                if (this._i != null && this.app.selectedIndex == null) this.choisirSansJouer(this._i);
                this.appliquerMotif(id);
                this.rafraichir();
                return;
            }
            if (t.dataset.biLignes) { B.creation.lignes = +t.dataset.biLignes; B.nomCree = (document.getElementById('sq-biblio-nom') || {}).value; this.dessinerBiblio(); return; }
            const a = t.dataset.biA;
            if (a === 'liste') { this.ouvrirBiblio('liste'); return; }
            if (a === 'enregistrer') { this.ouvrirBiblio('enregistrer'); return; }
            if (a === 'creer') { this.ouvrirBiblio('creer'); return; }
            if (a === 'effacer') { B.creation.etat = { info: { croches: 8 }, on: new Set(), soude: new Set(), niveaux: new Map() }; B.nomCree = (document.getElementById('sq-biblio-nom') || {}).value; this.dessinerBiblio(); return; }
            if (a === 'valider-enregistrer') this.enregistrerForme((document.getElementById('sq-biblio-nom') || {}).value);
            if (a === 'valider-creer') this.creerForme((document.getElementById('sq-biblio-nom') || {}).value);
        }
        // Peindre dans la grille de « Créer une forme » : un clic pose ou enlève une croche, un glissé peint UNE note tenue (croches voisines soudées).
        peindreCreation(pos, k) {
            const C = this.biblio && this.biblio.creation, E = C && C.etat, g = this._peinture;
            if (!E || !g) return;
            if (g.fait.has(pos + ':' + k)) return;
            g.fait.add(pos + ':' + k);
            const c = cle(pos, k);
            if (g.mode === 'on') { if (!E.on.has(c)) poserCroche(E, pos, k, true); if (g.derniere && g.derniere.pos === pos && Math.abs(k - g.derniere.k) === 1) souder(E, pos, Math.max(k, g.derniere.k)); g.derniere = { pos, k }; }
            else if (E.on.has(c)) couperCroche(E, pos, k);
            this.majGrilleCreation();
        }
        // Les cases de la grille de « Créer une forme » relues dans l'état, SANS les remplacer : un redessin pendant l'appui détacherait la cible avant que la fermeture « au clic à
        // côté » (this._popups) ne la regarde, et la popover se refermerait sous le doigt.
        majGrilleCreation() {
            const E = this.biblio && this.biblio.creation && this.biblio.creation.etat;
            if (!E) return;
            document.querySelectorAll('#sq-biblio .bi-case').forEach(b => {
                const pos = +b.dataset.biP, k = +b.dataset.biK, c = cle(pos, k), lit = E.on.has(c);
                b.classList.toggle('on', lit);
                b.classList.toggle('g', lit && E.soude.has(c));
                b.classList.toggle('d', lit && E.soude.has(cle(pos, k + 1)) && E.on.has(cle(pos, k + 1)));
                b.setAttribute('aria-pressed', String(lit));
            });
        }
        // La forme créée de zéro, PAR POSITION comme formeDepuisEtat : une triade ([L0, L1, L1, L2]) ou une tétrade ([L0, L1, L2, L3]) ; le format a quatre positions.
        creerForme(nom) {
            const f = magasin(), B = this.biblio, C = B && B.creation;
            nom = (nom || '').trim();
            if (!f || !C || !nom) return;
            const brut = { v: [], s: [], n: [] };
            for (let p = 0; p < C.lignes; p++) {
                const v = [], s = [], n = {};
                for (let k = 0; k < 8; k++) { const c = cle(p, k); if (!C.etat.on.has(c)) continue; v.push(k); if (C.etat.soude.has(c)) s.push(k); else if (C.etat.niveaux.has(c)) n[k] = C.etat.niveaux.get(c); }
                brut.v[p] = v; brut.s[p] = s; brut.n[p] = n;
            }
            const ordre = C.lignes === 3 ? [0, 1, 1, 2] : [0, 1, 2, 3];
            const dessin = { v: ordre.map(p => brut.v[p].slice()), s: ordre.map(p => brut.s[p].slice()), n: ordre.map(p => ({ ...brut.n[p] })) };
            if (!dessin.v.some(l => l.length)) { this.app.flashHint && this.app.flashHint('Pose au moins une croche pour créer une forme'); return; }
            const forme = f.enregistrer({ id: f.nouvelId(), type: 'forme', nom, v: dessin.v, s: dessin.s, n: dessin.n });
            this.fermerBiblio();
            if (forme && this.app.flashHint) this.app.flashHint(`Forme « ${forme.nom} » créée`);
        }
        // Enregistrer le rythme de l'accord choisi comme forme (nom saisi dans la popover).
        enregistrerForme(nomSaisi) {
            const f = magasin();
            const nom = (nomSaisi || '').trim();
            if (!nom || !f || this._i == null) return;
            const dessin = formeDepuisEtat(this._etats[this._i]);
            const forme = f.enregistrer({ id: f.nouvelId(), type: 'forme', nom, v: dessin.v, s: dessin.s, n: dessin.n });
            this.fermerBiblio();
            if (!forme) return;
            // L'accord dont on vient de prendre la forme la suit désormais (ses notes sont déjà les siennes : rien n'est réécrit).
            const e = this._etats[this._i];
            this.ecrireSansProposer(new Map([[this._i, { etat: e, motif: forme.id }]]));
            this.app.flashHint && this.app.flashHint(`Forme « ${forme.nom} » enregistrée`);
        }
        // ---- La roue des réglages du séquenceur (L3) --------------------------------------------------------------------------------------------
        // Popover aux composants de Paramètres : hauteur des barres (14 à 48 px, « Auto » = adaptée au nombre de lignes), largeur des croches (14 à 60 px, 34 par défaut), ce
        // qu'écrivent les barres (Rien | Notes | Degrés), règle des temps, Rétablir. Par appareil. La hauteur et la largeur sont celles de Paramètres › Affichage et de la poignée.
        basculerReglages() { const p = document.getElementById('sq-reglages-pop'); if (p && !p.hidden) this.fermerReglages(); else this.ouvrirReglages(); }
        ouvrirReglages() {
            const pop = document.getElementById('sq-reglages-pop'), b = document.getElementById('sq-reglages');
            if (!pop || !b) return;
            this.dessinerReglages();
            pop.hidden = false;
            b.setAttribute('aria-expanded', 'true');
            this.placerReglages();
        }
        // Posée au-dessus de la roue, sans jamais recouvrir la barre d'outils : relue à chaque changement (la hauteur des barres déplace toute la barre).
        placerReglages() {
            const pop = document.getElementById('sq-reglages-pop'), b = document.getElementById('sq-reglages');
            if (!pop || !b || pop.hidden) return;
            const r = b.getBoundingClientRect();
            pop.style.left = Math.max(8, Math.min(r.right - pop.offsetWidth, window.innerWidth - pop.offsetWidth - 8)) + 'px';
            pop.style.top = Math.max(8, r.top - pop.offsetHeight - 8) + 'px';
        }
        fermerReglages() { const p = document.getElementById('sq-reglages-pop'), b = document.getElementById('sq-reglages'); if (p) p.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); }
        dessinerReglages() {
            const pop = document.getElementById('sq-reglages-pop');
            if (!pop) return;
            const h = this.hauteurLigne();
            const seg = [['rien', 'Rien'], ['notes', 'Notes'], ['degres', 'Degrés']].map(([m, t]) => `<button type="button" role="radio" data-sq-contenu="${m}" aria-checked="${this.contenu === m}">${t}</button>`).join('');
            pop.innerHTML = `<h3 class="settings-group-title">Séquenceur</h3>
                ${this.estOrdinateur() ? `<div class="settings-toggle-row"><label for="sq-r-partie" title="Montrer tous les accords de la partie, au lieu de la ligne de la grille">Toute la partie</label><button type="button" id="sq-r-partie" class="switch" role="switch" aria-checked="${this.partieEntiere}" aria-label="Montrer toute la partie"><span class="switch-thumb"></span></button></div>
                <div class="settings-slider-sep"></div>` : ''}
                <div class="settings-slider-row"><div class="settings-slider-head"><label for="sq-r-hauteur">Hauteur des barres</label><span class="val" id="sq-r-hauteur-val">${h} px</span></div><input type="range" id="sq-r-hauteur" min="${LIGNE_MIN}" max="${LIGNE_MAX}" step="2" value="${h}"${this.auto ? ' disabled' : ''}></div>
                <div class="settings-toggle-row"><label for="sq-r-auto" title="Adapte la hauteur des barres au nombre de lignes : hautes en vue Accord, basses en vue Piano">Auto</label><button type="button" id="sq-r-auto" class="switch" role="switch" aria-checked="${this.auto}" aria-label="Hauteur des barres automatique"><span class="switch-thumb"></span></button></div>
                <div class="settings-slider-sep"></div>
                <div class="settings-slider-row"><div class="settings-slider-head"><label for="sq-r-croche">Largeur des croches</label><span class="val" id="sq-r-croche-val">${Math.min(this.croche, CROCHE_MAX_ROUE)} px</span></div><input type="range" id="sq-r-croche" min="${CROCHE_MIN}" max="${CROCHE_MAX_ROUE}" step="2" value="${Math.min(this.croche, CROCHE_MAX_ROUE)}"></div>
                <div class="settings-slider-sep"></div>
                ${this.pianoLarge() ? `<div class="settings-select-row"><label id="sq-r-oh-lbl" title="Vue Piano : combien d'octaves montrer au-dessus de la note la plus aiguë jouée">Octaves au-dessus</label><div class="settings-seg" role="radiogroup" aria-labelledby="sq-r-oh-lbl">${[0, 1, 2, 3].map(n => `<button type="button" role="radio" data-sq-oct="haut" data-valeur="${n}" aria-checked="${this.octHaut === n}">${n}</button>`).join('')}</div></div>
                <div class="settings-select-row"><label id="sq-r-ob-lbl" title="Vue Piano : octaves de plus sous la note la plus grave jouée (0 : cinq demi-tons)">Octaves en dessous</label><div class="settings-seg" role="radiogroup" aria-labelledby="sq-r-ob-lbl">${[0, 1, 2, 3].map(n => `<button type="button" role="radio" data-sq-oct="bas" data-valeur="${n}" aria-checked="${this.octBas === n}">${n}</button>`).join('')}</div></div>
                ` : ''}<div class="settings-select-row"><label id="sq-r-contenu-lbl" title="Ce qu'on écrit dans les barres : le nom de la note, son degré dans l'accord, ou rien">Barres</label><div class="settings-seg" role="radiogroup" aria-labelledby="sq-r-contenu-lbl">${seg}</div></div>
                <div class="settings-toggle-row"><label for="sq-r-regle" title="La règle des temps, au-dessus des barres (elle sert aussi à tirer une plage à boucler)">Règle</label><button type="button" id="sq-r-regle" class="switch" role="switch" aria-checked="${this.regle}" aria-label="Règle des temps"><span class="switch-thumb"></span></button></div>
                <div class="rb-pied"><button type="button" id="sq-r-retablir" class="btn-sec">Rétablir</button></div>`;
            this.placerReglages();
        }
        brancherProposition() {
            const ok = document.getElementById('proposition-nom-ok'), x = document.getElementById('proposition-nom-fermer');
            if (ok) ok.addEventListener('click', () => this.accepterRenommage());
            if (x) x.addEventListener('click', () => this.fermerProposition(true));
        }
        brancherReglages() {
            this.brancherProposition();
            const pop = document.getElementById('sq-reglages-pop'), roue = document.getElementById('sq-reglages');
            if (roue) roue.addEventListener('click', () => this.basculerReglages());
            if (!pop) return;
            pop.addEventListener('input', (e) => {
                if (e.target.id === 'sq-r-hauteur') { this.reglerHauteur(+e.target.value); pop.querySelector('#sq-r-hauteur-val').textContent = this.ligne + ' px'; this.placerReglages(); }
                else if (e.target.id === 'sq-r-croche') { this.croche = borner(+e.target.value, CROCHE_MIN, CROCHE_MAX_ROUE); ecrireLocal(CLE_CROCHE, String(this.croche)); this.poserColonnes(); pop.querySelector('#sq-r-croche-val').textContent = this.croche + ' px'; }
            });
            pop.addEventListener('click', (e) => {
                const t = (e.composedPath ? e.composedPath() : [e.target]).find(x => x.matches && x.matches('button'));
                if (!t) return;
                if (t.id === 'sq-r-auto') { this.auto = !this.auto; ecrireLocal(CLE_AUTO, this.auto ? '1' : '0'); this.poserLigne(); this.limiterHauteur(); this.dessinerReglages(); }
                else if (t.id === 'sq-r-partie') { this.partieEntiere = !this.partieEntiere; ecrireLocal(CLE_PARTIE, this.partieEntiere ? '1' : '0'); this.rafraichir(); this.dessinerReglages(); }
                else if (t.id === 'sq-r-regle') { this.regle = !this.regle; ecrireLocal(CLE_REGLE, this.regle ? '1' : '0'); this.rafraichir(); this.dessinerReglages(); }
                else if (t.dataset.sqOct) {
                    const n = +t.dataset.valeur;
                    if (t.dataset.sqOct === 'haut') { this.octHaut = n; ecrireLocal(CLE_OCT_HAUT, String(n)); } else { this.octBas = n; ecrireLocal(CLE_OCT_BAS, String(n)); }
                    this.rafraichir(); this.dessinerReglages();
                }
                else if (t.dataset.sqContenu) { this.contenu = t.dataset.sqContenu; ecrireLocal(CLE_CONTENU, this.contenu); this.rafraichir(); this.dessinerReglages(); }
                else if (t.id === 'sq-r-retablir') {
                    this.ligne = LIGNE_DEFAUT; this._ligneChoisie = false; this.croche = CROCHE_DEFAUT; this.contenu = 'notes'; this.regle = true; this.partieEntiere = false; this.auto = false; this.octHaut = 1; this.octBas = 0; ecrireLocal(CLE_OCT_HAUT, '1'); ecrireLocal(CLE_OCT_BAS, '0');
                    ecrireLocal(CLE_LIGNE, String(this.ligne)); ecrireLocal(CLE_LIGNE_CHOISIE, '0'); ecrireLocal(CLE_CROCHE, String(this.croche)); ecrireLocal(CLE_CONTENU, 'notes'); ecrireLocal(CLE_REGLE, '1'); ecrireLocal(CLE_PARTIE, '0'); ecrireLocal(CLE_AUTO, '0');
                    this.rafraichir(); this.dessinerReglages();
                }
            });
        }

        // Supprimer une forme : elle disparaît partout (synchro-formes.js) ; les accords qui la suivaient gardent leurs notes et passent « À la main »
        // (motifActuel ne la trouve plus).
        supprimerForme(id) {
            const f = magasin();
            if (!f) return;
            const x = f.lire(id);
            if (!x || x.type !== 'forme') return;
            if (this.schema && this.schema.id === id) this.fermerSchema();
            f.supprimer(id);
            this.app.flashHint && this.app.flashHint(`Forme « ${x.nom} » supprimée`);
        }

        appliquerMotif(id) {
            const m = motifParId(id);
            if (!m || !this._etats || !this._etats.length) return;
            // « + » (14/11) : à l'ordinateur il REPART D'UN RYTHME VIDE pour l'accord choisi (sans confirmation, une annulation) ; il s'allume ensuite tout seul, comme avant, dès qu'on
            // retouche une note. Au téléphone il ne fait rien (rien à appliquer) jusqu'à L7.
            if (id === 'main' && !this.estOrdinateur()) return;
            const cibles = this.porteeEffective() === 'partie' ? this._etats.map((_, c) => c) : this.accordsVises();
            const modifs = new Map();
            cibles.forEach(c => modifs.set(c, { etat: etatAvecMotif(this._etats[c], m), motif: id }));
            if (modifs.size) this.ecrireSansProposer(modifs);
            if (modifs.size > 1 && this.estOrdinateur() && this.app.flashHint) this.app.flashHint(`Rythme appliqué à ${modifs.size} accords`);
            if (id === 'main' && modifs.size && this.app.flashHint) this.app.flashHint('Rythme vidé (Ctrl+Z pour annuler)');
        }

        // Copier / coller des NOTES (Ctrl+C / Ctrl+V, et le menu d'une note). Elles se collent AU MÊME TEMPS dans l'accord choisi, ou dans le suivant si c'est celui d'où elles viennent ; Ctrl+V
        // répété va d'accord en accord (essai du 23/12, EF-05 : elles tombaient juste derrière les originales, hors du temps, sans regarder l'accord choisi).
        // En vue Accord une note garde sa VOIX (la tierce reste la tierce) ; en vue Piano et pour une note ajoutée, sa hauteur.
        copierNotes() {
            const notes = this.sel.map(x => this.noteDe(x)).filter(Boolean), c0 = Math.min(...notes.map(n => n.c));
            this.presseNotes = notes.map(n => ({ dc: n.c - c0, k: n.d, n: n.n, niveau: niveauDe(this._etats[n.c], n.v, n.d), ligne: { ...this._lignes[n.r] } }));
            this._presseDernier = { s: this._s, c: c0 };
            this._refPressePapiers = this.app.clipboard;
            this.app.flashHint && this.app.flashHint(notes.length > 1 ? notes.length + ' notes copiées' : 'Note copiée');
        }
        collerNotes() {
            const dire = (m) => this.app.flashHint && this.app.flashHint(m);
            const largeur = Math.max(...this.presseNotes.map(x => x.dc)) + 1, der = this._presseDernier;
            const ici = der && der.s === this._s ? der.c : null;
            const c0 = this._i != null && this._i !== ici ? this._i : (ici != null ? ici + largeur : 0);
            if (!this._etats[c0]) { dire('Collage impossible : il n’y a pas d’accord après celui-ci'); return; }
            if (!this._montres.includes(c0)) this.choisirSansJouer(c0);   // l'accord suivant est sur une autre ligne : on y va
            const g = { etats: new Map(), annulationPosee: false }, posees = [];
            this.presseNotes.forEach(x => {
                const c = c0 + x.dc;
                if (!this._etats[c]) return;
                const croches = this._etats[c].info.croches;
                const r = this._lignes.findIndex(L => (x.ligne.type === 'voix' ? L.type === 'voix' && L.p === x.ligne.p : L.midi === x.ligne.midi));
                if (r < 0 || x.k >= croches) return;
                const m = this.enCours(g, c), v = this.voixDuGeste(m, c, r, true);
                if (v == null) return;
                const fin = Math.min(croches - 1, x.k + x.n - 1);
                faireLaPlace(m.etat, v, x.k, fin);
                for (let k = x.k; k <= fin; k++) { m.etat.on.add(cle(v, k)); if (k > x.k) m.etat.soude.add(cle(v, k)); }
                if (x.niveau !== 'normal') m.etat.niveaux.set(cle(v, x.k), x.niveau);
                posees.push({ c, k: x.k, midi: m.etat.info.voix[v].midi });
            });
            if (!posees.length) { dire('Collage impossible : cet accord n’a pas ces lignes'); return; }
            this._presseDernier = { s: this._s, c: c0 };
            this.choisirSansJouer(c0, true);
            this.sel = posees;   // posée AVANT l'écriture : le redessin la marque
            this.ecrire(new Map(g.etats), g);
        }
        // Les accords que touche un rythme (Rythmes, Coller, Effacer). Ordinateur : TOUS les accords sélectionnés dans la grille (Ctrl + clic, Maj + clic : « 4 accords sélectionnés »),
        // sinon l'accord choisi ; avant, seul le dernier changeait (essai du 20/11, EB-05).
        accordsVises() {
            if (this.estOrdinateur() && this.app.activeSection === this._s && this.app.indicesSelection) {
                const g = this.app.indicesSelection().filter(c => this._etats[c]);
                if (g.length >= 2) return g;
            }
            return this._i != null ? [this._i] : [];
        }
        // Le rythme de l'accord choisi, PAR POSITION (de la basse à l'aiguë), pour qu'il se colle sur un accord d'un autre nombre de voix.
        copier() {
            if (this._i == null) return;
            const e = this._etats[this._i], d = this.accord(this._i);
            const voix = e.info.positions.map(v => {
                const ks = [];
                for (let k = 0; k < e.info.croches; k++) if (e.on.has(cle(v, k))) ks.push({ k, s: e.soude.has(cle(v, k)), n: e.niveaux.get(cle(v, k)) || null });
                return ks;
            });
            this.presse = { de: flatTight(e.info.chord.getLabel(this.app.useFlatsForRoot(d.root))), voix, croches: e.info.croches };
            this.app.flashHint && this.app.flashHint(`Rythme de ${this.presse.de} copié`);
            this.rafraichir();
        }
        coller() {
            if (!this.presse || this._i == null) return;
            const P = this.presse, modifs = new Map();
            this.accordsVises().forEach(ci => {
                const e = this._etats[ci];
                const on = new Set(), soude = new Set(), niveaux = new Map();
                // Notes libres gardées, comme pour un motif.
                e.info.libres.forEach(v => { for (let k = 0; k < e.info.croches; k++) { const c = cle(v, k); if (e.on.has(c)) on.add(c); if (e.soude.has(c)) soude.add(c); if (e.niveaux.has(c)) niveaux.set(c, e.niveaux.get(c)); } });
                const n = e.info.positions.length, m = P.voix.length;
                e.info.positions.forEach((v, p) => {
                    // Même nombre de voix : position pour position ; sinon la basse et l'aiguë se correspondent, le milieu prend la voix la plus proche.
                    const src = n === m ? p : (p === 0 ? 0 : (p === n - 1 ? m - 1 : Math.min(m - 2, Math.max(1, Math.round(p * (m - 1) / (n - 1))))));
                    (P.voix[src] || []).forEach(({ k, s, n: niv }) => {
                        for (let kk = k; kk < e.info.croches; kk += P.croches) {
                            on.add(cle(v, kk));
                            if (s && kk > 0) soude.add(cle(v, kk));
                            if (niv) niveaux.set(cle(v, kk), niv);
                        }
                    });
                });
                modifs.set(ci, { etat: { info: e.info, on, soude, niveaux }, motif: null });
            });
            if (modifs.size) this.ecrireSansProposer(modifs);
            if (modifs.size > 1 && this.app.flashHint) this.app.flashHint(`Rythme collé sur ${modifs.size} accords`);
        }
        effacer() {
            if (this._i == null) return;
            const modifs = new Map();
            this.accordsVises().forEach(ci => {
                const e = this._etats[ci];
                const etat = { info: e.info, on: new Set(), soude: new Set(), niveaux: new Map() };
                // Les notes libres restent (comme pour un motif) : « Effacer » vide le rythme de l'accord, pas les lignes qu'on a ajoutées.
                e.info.libres.forEach(v => { for (let k = 0; k < e.info.croches; k++) { const c = cle(v, k); if (e.on.has(c)) etat.on.add(c); if (e.soude.has(c)) etat.soude.add(c); } });
                modifs.set(ci, { etat, motif: 'main' });
            });
            if (modifs.size) this.ecrireSansProposer(modifs);
        }

        // ---- La bande « Note libre » : nom (C … B, dièses), octave − / +, « Ajouter C4 » --------------------------------------------------------
        midiLibre() { return midiDe(this.libre.note, this.libre.octave); }
        ouvrirBandeLibre(ouvrir) {
            this.libre.ouvert = !!ouvrir;
            if (ouvrir) this.fermerSchema();
            this.majBandeLibre();
            const btn = this.grille.querySelector('.sq-libre-btn');
            if (btn) btn.setAttribute('aria-pressed', String(this.libre.ouvert));
            if (ouvrir) { const a = document.getElementById('sq-libre-ajouter'); if (a) a.focus(); }
            this.limiterHauteur();
        }
        majBandeLibre(depuisSaisie) {
            const bande = document.getElementById('sq-libre-bande');
            if (!bande) return;
            bande.hidden = !this.libre.ouvert;
            bande.querySelectorAll('[data-sq-note]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sqNote === this.libre.note)));
            const o = document.getElementById('sq-libre-octave');
            if (o) o.textContent = String(this.libre.octave);
            const a = document.getElementById('sq-libre-ajouter');
            if (a) a.textContent = 'Ajouter ' + this.libre.note + this.libre.octave;
            const saisie = document.getElementById('sq-libre-saisie');
            if (saisie && !(depuisSaisie)) { saisie.value = this.libre.note + this.libre.octave; saisie.classList.remove('invalide'); }
        }
        // Crée la LIGNE (cahier : « une ligne en pointillés sur tous les accords, cases toutes normales et cliquables : on pose les croches là où on
        // veut ») : la partie la retient, aucun accord ne change de son. Une annulation.
        ajouterLigneLibre() {
            const midi = this.midiLibre();
            // Une ligne À CETTE HAUTEUR existe déjà : note libre, OU voix d'un accord affiché (bug S-01 : C4 ajouté sous Am créait une seconde ligne « C4 »).
            const deja = (this._lignes || []).some(L => L.type !== 'voix' && L.midi === midi);
            // L'accord CHOISI seulement (celui dont les noms sont écrits à gauche) : un D4 libre reste possible sous Am même si le G de la partie a un D4.
            const ci = this.cible().i, eRef = (this._etats || [])[ci != null ? ci : 0];
            const dansAccord = !!(eRef && eRef.info && (eRef.info.voix || []).slice(0, eRef.info.corps).some(x => x && x.midi === midi));
            this.ouvrirBandeLibre(false);
            if (deja) { this.app.flashHint && this.app.flashHint(`${this.libre.note}${this.libre.octave} est déjà une ligne du séquenceur`); return; }
            if (dansAccord) { this.app.flashHint && this.app.flashHint(`${this.libre.note}${this.libre.octave} est déjà une note de l'accord`); return; }
            this.ecrire(new Map(), null, (sec) => { (sec.notesLibres || (sec.notesLibres = [])).push(noteDe(midi)); });
        }
        // Le × d'une ligne : la note quitte la partie ET chacun de ses accords (avec ses croches). Une annulation.
        retirerLigneLibre(midi) {
            const { accords } = this.cible();
            const modifs = new Map();
            (this._etats || []).forEach((e, c) => {
                const d = accords[c];
                if (!d) return;
                const m = { etat: e, extraNotes: (d.extraNotes || []).map(x => ({ ...x })), motif: undefined };
                let v, touche = false;
                while ((v = voixALaHauteur(m.etat.info, midi, true)) != null) { retirerLibre(m, d, v); touche = true; }
                if (touche) modifs.set(c, m);
            });
            this.ecrire(modifs, null, (sec) => {
                sec.notesLibres = (sec.notesLibres || []).filter(n => midiDe(n.note, n.octave) !== midi);
                if (!sec.notesLibres.length) delete sec.notesLibres;
            });
        }

        // RENOMMER UNE NOTE AJOUTÉE (16/11, « permets-moi de renommer directement dans le piano des notes que j'ajoute, ça sera plus rapide ») : un clic sur son nom en fait un champ ; on tape
        // le nouveau nom (D4, Eb3, F#… sans octave : la même), Entrée valide, Échap annule. La note change de HAUTEUR avec toutes ses croches, dans chaque accord de la partie : une annulation.
        ouvrirRenommage(midi) {
            const nom = this.grille.querySelector(`.sq-libre-nom[data-midi="${midi}"]`);
            if (!nom || nom.querySelector('input')) return;
            this._htmlPose = null;   // l'étiquette devient un champ : le prochain redessin sera entier
            const etiq = nom.closest('.sq-etiq'), avant = nom.textContent.trim();
            const champ = document.createElement('input');
            champ.type = 'text'; champ.className = 'sq-libre-saisie'; champ.value = avant; champ.maxLength = 5; champ.size = 3;
            champ.setAttribute('aria-label', 'Nom de la note (D4, Eb3…)'); champ.setAttribute('autocomplete', 'off'); champ.spellcheck = false;
            if (etiq) etiq.classList.add('renomme');
            nom.textContent = '';
            nom.appendChild(champ);
            champ.focus(); champ.select();
            let fini = false;
            const finir = (valider) => {
                if (fini) return;
                fini = true;
                const texte = champ.value.trim();
                const annuler = () => { nom.textContent = avant; if (etiq) etiq.classList.remove('renomme'); };
                if (!valider || texte === '' || texte === avant) { annuler(); return; }
                const octaveDe = Math.floor(midi / 12) - 1;
                const m2 = lireNomNote(texte, octaveDe);
                if (m2 == null) { annuler(); this.app.flashHint && this.app.flashHint(`« ${texte} » n'est pas une note (essaie D4, Eb3, F#2…)`); return; }
                if (!this.renommerLigneLibre(midi, m2)) annuler();
            };
            champ.addEventListener('keydown', (e) => {
                e.stopPropagation();
                if (e.key === 'Enter') { e.preventDefault(); finir(true); }
                else if (e.key === 'Escape') { e.preventDefault(); finir(false); }
            });
            champ.addEventListener('blur', () => finir(true));
        }
        renommerLigneLibre(m1, m2) {
            if (m1 === m2) return false;
            const { accords } = this.cible();
            const flats = this.app.useFlatsForRoot(accords[this._i != null ? this._i : 0].root);
            const nom = midiToDisplayName(m2, flats);
            if ((this._lignes || []).some(L => L.type !== 'voix' && L.midi === m2)) { this.app.flashHint && this.app.flashHint(`${nom} est déjà une ligne du séquenceur`); return false; }
            const modifs = new Map();
            let conflit = false;
            (this._etats || []).forEach((e, c) => {
                const d = accords[c];
                if (!d || conflit) return;
                const m = { etat: e, extraNotes: (d.extraNotes || []).map(x => ({ ...x })), motif: undefined };
                const v = voixALaHauteur(m.etat.info, m1, true);
                if (v == null) return;
                if (voixALaHauteur(m.etat.info, m2, false) != null) { conflit = true; return; }   // m2 est déjà une note de cet accord
                const deLaVoix = (c0) => +c0.split(':')[0] === v, croche = (c0) => +c0.split(':')[1];
                const on = [...m.etat.on].filter(deLaVoix).map(croche), soude = [...m.etat.soude].filter(deLaVoix).map(croche);
                const niveaux = [...m.etat.niveaux].filter(([c0]) => deLaVoix(c0)).map(([c0, n]) => [croche(c0), n]);
                retirerLibre(m, d, v);
                const v2 = ajouterLibre(m, d, m2);
                on.forEach(k => m.etat.on.add(cle(v2, k)));
                soude.forEach(k => m.etat.soude.add(cle(v2, k)));
                niveaux.forEach(([k, n]) => m.etat.niveaux.set(cle(v2, k), n));
                modifs.set(c, m);
            });
            if (conflit) { this.app.flashHint && this.app.flashHint(`${nom} est déjà une note d'un accord de la partie`); return false; }
            this.sel = [];
            this.ecrire(modifs, null, (sec) => {
                const liste = (sec.notesLibres || []).filter(n => { const x = midiDe(n.note, n.octave); return x !== m1 && x !== m2; });
                liste.push(noteDe(m2));
                sec.notesLibres = liste;
            });
            return true;
        }

        // ---- Modifier un schéma (clic droit sur une vignette) -------------------------------------------------------------------------------
        // « Un schéma SANS notes (4 voix × 8 croches) retouché dans une petite bande dépliée sous la barre d'outils, pas sur la vraie grille » : la grille
        // est liée à un accord, le schéma vaut pour tous (règle « par position »). « À la main » n'a pas de clic droit (rien à retoucher).
        ouvrirSchema(id) {
            const m = motifParId(id);
            if (!m || id === 'main') return;
            this.ouvrirBandeLibre(false);
            this.fermerBiblio();
            // L'état de travail : une « voix » par position (0 = basse … 3 = aiguë), les soudures et intensités du motif.
            const info = { croches: 8 };
            const on = new Set(), soude = new Set(), niveaux = new Map();
            for (let p = 0; p < 4; p++) {
                const x = positionDe(m, p, 8);
                x.ks.forEach(k => { on.add(cle(p, k)); if (x.sd.has(k)) soude.add(cle(p, k)); else if (x.nv.has(k)) niveaux.set(cle(p, k), x.nv.get(k)); });
                if (m.s && (m.s[p] || []).includes(0)) soude.add(cle(p, 0)); // tenue d'une mesure à l'autre : gardée telle quelle
            }
            this.schema = { id, fourni: m.fourni, retouche: !!m.retouche, etat: { info, on, soude, niveaux } };
            const champ = document.getElementById('sq-schema-nom');
            if (champ) champ.value = m.nom;
            this.majSchema();
            const bande = document.getElementById('sq-schema');
            if (bande) bande.hidden = false;
            if (champ) champ.focus();
            this.limiterHauteur();
        }
        fermerSchema() {
            const ouvert = !!this.schema;
            this.schema = null;
            const bande = document.getElementById('sq-schema');
            if (bande) bande.hidden = true;
            if (ouvert) this.limiterHauteur();
        }
        majSchema() {
            const S = this.schema, g = document.getElementById('sq-schema-grille');
            if (!S || !g) return;
            const h = [];
            for (let p = 3; p >= 0; p--) for (let k = 0; k < 8; k++) {
                const c = cle(p, k), lit = S.etat.on.has(c);
                const sg = lit && k > 0 && S.etat.soude.has(c), sd = lit && S.etat.soude.has(cle(p, k + 1)) && S.etat.on.has(cle(p, k + 1));
                h.push(`<button type="button" class="sq-schema-case${lit ? ' on' : ''}${sg ? ' g' : ''}${sd ? ' d' : ''}${k % 2 === 0 ? ' temps' : ''}" data-sq-schema="${p}" data-k="${k}" aria-pressed="${lit}" aria-label="Voix ${p + 1}, croche ${k + 1} : ${lit ? 'posée' : 'vide'}" style="grid-row:${4 - p};grid-column:${k + 1}"></button>`);
            }
            g.innerHTML = h.join('');
            const ret = document.getElementById('sq-schema-retablir'), sup = document.getElementById('sq-schema-supprimer');
            if (ret) ret.hidden = !(S.fourni && S.retouche);
            if (sup) sup.hidden = S.fourni;
        }
        basculerSchema(p, k) {
            const S = this.schema;
            if (!S) return;
            const c = cle(p, k);
            if (S.etat.on.has(c)) couperCroche(S.etat, p, k); else poserCroche(S.etat, p, k, true);
            this.majSchema();
        }
        dessinSchema() {
            const S = this.schema, v = [[], [], [], []], s = [[], [], [], []], n = [{}, {}, {}, {}];
            for (let p = 0; p < 4; p++) for (let k = 0; k < 8; k++) {
                const c = cle(p, k);
                if (!S.etat.on.has(c)) continue;
                v[p].push(k);
                if (S.etat.soude.has(c)) s[p].push(k);
                else if (S.etat.niveaux.has(c)) n[p][k] = S.etat.niveaux.get(c);
            }
            return { v, s, n };
        }
        // ▶ : le schéma retouché, joué sur l'accord choisi (sans rien écrire).
        ecouterSchema() {
            if (!this.schema || this._i == null) return;
            const d = this.accord(this._i);
            const essai = JSON.parse(JSON.stringify(d));
            ecrireAccord(essai, etatAvecMotif(lireAccord(essai, this.app), { ...this.dessinSchema(), id: this.schema.id }));
            this.app.playSavedChord(this._s, this._i, true, essai);
        }
        // Enregistrer : la retouche (motif fourni) ou la forme, au compte ; « les accords qui suivent ce schéma le suivent dans sa nouvelle version ».
        enregistrerSchema() {
            const S = this.schema, f = magasin();
            if (!S || !f) return;
            const champ = document.getElementById('sq-schema-nom');
            const base = motifParId(S.id);
            const nom = (champ && champ.value.trim()) || (base ? base.nom : '');
            f.enregistrer({ id: S.id, type: S.fourni ? 'retouche' : 'forme', nom, ...this.dessinSchema() });
            this.fermerSchema();
            this.reappliquer(S.id);
        }
        retablirMotif() {
            const S = this.schema, f = magasin();
            if (!S || !S.fourni || !f) return;
            f.supprimer(S.id);
            this.fermerSchema();
            this.reappliquer(S.id);
        }
        // Les accords du morceau qui suivent ce motif reprennent sa version du moment (toutes les parties, une annulation). Ceux d'AUTRES morceaux la
        // prendront quand on y réappliquera le motif : réécrire toute la bibliothèque d'un clic droit serait une surprise, et il faudrait l'annuler morceau
        // par morceau.
        reappliquer(id) {
            const m = motifParId(id);
            if (!m) return;
            const sections = loadProgressionSections();
            const touches = [];
            sections.forEach((sec, s) => (sec.chords || []).forEach((d, c) => { if (motifActuel(d) === id) touches.push([s, c]); }));
            if (!touches.length) { this.rafraichir(); return; }
            this.app.pushUndo(sections);
            touches.forEach(([s, c]) => {
                const d = sections[s].chords[c];
                ecrireAccord(d, etatAvecMotif(lireAccord(d, this.app), m));
                if (id !== 'main') d.motifSeq = id;
            });
            saveProgressionSections(sections);
            const app = this.app;
            if (app.editingIndex != null && touches.some(([s, c]) => s === app.activeSection && c === app.editingIndex)) app.editionParSuivi(app.activeSection, app.editingIndex);
            else app.loadProgression();
        }

        jouerMidi(midi) {
            if (!window.Tone || isNaN(midi)) return;
            Promise.resolve().then(() => Tone.start()).then(() => {
                const inst = this.app.getInstrument(this.app.songInstrument);
                inst.triggerAttackRelease(Tone.Frequency(midi, 'midi').toNote(), 0.35, undefined, 0.6);
            }).catch(err => console.warn('Note libre non jouée (instrument pas encore prêt) :', err.message));
        }

        // La plage à boucler, bornée à ce qui est montré (les index de la plage sont ceux de la partie : ceux d'une autre ligne n'ont pas de colonne ici).
        // Au téléphone, seul l'accord du panneau est montré : la bande ne le couvre que s'il est dans la plage.
        boucleMontree(s) {
            const r = this.app.loopRange, montres = this._montres || [];
            let boucle = r && r.startSection === s && r.endSection === s ? [r.startIndex, r.endIndex] : null;
            if (boucle && montres.length > 1) {
                const a = Math.max(boucle[0], montres[0]), b = Math.min(boucle[1], montres[montres.length - 1]);
                boucle = a <= b ? [a, b] : null;
            }
            if (boucle && montres.length === 1) boucle = (montres[0] >= boucle[0] && montres[0] <= boucle[1]) ? [montres[0], montres[0]] : null;
            return boucle;
        }

        // La bande orange de la règle. Deux poignées visibles à ses bouts (ordinateur) : tirer l'une n'étire que CE bord, comme dans la grille ;
        // tirer le corps trace une nouvelle plage depuis ce point ; un simple clic la retire.
        htmlBoucle(boucle, colDebut, etats) {
            const a = colDebut[boucle[0]], fin = colDebut[boucle[1]] + etats[boucle[1]].info.croches;
            // Un bout n'a de poignée que s'il est le VRAI bord de la plage (une plage plus longue que la ligne montrée est coupée par le cadre, pas terminée).
            const r = this.app.loopRange || {};
            const bords = this.estOrdinateur()
                ? (r.startIndex === boucle[0] ? '<i class="sq-boucle-bord gauche" data-bord="gauche"></i>' : '') + (r.endIndex === boucle[1] ? '<i class="sq-boucle-bord droite" data-bord="droite"></i>' : '')
                : '';
            return `<div class="sq-boucle" role="button" tabindex="0" aria-label="Retirer la plage à boucler" title="Cliquer pour retirer la plage à boucler ; tirer un bout pour l'étirer" style="grid-row:2;grid-column:${a} / ${fin}">${bords}</div>`;
        }

        // Met la règle à jour pendant que la plage se trace (appelée par l'appli à chaque pas du glisser) : sans redessiner le séquenceur,
        // dont le geste en cours dépend.
        majBoucle() {
            if (!this.grille || !this._etats || !this._colDebut) return;
            this._htmlPose = null;   // la règle est retouchée à la main : le prochain redessin sera entier
            const s = this._s, boucle = this.boucleMontree(s);
            const dans = (c) => !!boucle && c >= boucle[0] && c <= boucle[1];
            this.grille.querySelectorAll('.sq-temps[data-c], .sq-case[data-c]').forEach((el) => el.classList.toggle('dans-boucle', dans(+el.dataset.c)));
            const ancienne = this.grille.querySelector('.sq-boucle');
            if (ancienne) ancienne.remove();
            if (boucle && this._etats[boucle[1]]) this.grille.insertAdjacentHTML('beforeend', this.htmlBoucle(boucle, this._colDebut, this._etats));
        }

        // La plage suit le pointeur AU PIXEL pendant le tracé (23/12, comme dans la grille) : la bande est rognée à l'abscisse du pointeur, l'accord le plus proche n'est choisi qu'au relâchement.
        libreBoucle(g, c) {
            if (g.mode === 'bord-gauche') return 'debut';
            if (g.mode === 'bord-droit') return 'fin';
            return c >= g.c0 ? 'fin' : 'debut';
        }
        rectAccordRegle(c) {
            const cs = [...this.grille.querySelectorAll(`.sq-temps[data-c="${c}"]`)];
            if (!cs.length) return null;
            return { left: cs[0].getBoundingClientRect().left, right: cs[cs.length - 1].getBoundingClientRect().right };
        }
        rognerBoucle(g, x) {
            const b = this.grille.querySelector('.sq-boucle');
            if (!b) return;
            b.style.clipPath = '';
            const c = this.accordDeRegleSous(x);
            if (c == null) return;
            const br = b.getBoundingClientRect(), px = Math.max(br.left, Math.min(br.right, x));
            b.style.clipPath = this.libreBoucle(g, c) === 'fin' ? `inset(0 ${br.right - px}px 0 0 round 4px)` : `inset(0 0 0 ${px - br.left}px round 4px)`;
            // La bande orange de la barre de lecture (frise) suit elle aussi la souris au pixel : part de l'accord déjà parcourue.
            const ar = this.rectAccordRegle(c);
            if (ar && ar.right > ar.left) { this.app._fracPlage = { bord: this.libreBoucle(g, c), f: Math.max(0.02, Math.min(1, (x - ar.left) / (ar.right - ar.left))) }; this.app.majFrisePlage(); }
        }
        accrocherBoucle(g, x) {
            const c = this.accordDeRegleSous(x);
            if (c == null) return;
            const libre = this.libreBoucle(g, c), fixe = g.mode === 'bord-gauche' || g.mode === 'bord-droit' ? g.fixe : g.c0;
            if (c === fixe || (libre === 'fin' && c < fixe) || (libre === 'debut' && c > fixe)) return;
            const r = this.rectAccordRegle(c);
            if (!r) return;
            const milieu = r.left + (r.right - r.left) / 2;
            if (libre === 'fin' ? x >= milieu - 1.5 : x <= milieu + 1.5) return;   // passé le milieu de l'accord, il compte
            const voisin = c + (libre === 'fin' ? -1 : 1);
            if (!this._montres.includes(voisin)) return;
            this.app.setLoopRange(this._s, fixe, this._s, voisin, true);
        }

        // L'accord de la règle sous l'abscisse `x`, borné aux accords montrés : le pointeur peut quitter la règle (vers le bas, vers les côtés) sans
        // que la plage se fige. Le plus proche gagne, les deux bouts compris.
        accordDeRegleSous(x) {
            let meilleur = null, dMin = Infinity;
            this.grille.querySelectorAll('.sq-temps[data-c]').forEach((el) => {
                const r = el.getBoundingClientRect();
                const d = x < r.left ? r.left - x : (x > r.right ? x - r.right : 0);
                if (d < dMin) { dMin = d; meilleur = el; }
            });
            return meilleur ? +meilleur.dataset.c : null;
        }

        retirerBoucle() {
            this.app.loopRange = null;
            this.app.loadProgression();
            if (this.app.renderSequencer) this.app.renderSequencer();
            this.app.liveRestartForGlobalChange();
        }

        // Un appui sur une case : avec Intensité éteinte, il commence une PEINTURE (cahier 3 bis : « cliquer-glisser peint plusieurs croches d'un
        // coup ; on pose ou on enlève selon l'état de la première case touchée ») ; avec Intensité allumée, il fera tourner le niveau au relâché.
        // Sur la règle, il trace la plage à boucler ; sur la bande orange, un clic la retire ; sur un nom d'accord, il le choisit.
        surAppui(e) {
            if (e.button !== 0) return;
            // Chrome « aimante » le doigt vers l'élément tactile voisin : toucher une case vide à 8 px de la note choisie visait la NOTE (24/12). On relit ce qui est vraiment sous le doigt.
            const dessous = e.pointerType === 'touch' && this.modeTel() ? document.elementFromPoint(e.clientX, e.clientY) : null;
            const t = dessous && this.grille.contains(dessous) ? dessous : e.target;
            const boucle = t.closest('.sq-boucle');
            if (boucle) {
                // LA BANDE DÉJÀ POSÉE SE TIRE, elle ne fait plus que disparaître (retour de l'utilisateur, 23/11 : sur la bande, tout glisser la supprimait).
                // Un bout : n'étire que ce bord. Le corps : un clic la retire, un glisser trace une nouvelle plage depuis ce point.
                e.preventDefault();
                const r = this.app.loopRange, c = this.accordDeRegleSous(e.clientX);
                const bord = t.closest('.sq-boucle-bord');
                if (bord && r) {
                    const gauche = bord.dataset.bord === 'gauche';
                    this._geste = { type: 'boucle', mode: gauche ? 'bord-gauche' : 'bord-droit', retire: true, fixe: gauche ? r.endIndex : r.startIndex, c0: c, c1: c, bouge: false, x0: e.clientX, avant: this.app.instantanePlage() };
                } else {
                    this._geste = { type: 'boucle', mode: 'corps', retire: true, c0: c, c1: c, bouge: false, x0: e.clientX, avant: this.app.instantanePlage() };
                }
                return;
            }
            const temps = t.closest('.sq-temps');
            if (temps) {
                e.preventDefault();
                const c = +temps.dataset.c;
                this._geste = { type: 'boucle', mode: 'nouvelle', c0: c, c1: c, bouge: false, x0: e.clientX, avant: this.app.instantanePlage() };
                // La plage naît au premier mouvement ; un simple clic place le départ, comme sur la règle de la grille (LE-04).
                return;
            }
            this._dernierAppui = performance.now(); // la lecture cesse de changer de ligne sous la main qui dessine (voir tete)
            const touche = t.closest('.sq-etiq[data-midi]');
            if (touche) {
                // Une touche du piano : on l'entend (avec l'accord choisi, ou le premier montré), sans rien écrire.
                e.preventDefault();
                this.jouerNote(this._i != null ? this._i : (this._montres[0] || 0), +touche.dataset.midi, 'normal');
                touche.classList.add('jouee');
                setTimeout(() => touche.classList.remove('jouee'), 220);
                return;
            }
            const nom = t.closest('.sq-nom');
            if (nom) {
                e.preventDefault();
                const c = +nom.dataset.c;
                if (this.modeTel()) {
                    // Un toucher choisit l'accord, un glissé de côté passe au suivant ou au précédent (24/12) ; décidé au relâché. Si la grille dépasse de l'écran, le glissé la fait défiler
                    // (touch-action: pan-x) et le navigateur annule ce geste-ci.
                    this._geste = { type: 'noms-tel', c, x0: e.clientX, y0: e.clientY };
                    return;
                }
                // Choisir un accord par son nom quitte les notes choisies : Suppr effaçait sinon une note d'un AUTRE accord (essai du 23/12, EF-15).
                if (this.sel.length) { this.sel = []; this.marquerSelection(); }
                // PLUSIEURS ACCORDS DEPUIS LE SÉQUENCEUR (EF-04) : Maj + clic étend, Ctrl / Cmd + clic ajoute, glisser sur les noms en prend plusieurs — les mêmes gestes que la grille, que le
                // séquenceur recouvre sur un petit écran. Coller, Effacer et les rythmes visent alors tous ces accords.
                const ici = this.app.activeSection === this._s;
                if ((e.ctrlKey || e.metaKey) && ici) { this.app.toggleGridMultiSelect(this._s, c); return; }
                if (e.shiftKey && ici && this.app.selectedIndex != null) { this.app.selectionnerPlage(this._s, this.app.selectedIndex, c); return; }
                this.app.multiSelect = new Set();
                this.app.selectChord(this._s, c);
                this._geste = { type: 'noms', c0: c, c1: c, x0: e.clientX, y0: e.clientY };
                return;
            }
            const caseEl = t.closest('.sq-case[data-r]');
            if (!caseEl) return;
            // AU TÉLÉPHONE (24/12, « je fais beaucoup d'erreurs entre le scroll et la mise en place d'une barre ») : une seule règle, sans mode à allumer. De HAUT EN BAS le doigt défile
            // (touch-action: pan-y, c'est le navigateur qui le fait et nous annule), DE CÔTÉ il agit sur les notes : depuis une case vide il trace une note, depuis une note il la déplace,
            // depuis un de ses bouts il l'étire. Un toucher pose une croche ou CHOISIT la note touchée ; il ne l'efface plus (deux touchers, ou le bouton « Effacer »).
            // La note choisie est cernée, ses bouts se saisissent large, et elle seule retient le doigt dans tous les sens : on peut la changer de ligne.
            const tel = this.modeTel(), doigt = tel && e.pointerType === 'touch';
            // LASSO (essai du 20/11, amélioration 6) : Maj + glisser dans le VIDE trace un rectangle ; les notes qu'il touche sont choisies (Maj + clic sur une note
            // ou une case garde son sens ordinaire quand on ne glisse pas : le clic simple n'a rien choisi, la sélection n'est donc pas touchée).
            if (!tel && e.shiftKey && !t.closest('.sq-note')) {
                e.preventDefault();
                this._geste = { type: 'lasso', avant: this.sel.slice(), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, bouge: false, ajout: e.ctrlKey || e.metaKey };
                return;
            }
            if (!doigt) e.preventDefault(); // au doigt on laisse le navigateur défiler : c'est lui qui annule le geste (pointercancel) si le doigt glisse
            const c = +caseEl.dataset.c, k = +caseEl.dataset.k, r = +caseEl.dataset.r;
            const v = caseEl.dataset.v != null ? +caseEl.dataset.v : null;
            const etat = this._etats[c];
            const allume = v != null && etat.on.has(cle(v, k));
            const g = { type: 'peinture', r, mode: allume ? 'off' : 'on', depart: { c, k }, faites: new Set(), etats: new Map(), annulationPosee: false, bouge: false,
                doigt, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, el: caseEl, minuteur: null };
            // L2 (14/11) : un clic sur une NOTE la sélectionne (Ctrl / Cmd + clic l'ajoute ou la retire), glisser la déplace avec toute la sélection, ses poignées étirent toutes les notes
            // choisies, Suppr les supprime ; une case VIDE pose une note.
            const note = allume && v != null ? this.noteDe({ c, k, midi: this.midiDeLigne(c, r) }) : null;
            if (doigt) g.minuteur = setTimeout(() => this.appuiLong(g), APPUI_LONG_MS);
            if (!note && !tel && !(e.ctrlKey || e.metaKey) && this.sel.length) { this.sel = []; this.marquerSelection(); }
            if (tel) {
                // Le bout se saisit dans les 14 px du bord de la note, et jusqu'à 14 px AU-DELÀ quand elle est choisie : un doigt ne vise pas une poignée de 12 px.
                g.tel = true;
                g.choisie = !!note && this.dansSel(note);
                const tenue = note ? { note, cote: this.boutSous(note, e.clientX, false) } : this.boutVoisin(c, r, e.clientX);
                if (tenue && tenue.note) { g.note = tenue.note; g.cote = tenue.cote; g.surVide = !note; }
                this._geste = g;
                return;
            }
            if (note) {
                const it = { c, k: note.d, midi: note.midi };
                // Maj + clic cumule comme Ctrl / Cmd + clic (réflexe Logic / GarageBand : essai du 20/11, EB-08) ; Maj + glisser dans le vide reste le lasso.
                if (e.ctrlKey || e.metaKey || e.shiftKey) {
                    if (this.dansSel(note)) this.sel = this.sel.filter(x => !this.memeNote(x, note)); else this.sel.push(it);
                    this.choisirSansJouer(c);   // toucher une note choisit aussi son accord dans la grille : jamais de séquenceur inerte
                    this.marquerSelection();
                    return;
                }
                // LE VRAI BOUT DE LA NOTE L'ÉTIRE (EF-06) : la poignée s'arrêtait 2 px avant le bord, et tirer sur le bord visible déplaçait la note. La case déborde de 4 px sur une case vide voisine
                // (style.css) ; un appui là, ou dans la marge de la case, tient le bout le plus proche.
                let bord = t.closest('.sq-bord'), cote = bord ? (bord.classList.contains('g') ? 'g' : 'd') : null;
                if (!cote && t === caseEl) {
                    const b = caseEl.getBoundingClientRect();
                    if (k === note.f && e.clientX >= b.right - 10) cote = 'd'; else if (k === note.d && e.clientX <= b.left + 10) cote = 'g';
                }
                g.note = note;
                g.selectionSeule = true;   // sans glissé : le clic choisit CETTE note seule (même sur un groupe)
                if (cote) {
                    g.etire = { cote, v, fixe: cote === 'd' ? note.d : note.f };
                    if (this.sel.length > 1 && this.dansSel(note)) {
                        // Les poignées d'une note choisie étirent TOUTES les notes choisies du même nombre de croches.
                        g.type = 'etire-groupe'; g.etire = null; g.cote = cote; g.k0 = cote === 'd' ? note.f : note.d; g.fait = 0; g.selectionSeule = false;
                        this._geste = g;
                        return;
                    }
                    this.sel = [it]; this.marquerSelection();
                } else {
                    g.type = 'deplace'; g.copie = !!e.altKey;   // Alt + glisser : la note est COPIÉE là où on la lâche (l'originale reste)
                    this.prendre(g, note);
                    this._geste = g;
                    return;
                }
            }
            this._geste = g;
        }

        // ---- Le doigt au téléphone (24/12) ---------------------------------------------------------------------------------------------------
        // Quel bout de la note `n` est sous l'abscisse x ('g', 'd') ; null au milieu. `dehors` : le doigt est à côté d'elle, pas dessus.
        boutSous(n, x, dehors) {
            const q = k => this.grille.querySelector(`.sq-case[data-c="${n.c}"][data-r="${n.r}"][data-k="${k}"]`), a = q(n.d), b = q(n.f);
            if (!a || !b) return null;
            const g = a.getBoundingClientRect().left, d = b.getBoundingClientRect().right, zone = dehors ? 14 : Math.min(14, (d - g) * 0.3);
            if (dehors) return x >= d && x <= d + zone ? 'd' : (x <= g && x >= g - zone ? 'g' : null);
            return x >= d - zone ? 'd' : (x <= g + zone ? 'g' : null);
        }
        // Une case VIDE au bord de la note choisie : glisser de là étire encore la note ; toucher y pose une croche, comme dans toute case vide.
        boutVoisin(c, r, x) {
            for (const it of this.sel) {
                const n = this.noteDe(it);
                if (!n || n.c !== c || n.r !== r) continue;
                const cote = this.boutSous(n, x, true);
                if (cote) return { note: n, cote };
            }
            return null;
        }
        // Le doigt vient de dépasser 10 px : c'est maintenant qu'on sait ce qu'il fait. Rend faux si ce n'est pas pour nous (il défile).
        engagerDoigt(g, dx, dy) {
            const { c } = g.depart, n = g.note, vertical = Math.abs(dy) > Math.abs(dx);
            if (vertical && !g.choisie) return false;
            if (!n) return true;   // une case vide : tracer une note
            if (!g.choisie) { this.sel = [{ c, k: n.d, midi: n.midi }]; this.marquerSelection(); }
            if (g.cote && !vertical) { g.etire = { cote: g.cote, v: n.v, fixe: g.cote === 'd' ? n.d : n.f }; return true; }
            g.type = 'deplace';
            this.prendre(g, n);
            return true;
        }
        finNomsTel(g, e) {
            const dx = e.clientX - g.x0;
            if (Math.abs(dx) < 30) {
                this.app.selectChord(this._s, g.c);
                // Au téléphone le séquenceur couvre la grille : c'est ici qu'on change d'accord, et le panneau l'y suit (comme avec ‹ ›).
                this.app.ouvrirPanneauAccord(this._s, g.c);
                return;
            }
            this.app.naviguerBulle(dx < 0 ? 1 : -1);
        }
        // Où la note est tenue, et sa taille à l'écran : de quoi faire suivre sa copie.
        prendre(g, n) {
            const q = k => this.grille.querySelector(`.sq-case[data-c="${n.c}"][data-r="${n.r}"][data-k="${k}"]`), a = q(n.d), b = q(n.f);
            if (!a || !b) return;
            const r0 = a.getBoundingClientRect(), r1 = b.getBoundingClientRect();
            g.prise = { dx: g.x0 - r0.left, dy: g.y0 - r0.top }; g.largeur = r1.right - r0.left; g.hauteur = r0.height;
        }
        // Un toucher sur une note : elle est choisie et sonne ; deux touchers rapprochés l'effacent (comme le double-clic à l'ordinateur).
        toucherNote(n) {
            const t = performance.now(), d = this._dernierToucher;
            this._dernierToucher = null;
            this.sel = [{ c: n.c, k: n.d, midi: n.midi }];
            if (d && this.memeNote(d, n) && t - d.t < DOUBLE_TOUCHER_MS) { this.supprimerSelection(); return; }
            this._dernierToucher = { c: n.c, k: n.d, midi: n.midi, t };
            this.choisirSansJouer(n.c);
            this.marquerSelection();
            this.jouerNote(n.c, n.midi, niveauDe(this._etats[n.c], n.v, n.d));
        }
        // La ligne d'aide au-dessus des notes : ce que fait le doigt MAINTENANT (« les consignes pour créer ou modifier des barres ne sont pas claires », 24/12). Pendant un geste, elle dit la
        // note et sa durée, que le doigt cache.
        majConsigne(places, refus) {
            const p = document.getElementById('sq-consigne');
            if (!p) return;
            const tel = this.modeTel();
            p.hidden = !tel;
            if (!tel) return;
            let texte;
            if (places && places.length) {
                const q = places[0], midi = this.midiDeLigne(q.c, q.r), t = q.n / 2;
                texte = refus ? 'Pas de place ici' : `${midi != null ? midiToDisplayName(midi, this.app.useFlatsForRoot(this.accord(q.c).root)) + ' · ' : ''}${String(t).replace('.', ',')} temps`;
            } else if (this.sel.length) texte = 'Glisse la note pour la déplacer, un bout pour l’allonger';
            else if (this.grille.classList.contains('sq-large')) texte = 'Touche ou glisse : une note · Nom de l’accord : avancer';
            else texte = 'Touche une case : note courte · Glisse → : note longue';
            if (p.textContent !== texte) p.textContent = texte;
            p.classList.toggle('en-geste', !!places); p.classList.toggle('refus', !!refus);
        }

        // Le lasso : un rectangle suit la souris ; au relâché, toutes les notes qu'il touche sont choisies (Ctrl / Cmd : elles s'ajoutent à la sélection).
        tracerLasso(g, e) {
            g.x = e.clientX; g.y = e.clientY;
            if (!g.bouge && Math.hypot(g.x - g.x0, g.y - g.y0) < 4) return;
            g.bouge = true;
            let r = document.getElementById('sq-lasso');
            if (!r) { r = document.createElement('div'); r.id = 'sq-lasso'; r.className = 'sq-lasso'; document.body.appendChild(r); }
            const x = Math.min(g.x0, g.x), y = Math.min(g.y0, g.y), w = Math.abs(g.x - g.x0), h = Math.abs(g.y - g.y0);
            r.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
            this.prendreAuLasso(g);
        }
        // Les notes prises s'éclairent PENDANT le tracé (essai du 23/12, EF-16) : la sélection est refaite dès que ce que touche le rectangle change.
        prendreAuLasso(g) {
            const x1 = Math.min(g.x0, g.x), x2 = Math.max(g.x0, g.x), y1 = Math.min(g.y0, g.y), y2 = Math.max(g.y0, g.y);
            const choisies = g.ajout ? g.avant.slice() : [];
            this.grille.querySelectorAll('.sq-case.on').forEach(el => {
                const n = el.querySelector('.sq-note');
                if (!n) return;
                const b = n.getBoundingClientRect();
                if (b.right < x1 || b.left > x2 || b.bottom < y1 || b.top > y2) return;
                const c = +el.dataset.c, rr = +el.dataset.r, k = +el.dataset.k;
                if (Number.isNaN(rr)) return;
                const it = { c, k, midi: this.midiDeLigne(c, rr) };
                if (!choisies.some(x => x.c === it.c && x.midi === it.midi && x.k === it.k)) choisies.push(it);
            });
            const id = choisies.map(x => `${x.c}/${x.midi}/${x.k}`).join();
            if (id === g.prises) return;
            g.prises = id;
            this.sel = choisies;
            this.marquerSelection();
        }
        finLasso(g) {
            const r = document.getElementById('sq-lasso');
            if (r) r.remove();
            if (g.bouge && this.sel.length) this.choisirSansJouer(this.sel[0].c);
        }

        // DÉFILEMENT AU BORD (EF-14) : une note ou un lasso tenu près du haut ou du bas des lignes fait défiler la grille, après un quart de seconde ; avant, il fallait lâcher pour aller voir
        // plus haut. La zone est mince (10 px, et tout ce qui est au-delà) et il faut s'être dirigé vers ce bord : monter d'une ligne la note du haut ne doit pas emporter la vue.
        defilerAuBord(g, e) {
            g.souris = { clientX: e.clientX, clientY: e.clientY, altKey: e.altKey };
            if (g.defile) return;
            const pas = () => {
                g.defile = 0;
                const gr = this.grille;
                if (this._geste !== g || gr.style.overflowY !== 'auto') return;
                const regle = gr.querySelector('.sq-temps'), nom = gr.querySelector('.sq-nom'), y = g.souris.clientY;
                const haut = Math.max(regle ? regle.getBoundingClientRect().bottom : 0, nom ? nom.getBoundingClientRect().bottom : 0), bas = gr.getBoundingClientRect().bottom, zone = 10;
                const v = y < haut + zone && y < g.y0 - 10 ? -(haut + zone - y) : (y > bas - zone && y > g.y0 + 10 ? y - (bas - zone) : 0);
                if (!v) { g.auBord = 0; return; }
                const t = performance.now();
                if (!g.auBord) g.auBord = t;
                if (t - g.auBord < 250) { g.defile = requestAnimationFrame(pas); return; }
                const avant = gr.scrollTop;
                gr.scrollTop += Math.sign(v) * Math.min(8, 1.5 + Math.abs(v) / 8);
                const fait = gr.scrollTop - avant;
                if (!fait) return;
                if (g.type === 'lasso') { g.y0 -= fait; this.tracerLasso(g, g.souris); } else this.deplacerGeste(g, g.souris);
                g.defile = requestAnimationFrame(pas);
            };
            g.defile = requestAnimationFrame(pas);
        }

        annulerGeste() {
            const lasso = document.getElementById('sq-lasso'); if (lasso) lasso.remove();
            this.retirerTrace();
            const g = this._geste;
            if (g && g.minuteur) clearTimeout(g.minuteur);
            this._geste = null;
            document.body.classList.remove('sq-etire', 'sq-deplace', 'sq-refus-curseur', 'sq-copie');
            const f = document.getElementById('sq-fantome');
            if (f && !f.hidden) { f.hidden = true; f.innerHTML = ''; }   // un déplacement interrompu (Échap, pointercancel) ne laisse pas sa copie à l'écran
            if (g && g.type === 'boucle') this.app.validerPlage(); // un tracé interrompu (pointercancel) garde ce qui était posé, et le dit partout
        }

        // Le doigt est resté posé sur une note : son menu (Scinder, Prolonger, Supprimer). Sur une case vide, rien de plus qu'un appui.
        appuiLong(g) {
            g.minuteur = null;
            if (this._geste !== g || g.bouge || !g.el.classList.contains('on')) return;
            if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* pas de vibreur : sans conséquence */ } }
            this._geste = null;
            if (g.note && !g.surVide) { this.sel = [{ c: g.note.c, k: g.note.d, midi: g.note.midi }]; this.marquerSelection(); }   // on voit de quelle note parle le menu
            this.ouvrirMenuNote(g.el, g.x, g.y);
        }

        // L'accord `c` en cours d'écriture par un geste : une copie de son état et de ses notes libres (voir ecrire).
        enCours(g, c) {
            if (!g.etats.has(c)) {
                const e = this._etats[c], d = this.accord(c);
                g.etats.set(c, { etat: { info: e.info, on: new Set(e.on), soude: new Set(e.soude), niveaux: new Map(e.niveaux) }, motif: 'main', extraNotes: (d.extraNotes || []).map(x => ({ ...x })) });
            }
            return g.etats.get(c);
        }
        // La voix de la ligne `r` dans l'accord en cours d'écriture ; une note libre (ou une hauteur de « Toutes les notes ») qu'il ne porte pas encore
        // y est AJOUTÉE si `creer` (on pose une croche).
        voixDuGeste(m, c, r, creer) {
            const L = this._lignes[r];
            if (!L) return null;
            const v = this._voixLigne(m.etat, L);
            if (v != null || !creer || L.type === 'voix') return v;
            return ajouterLibre(m, this.accord(c), L.midi);
        }

        surMouvement(e) {
            const g = this._geste;
            if (!g) return;
            if (g.tel && !g.engage) {
                g.x = e.clientX; g.y = e.clientY;
                const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
                if (Math.hypot(dx, dy) < (g.doigt ? SEUIL_DOIGT : 4)) return;
                if (g.minuteur) { clearTimeout(g.minuteur); g.minuteur = null; }
                if (!this.engagerDoigt(g, dx, dy)) { this.annulerGeste(); return; }
                g.engage = true;
            }
            if (g.etire) { this.etirer(g, e); return; }
            if (g.type === 'etire-groupe') { this.etirerGroupe(g, e); return; }
            if (g.type === 'deplace') { this.deplacerGeste(g, e); return; }
            if (g.type === 'lasso') { this.tracerLasso(g, e); this.defilerAuBord(g, e); return; }
            if (g.type === 'noms') {
                if (Math.abs(e.clientX - g.x0) < 6 && g.c1 === g.c0) return;
                const c = this.accordDeRegleSous(e.clientX);
                if (c == null || c === g.c1) return;
                g.c1 = c;
                if (c === g.c0) { this.app.multiSelect = new Set(); this.app.loadProgression(); } else this.app.selectionnerPlage(this._s, g.c0, c);
                return;
            }
            if (g.type === 'boucle') {
                // Un clic sur la bande (pour la retirer) ne devient un glisser qu'au-delà de 6 px : le tremblement d'une main n'efface rien d'autre.
                if (!g.bouge && Math.abs(e.clientX - g.x0) < 6) return;
                const c = this.accordDeRegleSous(e.clientX);
                if (c == null) return;
                g.bouge = true;
                // Le tracé suit le pointeur À CHAQUE PAS (la plage ne se posait qu'au relâchement : « elle apparaît juste à la fin », 23/11).
                const s = this._s;
                if (g.mode === 'bord-gauche') this.app.setLoopRange(s, Math.min(c, g.fixe), s, g.fixe, true);
                else if (g.mode === 'bord-droit') this.app.setLoopRange(s, g.fixe, s, Math.max(c, g.fixe), true);
                else this.app.setLoopRange(s, g.c0, s, c, true);
                g.c1 = c; g.x = e.clientX;
                this.rognerBoucle(g, e.clientX);
                return;
            }
            if (g.type !== 'peinture') return;
            // Création à la souris : la barre suit le pointeur au pixel (seule la ligne de départ compte, la hauteur du pointeur est libre) ; les croches sont posées au relâchement.
            if (g.mode === 'on') {
                // Quand un clic pose une note longue, une main qui tremble de 4 px ne doit pas la réduire à une croche : le tracé ne commence qu'à 8 px.
                if (!g.trace && Math.abs(e.clientX - g.x0) < (this.longueur > 1 ? 8 : 4)) return;
                g.trace = true; g.bouge = true;
                this.tracerPeinture(g, e.clientX);
                return;
            }
        }

        // Le glissé d'une poignée : une seule annulation pour tout le geste (comme la peinture), l'écriture suit le pointeur croche par croche.
        etirer(g, e) {
            const ecart = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
            if (!g.bouge && ecart < 4) return;   // pas encore un glissé : un clic sur le bord enlève toujours la note
            if (!g.bouge) { g.bouge = true; document.body.classList.add('sq-etire'); } // le curseur reste « ⇔ » même si le pointeur quitte la poignée
            g.trace = true;
            // La barre suit le pointeur AU PIXEL ; la croche la plus proche n'est choisie qu'au relâchement (23/12, « le geste est saccadé »).
            this.tracerEtirement(g, e.clientX);
        }

        // ---- Le tracé au pixel (23/12) : pendant un glissé la barre suit le pointeur sans accrochage ; le MODÈLE n'est écrit qu'au relâchement, à la croche la plus proche. ----------
        // Les cases d'une ligne `r`, toutes les accords montrés bout à bout, avec leur rectangle à l'écran.
        casesLigne(r) {
            return [...this.grille.querySelectorAll(`.sq-case[data-r="${r}"]`)].map(el => ({ el, c: +el.dataset.c, k: +el.dataset.k, rect: el.getBoundingClientRect() }));
        }
        // Le bord de croche le plus proche de l'abscisse x : 0 = avant la première case, n = après la dernière, i = entre la case i - 1 et la case i.
        // `cote` : 'fin' pour le bord droit d'une barre, 'debut' pour son bord gauche ; pile au milieu d'une croche, c'est celle que le pointeur touche qui compte.
        bordProche(cases, x, cote = 'fin') {
            const n = cases.length;
            if (!n || x <= cases[0].rect.left) return 0;
            if (x >= cases[n - 1].rect.right) return n;
            const i = cases.findIndex(q => x >= q.rect.left && x < q.rect.right);
            if (i < 0) { const j = cases.findIndex(q => x < q.rect.left); return j < 0 ? n : j; }
            const q = cases[i].rect;
            const milieu = q.left + q.width / 2;
            return cote === 'fin' ? (x >= milieu - 1.5 ? i + 1 : i) : (x <= milieu + 1.5 ? i : i + 1);   // la moitié de la croche : passé le milieu, la croche compte
        }
        // La barre qui suit le pointeur : un élément posé sur la page (la grille défile, lui non), de couleur de la ligne.
        // La couleur qu'aura la note de la ligne `r` dans l'accord `c` : celle de sa voix, ou celle d'une note ajoutée. Avant, la barre prenait la couleur d'une note quelconque de la ligne, et
        // changeait de couleur au relâchement (essai du 23/12, EF-16).
        couleurLigne(c, r) {
            const L = this._lignes[r], e = this._etats[c];
            if (!L || !e) return '';
            const v = this._voixLigne(e, L);
            let x = v != null ? e.info.voix[v] : null;
            if (!x && L.midi != null) { const d = this.accord(c), i2 = voixDe({ ...d, extraNotes: (d.extraNotes || []).concat([noteDe(L.midi)]) }); x = i2.voix[i2.libres[i2.libres.length - 1]]; }
            const hex = ((x && ROLE_COLOR[x.role]) || ROLE_COLOR.neutral).replace('#', '');
            return [0, 2, 4].map(o => parseInt(hex.substr(o, 2), 16)).join(',');
        }
        // OÙ LA NOTE VA TOMBER (EF-10) : le contour de la place d'arrivée, dessiné sur les cases elles-mêmes, pendant un tracé, un étirement ou un déplacement. La barre continue de suivre la
        // souris au pixel par-dessus. `places` : [{ c, r, k, n }].
        marquerArrivee(g, places, refus = false) {
            const id = refus + '|' + places.map(p => [p.c, p.r, p.k, p.n].join('/')).join();
            if (g.arrivee === id) return;
            g.arrivee = id;
            if (this.modeTel()) this.majConsigne(places, refus);
            this.nettoyerCibles();
            places.forEach(p => { for (let j = 0; j < p.n; j++) {
                const el = this.grille.querySelector(`.sq-case[data-c="${p.c}"][data-r="${p.r}"][data-k="${p.k + j}"]`);
                if (!el) continue;
                el.classList.add('sq-cible'); el.classList.toggle('sq-refus', refus);
                if (j === 0) el.classList.add('sq-cible-g');
                if (j === p.n - 1) el.classList.add('sq-cible-d');
            } });
        }
        // Une suite de cases contiguës → les places qu'elle dessine (une par accord).
        placesDeCases(cases, r) {
            const parAccord = new Map();
            cases.forEach(q => { const p = parAccord.get(q.c); if (!p) parAccord.set(q.c, { c: q.c, r, k: q.k, f: q.k }); else { p.k = Math.min(p.k, q.k); p.f = Math.max(p.f, q.k); } });
            return [...parAccord.values()].map(p => ({ c: p.c, r, k: p.k, n: p.f - p.k + 1 }));
        }
        poserTrace(g, gauche, droite, refRect, i = 0, r = g.r, c = g.depart.c) {
            let t = document.querySelector(`.sq-trace[data-i="${i}"]`);
            if (!t) { t = document.createElement('div'); if (i === 0) t.id = 'sq-trace'; t.className = 'sq-trace'; t.dataset.i = i; t.setAttribute('aria-hidden', 'true'); document.body.appendChild(t); }
            const rgb = this.couleurLigne(c, r);
            t.style.cssText = `left:${Math.round(gauche * 10) / 10}px;top:${refRect.top + 2}px;width:${Math.max(4, droite - gauche)}px;height:${refRect.height - 4}px;--sq-rgb:${rgb || '170,150,255'}`;
        }
        retirerTrace() {
            document.querySelectorAll('.sq-trace').forEach(t => t.remove());
            this.nettoyerCibles();
            this.grille.querySelectorAll('.sq-fantome').forEach(x => x.classList.remove('sq-fantome'));
            this.majConsigne();
        }
        // Création : la barre va de la case touchée au pointeur.
        tracerPeinture(g, x) {
            if (!g.cases) {
                g.cases = this.casesLigne(g.r);
                g.s0 = g.cases.findIndex(q => q.c === g.depart.c && q.k === g.depart.k);
                document.body.classList.add('sq-etire');
            }
            if (g.s0 < 0) return;
            const cs = g.cases, S = cs[g.s0].rect, dernier = cs[cs.length - 1].rect;
            g.xTrace = x;
            let gauche = S.left + 1, droite = S.right - 1;
            if (x >= S.left) droite = Math.max(droite, Math.min(x, dernier.right - 1));
            else gauche = Math.min(gauche, Math.max(x, cs[0].rect.left + 1));
            this.poserTrace(g, gauche, droite, S);
            this.marquerArrivee(g, this.placesDeCases(this.crochesPeinture(g), g.r));
        }
        // Les cases que la barre couvre au relâchement, dans l'ordre du tracé (de la case touchée vers le pointeur).
        crochesPeinture(g) {
            const cs = g.cases, b = this.bordProche(cs, g.xTrace, g.xTrace >= cs[g.s0].rect.left ? 'fin' : 'debut');
            const premiere = Math.min(b, g.s0), derniere = Math.max(b - 1, g.s0), ordre = [];
            if (b > g.s0) for (let i = g.s0; i <= derniere; i++) ordre.push(cs[i]); else for (let i = g.s0; i >= premiere; i--) ordre.push(cs[i]);
            return ordre;
        }
        // Étirement d'une poignée : un bord fixe, l'autre au pointeur (dans les limites de la note voisine et de l'accord).
        tracerEtirement(g, x) {
            const { c } = g.depart, { v, fixe, cote } = g.etire;
            const etat = this._etats[c];
            if (!g.cases) {
                g.cases = this.casesLigne(g.r).filter(q => q.c === c);
                g.limites = limitesEtirement(etat, v, fixe, cote, etat.info.croches);
                const [d, f] = bornesBarre(etat, v, fixe);
                g.bornes = [d, f];
                for (let j = d; j <= f; j++) { const q = g.cases[j]; if (q) q.el.classList.add('sq-fantome'); }   // l'ancienne note reste pâle sous la nouvelle
            }
            const cs = g.cases, [d, f] = g.bornes, [lo, hi] = g.limites;
            if (!cs[d] || !cs[f] || !cs[lo] || !cs[hi]) return;
            g.xTrace = x;
            if (cote === 'd') this.poserTrace(g, cs[d].rect.left + 1, Math.min(Math.max(x, cs[d].rect.right - 1), cs[hi].rect.right - 1), cs[d].rect);
            else this.poserTrace(g, Math.max(Math.min(x, cs[f].rect.left + 1), cs[lo].rect.left + 1), cs[f].rect.right - 1, cs[f].rect);
            const k = this.crocheEtirement(g);
            this.marquerArrivee(g, [cote === 'd' ? { c, r: g.r, k: d, n: k - d + 1 } : { c, r: g.r, k, n: f - k + 1 }]);
        }
        // La croche où s'arrêtera le bout tiré, au plus proche du pointeur.
        crocheEtirement(g) {
            const cote = g.etire.cote, b = this.bordProche(g.cases, g.xTrace, cote === 'd' ? 'fin' : 'debut'), [lo, hi] = g.limites, [d, f] = g.bornes;
            return cote === 'd' ? borner(b - 1, d, hi) : borner(b, lo, f);
        }
        validerEtirement(g) {
            const { c } = g.depart, { v, fixe, cote } = g.etire;
            const cs = g.cases;
            this.retirerTrace();
            if (!cs || g.xTrace == null) return;
            const k = this.crocheEtirement(g);
            const m = this.enCours(g, c);
            if (!etirerNote(m.etat, v, fixe, cote, k, m.etat.info.croches)) return;
            this.retenirLongueur(m.etat, v, fixe);
            this.choisirSansJouer(c, true);
            this.ecrire(new Map([[c, m]]), g);
            this._etats[c] = { ...m.etat, motif: 'main' };
        }

        // La longueur de la note qu'on vient de tracer ou d'étirer devient celle du clic suivant (EF-07).
        retenirLongueur(etat, v, k) { const [d, f] = bornesBarre(etat, v, k); this.longueur = f - d + 1; }
        // Combien de croches poserait un clic ici : la longueur retenue, coupée par la note suivante de la ligne ou par la fin de l'accord.
        longueurAuClic(c, r, k) {
            const e = this._etats[c], L = this._lignes[r];
            if (this.modeTel() || !e || !L) return 1;
            const v = this._voixLigne(e, L);
            let n = 1;
            while (n < this.longueur && k + n < e.info.croches && (v == null || !e.on.has(cle(v, k + n)))) n++;
            return n;
        }

        // Peindre d'un trait = UNE note tenue (le cahier : « une note longue est faite de croches soudées, qu'on peint d'un glissé ») : les croches posées par le
        // même glissé, côte à côte sur la même ligne, se soudent entre elles — et à elles seules : une note déjà là, ou posée par un autre geste, n'est jamais
        // soudée par ricochet (12/11 : « 2 notes consécutives ne doivent pas constituer une note tenue »). Un pointeur rapide saute des cases : celles du milieu
        // sont peintes aussi, dans l'ordre du trait. En mode « enlever », chaque case touchée enlève sa note ENTIÈRE.
        peindre(g, c, k) {
            const d = g.derniere;
            if (d && d.c === c && Math.abs(k - d.k) > 1) {
                const pas = k > d.k ? 1 : -1;
                for (let j = d.k + pas; j !== k; j += pas) this.peindreUne(g, c, j);
            }
            this.peindreUne(g, c, k);
        }

        peindreUne(g, c, k) {
            const id = c + '/' + k;
            if (g.faites.has(id)) return;
            g.faites.add(id);
            const m = this.enCours(g, c);
            // La ligne visée se retrouve par sa HAUTEUR, pas par son rang : poser la première croche d'une note libre fait redessiner le séquenceur, et en vue Piano la fenêtre
            // des lignes suit la note la plus aiguë, donc le rang `g.r` désigne alors une autre hauteur (essai du 23/12 : un tracé de quatre croches en F4 posait F4, F#4, G4, G#4).
            if (g.midiLigne === undefined) { const L0 = this._lignes[g.r]; g.midiLigne = L0 && L0.type !== 'voix' ? L0.midi : null; }
            let r = g.r;
            if (g.midiLigne != null) { const j = this._lignes.findIndex(L => L.type !== 'voix' && L.midi === g.midiLigne); if (j >= 0) r = j; }
            const v = this.voixDuGeste(m, c, r, g.mode === 'on');
            if (v == null) return;
            const d = g.derniere;
            if (!poserCroche(m.etat, v, k, g.mode === 'on')) { g.derniere = null; return; }
            if (g.mode === 'on') {
                if (d && d.c === c && d.v === v && Math.abs(k - d.k) === 1) souder(m.etat, v, Math.max(k, d.k));
                g.derniere = { c, k, v };
                if (!g.muet) this.jouerNote(c, m.etat.info.voix[v].midi, 'normal');
                if (g.trace) g.muet = true;   // un tracé au pixel : la note ne s'entend qu'une fois, pas à chaque croche posée d'un coup
            }
            g.pose = true;
            if (g.lot) return;   // un tracé au pixel : toutes ses croches s'écrivent d'un coup (voir surRelache)
            // Écrit à chaque case traversée (le dessin suit le doigt), sous UNE seule annulation pour tout le geste.
            // L9b : le premier trait CHOISIT l'accord (comme un clic ou l'étirement d'une poignée) : sans accord choisi, la lecture emmènerait la vue sur la ligne qui sonne, loin de ce qu'on dessine.
            if (!g.annulationPosee) this.choisirSansJouer(c, true);
            this.ecrire(new Map([[c, m]]), g);
            this._etats[c] = { ...m.etat, motif: 'main' };
        }

        surRelache(e) {
            const g = this._geste;
            if (g && g.minuteur) clearTimeout(g.minuteur);
            this._geste = null;
            document.body.classList.remove('sq-etire');
            if (!g) return;
            if (g.type === 'boucle') {
                if (g.retire && !g.bouge) { this.retirerBoucle(); return; }
                if (!g.bouge) { this.app.placerDepart(this._s, g.c0); return; }
                if (g.bouge && g.x != null) this.accrocherBoucle(g, g.x);   // l'accrochage à l'accord le plus proche, seulement au relâchement
                const bande = this.grille.querySelector('.sq-boucle'); if (bande) bande.style.clipPath = '';
                this.app.validerPlage(); // le tracé n'a touché que les bandes : un seul redessin complet, ici
                return;
            }
            if (g.type === 'noms-tel') { this.finNomsTel(g, e); return; }
            if (g.tel && !g.engage && g.note && !g.surVide) { this.toucherNote(g.note); return; }
            if (g.tel) this._dernierToucher = null;
            if (g.type === 'noms') return;   // la sélection s'est faite sous la souris
            if (g.type === 'deplace') { this.finDeplacement(g, e); return; }
            if (g.type === 'lasso') { this.finLasso(g); return; }
            if (g.type === 'etire-groupe') { if (g.trace) this.validerGroupe(g); return; }
            if (g.selectionSeule && !g.bouge && g.note) { this.sel = [{ c: g.note.c, k: g.note.d, midi: g.note.midi }]; this.choisirSansJouer(g.note.c); this.marquerSelection(); return; }
            if (g.etire && g.trace) { this.validerEtirement(g); return; }
            if (g.trace) {
                // Le tracé au pixel s'accroche ICI : à la croche la plus proche du pointeur.
                const ordre = this.crochesPeinture(g);
                this.retirerTrace();
                this.longueur = this.placesDeCases(ordre, g.r)[0].n;   // (dans l'accord de départ)
                if (ordre.length > 1) {
                    // UNE écriture pour tout le tracé : écrire croche par croche redessinait tout le séquenceur huit fois de suite et figeait l'écran au relâché (mesuré le 23/12 : 210 à 420 ms).
                    g.lot = true;
                    // La barre montrée est la note posée : ce qu'elle recouvre lui laisse la place (EF-03 : on obtenait trois morceaux autour de la note déjà là).
                    this.placesDeCases(ordre, g.r).forEach(p => { const m = this.enCours(g, p.c), v = this.voixDuGeste(m, p.c, g.r, true); if (v != null) faireLaPlace(m.etat, v, p.k, p.k + p.n - 1); });
                    ordre.forEach(q => this.peindre(g, q.c, q.k));
                    if (!g.pose) return;   // toutes les croches étaient déjà prises : rien à écrire
                    if (g.tel) { const q = this.placesDeCases(ordre, g.r)[0], m = this.enCours(g, q.c), v = this.voixDuGeste(m, q.c, g.r, false); g.neuve = v != null ? { c: q.c, k: q.k, midi: m.etat.info.voix[v].midi } : null; }
                    this.choisirSansJouer(g.depart.c, true);
                    if (g.neuve) this.sel = [g.neuve];   // au doigt, la note qu'on vient de tracer reste choisie : on la reprend aussitôt par un bout
                    this.ecrire(new Map(g.etats), g);
                    return;
                }
                g.bouge = false;   // la barre n'a pas dépassé sa croche de départ : c'est un simple clic
            }
            if (g.bouge) return; // un glissé : tout est déjà peint
            const { c, k } = g.depart;
            const m = this.enCours(g, c);
            const v = this.voixDuGeste(m, c, g.r, true);
            if (v == null) return;
            const etat = m.etat;
            let entendre = null;
            if (etat.on.has(cle(v, k))) {
                poserCroche(etat, v, k, false);
            } else {
                // LE CLIC REPREND LA LONGUEUR DE LA DERNIÈRE NOTE tracée ou étirée (EF-07 ; Logic et FL Studio font ainsi : une fois la noire réglée, tout se pose au clic). La note s'arrête avant
                // la suivante et à la fin de l'accord. Au téléphone, un toucher pose toujours une croche.
                for (let j = 0, n = this.longueurAuClic(c, g.r, k); j < n; j++) if (poserCroche(etat, v, k + j, true) && j) souder(etat, v, k + j);
                this._poseeA = performance.now();   // un double-clic dans le vide pose la note, il ne la pose pas pour l'effacer aussitôt
                entendre = niveauDe(etat, v, k);
            }
            // La hauteur est lue AVANT d'écrire : une note libre muette élaguée par l'écriture renumérote les voix qui la suivent.
            const midi = etat.info.voix[v] ? etat.info.voix[v].midi : null;
            this.choisirSansJouer(c, true);
            if (g.tel && midi != null) this.sel = [{ c, k, midi }];
            this.ecrire(new Map([[c, m]]));
            if (entendre && midi != null) this.jouerNote(c, midi, entendre);
        }

        // Le niveau commun des notes choisies ('doux', 'normal', 'fort'), ou null si elles diffèrent ou si rien n'est choisi.
        niveauSelection() {
            const niveaux = this.sel.map(it => this.noteDe(it)).filter(Boolean).map(n => niveauDe(this._etats[n.c], n.v, n.d));
            return niveaux.length && niveaux.every(x => x === niveaux[0]) ? niveaux[0] : null;
        }
        // Règle d'un coup le niveau de toutes les notes choisies, sous UNE annulation (23/12).
        appliquerNiveau(niv) {
            const notes = this.sel.map(it => this.noteDe(it)).filter(Boolean);
            if (!notes.length) return;
            const g = { etats: new Map(), annulationPosee: false };
            notes.forEach(n => {
                const m = this.enCours(g, n.c), deb = debutBarre(m.etat, n.v, n.d);
                if (niv === 'normal') m.etat.niveaux.delete(cle(n.v, deb)); else m.etat.niveaux.set(cle(n.v, deb), niv);
            });
            this.ecrire(g.etats, g);
            this.marquerSelection();
            this.majNiveaux();
            const n0 = notes[0];
            this.jouerNote(n0.c, n0.midi, niv);
        }
        // Le groupe p · mf · f (ordinateur) : toujours là, à place fixe, grisé tant que rien n'est choisi, et le niveau commun des notes choisies y est enfoncé.
        majNiveaux() {
            const grp = document.getElementById('sq-niveaux');
            if (!grp) return;
            // Au téléphone, une note choisie remplace la rangée Copier · Coller · Vider par ses outils (p · mf · f, Effacer, fermer) : même place, même hauteur, rien ne bouge dessous.
            const tel = this.modeTel(), note = tel && this.sel.length > 0, outils = document.getElementById('sq-note-outils');
            grp.hidden = tel && !note;
            if (outils) outils.hidden = !note;
            this.racine.classList.toggle('note-choisie', note);
            if (!this._geste) this.majConsigne();
            grp.title = this.sel.length ? '' : 'Intensité : choisir d’abord une ou plusieurs notes';
            const choisies = this.sel.length > 0;
            const commun = this.niveauSelection();
            grp.querySelectorAll('button[data-niveau]').forEach(b => {
                b.disabled = !choisies;
                b.setAttribute('aria-pressed', String(commun === b.dataset.niveau));
            });
        }

        // ---- Sélection, déplacement et étirement en groupe (L2, 14/11) -----------------------------------------------------------------------
        // Tout s'écrit dans le MODÈLE (enCours / voixDuGeste / ecrire), jamais par des clics simulés : le premier essai de l'aperçu raccourcissait les notes.
        // La hauteur (midi) de la ligne `r` de l'accord `c` : celle de sa voix, ou celle de la note libre / de la hauteur de la ligne.
        midiDeLigne(c, r) {
            const L = this._lignes && this._lignes[r], e = this._etats && this._etats[c];
            if (!L || !e) return null;
            const v = this._voixLigne(e, L);
            return v != null ? e.info.voix[v].midi : (L.midi != null ? L.midi : null);
        }
        // La note { c, k, midi } relue dans le modèle : sa ligne, sa voix, son début d et sa fin f, sa longueur n. Null si elle n'y est plus ou n'est pas à l'écran.
        noteDe(it) {
            const e = this._etats && this._etats[it.c];
            if (!e || !this._lignes || !this._montres.includes(it.c)) return null;
            for (let r = 0; r < this._lignes.length; r++) {
                const v = this._voixLigne(e, this._lignes[r]);
                if (v == null || e.info.voix[v].midi !== it.midi || !e.on.has(cle(v, it.k))) continue;
                const [d, f] = bornesBarre(e, v, it.k);
                return { c: it.c, r, v, d, f, n: f - d + 1, midi: it.midi };
            }
            return null;
        }
        memeNote(it, n) { return it.c === n.c && it.midi === n.midi && it.k >= n.d && it.k <= n.f; }
        dansSel(n) { return this.sel.some(it => this.memeNote(it, n)); }
        // Surbrillance claire : un seul trait autour de la NOTE entière (haut, bas, et les deux bouts), jamais autour de chaque croche.
        marquerSelection() {
            this.grille.querySelectorAll('.sq-sel').forEach(x => x.classList.remove('sq-sel', 'sq-sel-g', 'sq-sel-d'));
            const vus = new Set();
            this.sel = this.sel.map(it => this.noteDe(it)).filter(Boolean).map(n => ({ c: n.c, k: n.d, midi: n.midi })).filter(it => { const id = it.c + '/' + it.midi + '/' + it.k; if (vus.has(id)) return false; vus.add(id); return true; });
            this.sel.forEach(it => {
                const n = this.noteDe(it);
                for (let k = n.d; k <= n.f; k++) {
                    const el = this.grille.querySelector(`.sq-case[data-c="${n.c}"][data-r="${n.r}"][data-k="${k}"]`);
                    if (!el) continue;
                    el.classList.add('sq-sel');
                    if (k === n.d) el.classList.add('sq-sel-g');
                    if (k === n.f) el.classList.add('sq-sel-d');
                }
            });
            this.majNiveaux();   // APRÈS le tri ci-dessus : une note disparue (Annuler) laissait ses outils allumés
        }
        // Les croches des accords montrés, bout à bout : de quoi déplacer une note d'un accord à l'autre.
        decalages() {
            const off = new Map(); let t = 0;
            this._montres.forEach(c => { off.set(c, t); t += this._etats[c].info.croches; });
            return { off, ordre: this._montres.slice() };
        }
        // Où va la note si on la décale de dG croches et dr lignes ; null si elle ne tient pas ENTIÈRE dans un accord, sort des lignes, ou n'a pas de voix à cet endroit.
        placer(it, dG, dr, D) { return this.placerNote(this.noteDe(it), dG, dr, D); }
        placerNote(n, dG, dr, D) {
            if (!n) return null;
            const G = D.off.get(n.c) + n.d + dG;
            if (G < 0) return null;
            let c1 = null;
            D.ordre.forEach(c => { if (G >= D.off.get(c)) c1 = c; });
            if (c1 == null) return null;
            const k1 = G - D.off.get(c1), r1 = n.r + dr;
            if (k1 + n.n > this._etats[c1].info.croches || r1 < 0 || r1 >= this._lignes.length) return null;
            const L = this._lignes[r1];
            if (L.type === 'voix' && this._voixLigne(this._etats[c1], L) == null) return null;
            return { c: c1, k: k1, r: r1, n: n.n, midi: this.midiDeLigne(c1, r1) };
        }
        nettoyerCibles() { this.grille.querySelectorAll('.sq-cible, .sq-refus').forEach(x => x.classList.remove('sq-cible', 'sq-cible-g', 'sq-cible-d', 'sq-refus')); }
        // Le glissé d'une note : une copie de CHAQUE note choisie suit la souris (EF-12 : seule la note saisie bougeait), les originales restent pâles, la place d'arrivée est cernée, chaque
        // ligne survolée fait entendre sa note.
        deplacerGeste(g, e) {
            const ecart = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
            const f = document.getElementById('sq-fantome');
            const caseDe = (n, k) => this.grille.querySelector(`.sq-case[data-c="${n.c}"][data-r="${n.r}"][data-k="${k}"]`);
            if (!g.bouge) {
                if (ecart < 4) return;
                g.bouge = true;
                if (!this.dansSel(g.note)) { this.sel = [{ c: g.note.c, k: g.note.d, midi: g.note.midi }]; this.marquerSelection(); }
                // La note saisie d'abord : c'est elle qui donne la hauteur entendue.
                g.notes = this.sel.map(it => this.noteDe(it)).filter(Boolean).sort((a, b) => (this.memeNote({ c: b.c, midi: b.midi, k: b.d }, g.note) ? 1 : 0) - (this.memeNote({ c: a.c, midi: a.midi, k: a.d }, g.note) ? 1 : 0));
                g.copies = [];
                const ancre = caseDe(g.note, g.note.d), vue = this.grille.getBoundingClientRect();
                if (f && ancre) {
                    const a = ancre.getBoundingClientRect();
                    f.innerHTML = ''; f.style.width = (g.largeur || 34) + 'px'; f.style.height = (g.hauteur || 26) + 'px'; f.hidden = false;
                    g.notes.forEach((n, i) => {
                        const q0 = caseDe(n, n.d), q1 = caseDe(n, n.f), modele = q0 && q0.querySelector('.sq-note');
                        if (!modele || !q1) return;
                        const r0 = q0.getBoundingClientRect(), r1 = q1.getBoundingClientRect();
                        if (i > 0 && (r0.bottom < vue.top || r0.top > vue.bottom)) return;   // une note choisie qui a défilé hors de la vue ne flotte pas sur la barre d'outils
                        const boite = document.createElement('div'), copie = modele.cloneNode(true);
                        boite.className = 'sq-fantome-note';
                        boite.style.cssText = `left:${r0.left - a.left}px;top:${r0.top - a.top}px;width:${r1.right - r0.left}px;height:${r0.height}px`;
                        copie.querySelectorAll('.sq-bord').forEach(x => x.remove());
                        boite.appendChild(copie); f.appendChild(boite);
                        g.copies.push({ n, copie });
                    });
                }
                g.notes.forEach(n => { for (let k = n.d; k <= n.f; k++) { const el = caseDe(n, k); if (el) el.classList.add('sq-fantome'); } });
                document.body.classList.add('sq-deplace');
            }
            g.copie = !!e.altKey;   // Alt se presse ou se relâche à tout moment du glissé : c'est l'état au lâcher qui compte
            document.body.classList.toggle('sq-copie', g.copie);
            const px = e.clientX - (g.prise ? g.prise.dx : 0), py = e.clientY - (g.prise ? g.prise.dy : 0);
            if (f) f.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
            this.defilerAuBord(g, e);
            // LA NOTE VA OÙ ON LA VOIT (EF-01) : c'est le chemin parcouru par la NOTE, arrondi à la croche et à la ligne les plus proches, qui dit où elle tombe. Avant, c'était la case sous la
            // souris : 5 px suffisaient à la décaler d'une croche si on l'avait saisie près d'un trait, et 29 px pouvaient ne rien faire.
            const depart = caseDe(g.note, g.note.d);
            if (!depart) return;
            const r = depart.getBoundingClientRect(), pasX = r.width || 34, pasY = this.pasLigne();
            const dx = px - r.left, dy = py - r.top;
            const brut = dx / pasX;
            // LA LIGNE DE DÉPART TIENT (23/12, « souris très sensible ») : pour un geste surtout horizontal, la note ne quitte sa ligne qu'aux sept dixièmes d'une ligne,
            // et jamais avant 15 px : sur des lignes fines (27/12), la même main qui tremble la ferait changer de hauteur.
            let dr = Math.abs(e.clientX - g.x0) > Math.abs(e.clientY - g.y0) && Math.abs(dy) <= Math.max(pasY * 0.7, 15) ? 0 : Math.round(dy / pasY);
            const rangs = g.notes.map(n => n.r);
            dr = borner(dr, -Math.min(...rangs), this._lignes.length - 1 - Math.max(...rangs));
            const D = this.decalages(), dG = this.calerDansAccord(g.notes, brut, dr, D);
            const cle2 = `${dG}/${dr}`;
            if (cle2 === g.vue) return;   // même place d'arrivée : la copie a suivi la souris, le reste est déjà à jour (refaire ces calculs à chaque pixel saccadait les machines lentes)
            g.vue = cle2;
            g.cible = { dG, dr };
            if (dG == null) {
                // Aucune place ne convient (une ligne que l'accord n'a pas) : la case refusée est montrée en rouge (EB-04).
                g.refus = 'hors';
                document.body.classList.add('sq-refus-curseur');
                this.marquerArrivee(g, g.notes.map(n => ({ c: n.c, r: n.r + dr, k: n.d, n: n.n })), true);
                return;
            }
            g.refus = null;
            document.body.classList.remove('sq-refus-curseur');
            const places = g.notes.map(n => this.placerNote(n, dG, dr, D));
            this.marquerArrivee(g, places);
            // Le nom écrit sur chaque copie dit la hauteur où elle tombe (essai du 20/11, amélioration 13).
            if (this.contenu === 'notes') g.copies.forEach(o => {
                const p = places[g.notes.indexOf(o.n)];
                if (p && p.midi != null && o.copie.textContent.trim()) o.copie.textContent = midiToDisplayName(p.midi, this.app.useFlatsForRoot(this.accord(p.c).root));
            });
            if (this.app.sonDeplacementSeq !== false && places[0]) {
                const id = places[0].r + '/' + places[0].c;
                if (id !== g.derniere) { g.derniere = id; this.ecouterLigne(places[0].c, places[0].r); }
            }
        }
        // La hauteur d'une ligne à l'écran, interligne compris.
        pasLigne() {
            const a = this.grille.querySelector('.sq-etiq[data-r="0"]'), b = this.grille.querySelector('.sq-etiq[data-r="1"]');
            return a && b ? Math.max(8, b.getBoundingClientRect().top - a.getBoundingClientRect().top) : (a ? a.getBoundingClientRect().height + 3 : 29);
        }
        // Le décalage le plus proche de `brut` (en croches, non arrondi) où TOUTES les notes tiennent chacune dans un accord ; null s'il n'y en a pas. Une note longue BUTE contre le bord de
        // l'accord au lieu d'être refusée (EF-02 : monter une ronde d'un demi-ton échouait pour 4 px de travers), et passe dans l'accord voisin quand on en a fait la moitié.
        calerDansAccord(notes, brut, dr, D) {
            const total = D.ordre.reduce((x, c) => x + this._etats[c].info.croches, 0);
            const essais = [];
            for (let x = -total; x <= total; x++) essais.push(x);
            // À égale distance de deux places, la plus proche du DÉPART l'emporte (au centième de croche : sinon un arrondi d'écran décidait à la place de la main).
            const loin = p => Math.abs(p - brut) + 0.01 * Math.abs(p);
            essais.sort((p, q) => loin(p) - loin(q));
            const tient = x => notes.every(n => this.placerNote(n, x, dr, D));
            // Buter, c'est au plus la moitié de la plus longue note ; plus loin, seulement si la note tient déjà sur sa place de départ. Sinon c'est la LIGNE qui manque à l'accord : la note
            // sauterait dans un autre accord sans qu'on ait bougé de côté.
            const portee = tient(0) ? Infinity : Math.max(...notes.map(n => n.n)) / 2 + 0.5;
            const x = essais.find(x => Math.abs(x - brut) <= portee && tient(x));
            return x === undefined ? null : x;
        }
        // Entendre la hauteur de la ligne survolée (comme GarageBand), avec l'instrument du morceau.
        ecouterLigne(c, r) {
            const midi = this.midiDeLigne(c, r);
            if (midi != null) this.jouerNote(c, midi, 'normal');
        }
        finDeplacement(g, e) {
            const f = document.getElementById('sq-fantome');
            if (f) { f.hidden = true; f.innerHTML = ''; }
            document.body.classList.remove('sq-deplace', 'sq-refus-curseur', 'sq-copie');
            this.grille.querySelectorAll('.sq-fantome').forEach(x => x.classList.remove('sq-fantome'));
            this.nettoyerCibles();
            this.majConsigne();
            if (!g.bouge) {   // un simple clic sur une note d'un groupe garde cette seule note
                this.sel = [{ c: g.note.c, k: g.note.d, midi: g.note.midi }]; this.choisirSansJouer(g.note.c); this.marquerSelection();
                // « Quand je clique sur une barre déjà existante, j'aimerais pouvoir entendre le son » (l'utilisateur, 15/11) : un CLIC (pas un glissé : le déplacement a son propre réglage « Son au déplacement »).
                this.jouerNote(g.note.c, g.note.midi, 'normal');
                return;
            }
            if (e && typeof e.altKey === 'boolean') g.copie = e.altKey;
            const o = g.cible;
            if (!o || (o.dG === 0 && o.dr === 0)) return;
            if (o.dG == null) { this._refus = 'hors'; if (this.app.flashHint) this.app.flashHint(this.messageRefus()); return; }
            if (!this.deplacer(o.dG, o.dr, g.copie, true) && this.app.flashHint) this.app.flashHint(this.messageRefus());
        }
        messageRefus() { return this._refus === 'occupee' ? 'Déplacement impossible : une autre note occupe déjà cette place' : 'Déplacement impossible : la note sortirait de la mesure, ou l’accord n’a pas cette ligne'; }
        // Déplacer toutes les notes choisies du même écart, sous UNE annulation. Une note garde exactement sa longueur ; si l'une d'elles ne tient pas (hors de son accord, sur une
        // autre note), RIEN ne change.
        // `ecrase` (à la souris, où l'on voit la place d'arrivée) : la note posée prend la place de celle qui s'y trouvait (EF-03). Aux flèches, une note en travers du chemin ARRÊTE le
        // déplacement : sans cela, monter une note de trois lignes effacerait celles qu'elle traverse. `this._refus` garde la RAISON d'un refus : 'hors' ou 'occupee' (EB-04).
        deplacer(dG, dr, copie = false, ecrase = false) {
            const D = this.decalages(), g = { etats: new Map(), annulationPosee: false }, liste = [];
            this._refus = null;
            const ok = this.sel.every(it => { const n = this.noteDe(it), p = this.placer(it, dG, dr, D); if (!n || !p) return false; liste.push({ n, p }); return true; });
            if (!ok) { this._refus = 'hors'; return false; }
            // 1) on retire toutes les notes qui bougent, en gardant leur force
            liste.forEach(x => { const m = this.enCours(g, x.n.c); x.niveau = niveauDe(m.etat, x.n.v, x.n.d); if (!copie) retirerCroches(m.etat, x.n.v, x.n.d, x.n.f); });
            // 2) on les repose ; si une case est prise par une AUTRE note, on abandonne tout (rien n'est écrasé en silence)
            let pose = true;
            liste.forEach(x => {
                if (!pose) return;
                const m = this.enCours(g, x.p.c), v = this.voixDuGeste(m, x.p.c, x.p.r, true);
                if (v == null) { pose = false; return; }
                if (ecrase) faireLaPlace(m.etat, v, x.p.k, x.p.k + x.p.n - 1);
                else for (let j = 0; j < x.p.n; j++) if (m.etat.on.has(cle(v, x.p.k + j))) { pose = false; return; }
                for (let j = 0; j < x.p.n; j++) { const x2 = cle(v, x.p.k + j); m.etat.on.add(x2); if (j > 0) m.etat.soude.add(x2); }
                if (x.niveau !== 'normal') m.etat.niveaux.set(cle(v, x.p.k), x.niveau);
            });
            if (!pose) { this._refus = 'occupee'; return false; }
            this.choisirSansJouer(liste[0].p.c);   // l'accord d'arrivée est choisi dans la grille (avant la sélection : ce redessin-là vide ce qui n'est plus à sa place)
            this.sel = liste.map(x => ({ c: x.p.c, k: x.p.k, midi: x.p.midi }));   // posée AVANT l'écriture : le redessin la marque
            this.ecrire(new Map(g.etats), g);
            return true;
        }
        // Étirer toutes les notes choisies du même nombre de croches que la poignée tenue (une seule annulation pour tout le geste).
        // PLUSIEURS NOTES ÉTIRÉES À LA SOURIS : une barre par note, chacune suit le pointeur AU PIXEL (même écart que la note saisie) ; rien n'est écrit avant le relâchement,
        // où toutes les notes gagnent (ou perdent) le même nombre de croches (retour du 23/12 : « je n'ai pas le suivi au pixel sur les barres »). Au doigt : comme avant.
        tracerGroupe(g, x) {
            if (!g.items) {
                g.items = [];
                this.sel.forEach(it => {
                    const n = this.noteDe(it);
                    if (!n || g.items.some(o => o.n.c === n.c && o.n.v === n.v && o.n.d === n.d)) return;
                    const etat = this._etats[n.c], fixe = g.cote === 'd' ? n.d : n.f;
                    const cases = this.casesLigne(n.r).filter(q => q.c === n.c);
                    const bornes = bornesBarre(etat, n.v, fixe), limites = limitesEtirement(etat, n.v, fixe, g.cote, etat.info.croches);
                    for (let j = bornes[0]; j <= bornes[1]; j++) if (cases[j]) cases[j].el.classList.add('sq-fantome');
                    g.items.push({ n, fixe, cases, bornes, limites });
                });
                g.cases = g.items.flatMap(o => o.cases);
                g.ref = g.items.find(o => o.n.c === g.note.c && o.n.v === g.note.v && o.n.d === g.note.d) || g.items[0];
            }
            if (!g.ref) return;
            g.xTrace = x;
            const bordX = (o) => { const [d, f] = o.bornes; return o.cases[g.cote === 'd' ? f : d] ? (g.cote === 'd' ? o.cases[f].rect.right : o.cases[d].rect.left) : null; };
            const bref = bordX(g.ref); if (bref == null) return;
            const ecart = x - bref;   // le même écart pour toutes les barres : elles restent côte à côte, comme les notes
            g.items.forEach((o, i) => {
                const cs = o.cases, [d, f] = o.bornes, [lo, hi] = o.limites;
                if (!cs[d] || !cs[f] || !cs[lo] || !cs[hi]) return;
                const cible = bordX(o) + ecart;
                if (g.cote === 'd') this.poserTrace(g, cs[d].rect.left + 1, Math.min(Math.max(cible, cs[d].rect.right - 1), cs[hi].rect.right - 1), cs[d].rect, i, o.n.r, o.n.c);
                else this.poserTrace(g, Math.max(Math.min(cible, cs[f].rect.left + 1), cs[lo].rect.left + 1), cs[f].rect.right - 1, cs[f].rect, i, o.n.r, o.n.c);
            });
            const delta = this.ecartGroupe(g);
            this.marquerArrivee(g, g.items.map(o => { const k = this.boutGroupe(g, o, delta); return g.cote === 'd' ? { c: o.n.c, r: o.n.r, k: o.bornes[0], n: k - o.bornes[0] + 1 } : { c: o.n.c, r: o.n.r, k, n: o.bornes[1] - k + 1 }; }));
        }
        // Étirement en groupe : de combien de croches le bout tiré bouge, et où s'arrête alors le bout de chaque note.
        ecartGroupe(g) {
            const ref = g.ref, b = this.bordProche(ref.cases, g.xTrace, g.cote === 'd' ? 'fin' : 'debut');
            return (g.cote === 'd' ? borner(b - 1, ref.bornes[0], ref.limites[1]) : borner(b, ref.limites[0], ref.bornes[1])) - g.k0;
        }
        boutGroupe(g, o, delta) {
            const [d, f] = o.bornes, [lo, hi] = o.limites;
            return g.cote === 'd' ? borner(o.n.f + delta, d, hi) : borner(o.n.d + delta, lo, f);
        }
        validerGroupe(g) {
            this.retirerTrace();
            if (!g.items || !g.ref || g.xTrace == null) return;
            const delta = this.ecartGroupe(g);
            if (!delta) return;
            let touche = false;
            g.items.forEach(o => {
                const m = this.enCours(g, o.n.c), k = this.boutGroupe(g, o, delta);
                if (etirerNote(m.etat, o.n.v, o.fixe, g.cote, k, m.etat.info.croches)) touche = true;
            });
            if (!touche) { if (this.app.flashHint) this.app.flashHint('Étirement impossible : la fin de la mesure ou une autre note est atteinte'); return; }
            const tenue = g.items.find(o => o.n.c === g.note.c && o.n.midi === g.note.midi && o.n.d === g.note.d);
            if (tenue) this.retenirLongueur(g.etats.get(tenue.n.c).etat, tenue.n.v, tenue.fixe);
            this.ecrire(new Map(g.etats), g);
            g.etats.forEach((m, c) => { this._etats[c] = { ...m.etat, motif: 'main' }; });
        }
        etirerGroupe(g, e) {
            const ecart = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
            if (!g.bouge && ecart < 4) return;
            if (!g.bouge) { g.bouge = true; document.body.classList.add('sq-etire'); }
            g.trace = true;
            this.tracerGroupe(g, e.clientX);
        }
        // Suppr / Retour arrière : toutes les notes choisies, d'une annulation.
        supprimerSelection() {
            const g = { etats: new Map(), annulationPosee: false };
            this.sel.forEach(it => { const n = this.noteDe(it); if (!n) return; const m = this.enCours(g, n.c); retirerCroches(m.etat, n.v, n.d, n.f); });
            this.sel = [];
            if (g.etats.size) this.ecrire(new Map(g.etats), g);
            else this.marquerSelection();
        }

        // ---- Le menu d'une note ---------------------------------------------------------------------------------------------------
        ouvrirMenuNote(el, x, y) {
            const menu = document.getElementById('sq-menu-note');
            if (!menu || el.dataset.v == null) return;
            const c = +el.dataset.c, k = +el.dataset.k, v = +el.dataset.v;
            const etat = this._etats[c];
            if (!etat || !etat.on.has(cle(v, k))) return;
            this._menuNote = { c, k, v };
            const copie = { on: new Set(etat.on), soude: new Set(etat.soude), niveaux: new Map(etat.niveaux) };
            const peut = {
                scinder: etat.soude.has(cle(v, k)),
                prolonger: prolongerNote(copie, v, k, etat.info.croches),
                supprimer: true, copier: true, dupliquer: true,
            };
            menu.querySelectorAll('button[data-sq-acte]').forEach(b => { b.disabled = !peut[b.dataset.sqActe]; b.hidden = (b.dataset.sqActe === 'copier' || b.dataset.sqActe === 'dupliquer') && this.modeTel(); });   // copier / dupliquer : ordinateur seulement
            menu.hidden = false;
            // Posé près du doigt ou du pointeur, jamais hors de l'écran.
            const larg = menu.offsetWidth, haut = menu.offsetHeight;
            menu.style.left = Math.max(8, Math.min(x, window.innerWidth - larg - 8)) + 'px';
            let haut0 = y;
            if (this.modeTel()) {
                // Au doigt : au-dessus de la note (sinon dessous), jamais SOUS le doigt, qui cachait la première ligne ; et la note dont on parle reste visible (24/12).
                const r = el.getBoundingClientRect();
                haut0 = r.top - haut - 8 >= 8 ? r.top - haut - 8 : r.bottom + 8;
            }
            menu.style.top = Math.max(8, Math.min(haut0, window.innerHeight - haut - 8)) + 'px';
        }

        fermerMenuNote() {
            const menu = document.getElementById('sq-menu-note');
            if (menu) menu.hidden = true;
            this._menuNote = null;
        }

        // Scinder, prolonger ou supprimer la note du menu : une seule annulation, comme tout geste d'écriture.
        agirNote(acte) {
            const cible = this._menuNote;
            this.fermerMenuNote();
            if (!cible) return;
            const { c, k, v } = cible;
            const g = { etats: new Map(), annulationPosee: false };
            const m = this.enCours(g, c);
            const etat = m.etat;
            let fait = false;
            if (acte === 'copier' || acte === 'dupliquer') {
                const n = this.noteDe({ c, k, midi: etat.info.voix[v].midi });
                if (!n) return;
                this.sel = [{ c, k: n.d, midi: n.midi }];
                this.choisirSansJouer(c); this.marquerSelection();
                this.copierNotes();
                if (acte === 'dupliquer' && !this.deplacer(n.n, 0, true)) this.app.flashHint && this.app.flashHint(this.messageRefus().replace('Déplacement impossible', 'Duplication impossible'));
                return;
            }
            if (acte === 'scinder') fait = scinderNote(etat, v, k);
            else if (acte === 'prolonger') fait = prolongerNote(etat, v, k, etat.info.croches);
            else if (acte === 'supprimer') fait = poserCroche(etat, v, k, false);
            if (!fait) return;
            this.choisirSansJouer(c, true);
            this.ecrire(new Map([[c, m]]), g);
            this._etats[c] = { ...m.etat, motif: 'main' };
        }

        // ---- Poignée de hauteur des lignes (cahier 3 bis, « règle définitive ») ------------------------------------------------------
        brancherPoignee() {
            const p = document.getElementById('sq-poignee');
            if (!p) return;
            p.addEventListener('pointerdown', (e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                p.setPointerCapture(e.pointerId);
                p.classList.add('tire'); // L5b : la languette reste bleue pendant qu'on tire (poignées unifiées)
                const nb = Math.max(1, (this._lignes || []).length);
                // L9a : on part de sa hauteur NATURELLE (celle de ses lignes), pas de la hauteur qu'il a : en plein écran il est étiré jusqu'en bas, et sur une fenêtre basse il est
                // plafonné (ses lignes y défilent) — le nombre de lignes que la place permet se compte depuis ce qu'elles demandent vraiment. limiterHauteur remet le plafond.
                this.racine.style.minHeight = ''; this.racine.style.maxHeight = 'none';
                const depart = { y: e.clientY, vis: this._visAffichees || nb, haut: this.racine.getBoundingClientRect().height };
                this.limiterHauteur();
                const bouger = (ev) => {
                    // 13/11 (« je préfère pouvoir voir plus de notes ») : la poignée ne change plus la hauteur des barres, elle change le NOMBRE de lignes visibles. Vers le haut = plus
                    // de lignes. Jamais plus que la place libre : la poignée s'arrête avant que rien ne passe sous la barre du haut.
                    const dy = depart.y - ev.clientY;
                    // L9a : au-delà de ce que la grille laisse de place, la poignée continue jusqu'à la barre du haut (la grille se masque, voir limiterHauteur).
                    const parPlace = depart.vis + Math.floor((this.placeTotale() - depart.haut) / (this.hauteurLigne() + 3));
                    this._visibles = borner(Math.round(depart.vis + dy / (this.hauteurLigne() + 3)), Math.min(2, nb), Math.max(Math.min(2, nb), Math.min(nb, parPlace)));
                    this.limiterHauteur();
                };
                const finir = () => {
                    p.classList.remove('tire');
                    p.removeEventListener('pointermove', bouger);
                    p.removeEventListener('pointerup', finir);
                    p.removeEventListener('pointercancel', finir);
                    this.limiterHauteur();
                };
                p.addEventListener('pointermove', bouger);
                p.addEventListener('pointerup', finir);
                p.addEventListener('pointercancel', finir);
            });
            // Double-clic : tout est visible.
            p.addEventListener('dblclick', () => {
                this._visibles = 0;
                this.limiterHauteur();
            });
        }

        // LA POIGNÉE DE LARGEUR (14/11) : au bord droit des croches, centrée sur les lignes de notes. Elle change la largeur de la croche de 14 à 90 px (jamais plus que
        // la place : la poignée reste dans la fenêtre), double-clic = 34 px. Retenue par appareil. La grille n'est pas redessinée pendant qu'on tire (poserColonnes) : la
        // poignée qu'on tient resterait sinon sans élément.
        brancherPoigneeLargeur() {
            const g = this.grille;
            const largeurMax = () => {
                const n = Math.max(1, this._nCroches || 1);
                return borner(Math.floor((g.clientWidth - 46 - 10 - LARGEUR_POIGNEE) / n), CROCHE_MIN, CROCHE_MAX);
            };
            const poser = (w, definitif) => {
                this.croche = borner(Math.round(w), CROCHE_MIN, largeurMax());
                this.poserColonnes();
                if (definitif) ecrireLocal(CLE_CROCHE, String(this.croche));
            };
            g.addEventListener('pointerdown', (e) => {
                const p = e.target.closest && e.target.closest('.sq-poignee-largeur');
                if (!p || e.button !== 0) return;
                e.preventDefault();
                const premiere = g.querySelector('.sq-case[data-r="0"]');
                if (!premiere) return;
                const gauche = premiere.getBoundingClientRect().left;
                const n = Math.max(1, this._nCroches || 1);
                p.classList.add('tire');
                document.body.classList.add('sq-etire-largeur');
                const bouger = (ev) => poser((ev.clientX - gauche) / n, false);
                const finir = () => {
                    window.removeEventListener('pointermove', bouger);
                    window.removeEventListener('pointerup', finir);
                    window.removeEventListener('pointercancel', finir);
                    p.classList.remove('tire');
                    document.body.classList.remove('sq-etire-largeur');
                    ecrireLocal(CLE_CROCHE, String(this.croche));
                };
                window.addEventListener('pointermove', bouger);
                window.addEventListener('pointerup', finir);
                window.addEventListener('pointercancel', finir);
            });
            g.addEventListener('dblclick', (e) => {
                if (e.target.closest && e.target.closest('.sq-poignee-largeur')) poser(CROCHE_DEFAUT, true);
            });
        }

        // « Auto » (roue des réglages) : la zone des notes vaut environ 32 % de la hauteur de la fenêtre (moins 60 px) répartie sur les lignes, de LIGNE_MIN à LIGNE_MAX :
        // quatre lignes en vue Accord = barres hautes, douze en vue Piano = barres basses.
        hauteurAuto() { const nb = Math.max(1, Math.min((this._lignes || []).length || 4, this.pianoLarge() ? VISIBLES_PIANO : 1e9)); return borner(Math.round((window.innerHeight * 0.32 - 60) / nb), LIGNE_MIN, LIGNE_MAX); }
        // Au téléphone, des lignes de 44 px, la jauge du doigt (maquette `Telephone.dc.html`) : pas de poignée.
        poserLigne() {
            const h = this.hauteurLigne();
            this.racine.style.setProperty('--sq-ligne', h + 'px');
            // Les noms de notes rapetissent sous 24 px, et encore sous 18 px (27/12 : ils y disparaissaient ; la vue Piano descend maintenant à 14 px et on doit toujours les lire).
            this.racine.classList.toggle('lignes-basses', h < 18);
            this.racine.classList.toggle('lignes-moyennes', h >= 18 && h < 24);
        }

        // Amène un accord dans la vue quand la partie entière dépasse de côté : il se pose à gauche, juste après les noms de notes (la suite est à droite, comme on tourne une page).
        // En vue Piano c'est la grille qui défile (elle a son propre défilement vertical), sinon le séquenceur entier.
        montrerAccord(i) {
            const el = this.grille.querySelector(`.sq-nom[data-c="${i}"]`), etiq = this.grille.querySelector('.sq-etiq');
            const d = this.grille.style.overflowY === 'auto' ? this.grille : this.racine;
            if (!el || !etiq || d.scrollWidth <= d.clientWidth + 1) return;
            const b = el.getBoundingClientRect(), gauche = etiq.getBoundingClientRect().right + 10;
            if (b.left >= gauche - 2 && b.right <= d.getBoundingClientRect().left + d.clientWidth + 1) return;
            d.scrollLeft += b.left - gauche;
        }
        // La main est-elle sur les notes ? Alors rien ne bouge sous elle, même si la lecture est ailleurs.
        mainOccupee() { return !!this._geste || !!this._survol || performance.now() - (this._dernierAppui || 0) <= 4000; }

        // ---- Décompte (26/12) -----------------------------------------------------------------------------------------------------
        // Les chiffres 1 2 3 4 de la règle s'allument l'un après l'autre, sur la mesure de l'accord d'où la lecture va partir. `n` nul : tout s'éteint.
        decompte(n, section, index) {
            this.grille.querySelectorAll('.sq-temps.decompte').forEach(el => el.classList.remove('decompte'));
            if (n == null || !this.estOuvert()) return;
            this.suivre(section, index);
            const premier = section === this._s ? this.grille.querySelector(`.sq-temps[data-c="${index}"][data-temps]`) : null;
            if (!premier) return;
            const bpb = this.app.beatsPerBar(loadProgressionSections()[section]), debut = Math.floor(+premier.dataset.temps / bpb) * bpb;   // l'accord peut commencer au milieu de sa mesure
            const el = this.grille.querySelector(`.sq-temps[data-temps="${debut + n - 1}"]`);
            if (el) el.classList.add('decompte');
        }

        // ---- Tête de lecture ----------------------------------------------------------------------------------------------------
        suivre(section, index) {
            // Pendant la lecture, sans accord choisi, le séquenceur SUIT la ligne qui sonne (L1c) ; avec un accord choisi il reste sur le sien, pour ne pas faire sauter la
            // grille sous les doigts pendant qu'on la modifie.
            // L9b (15/11, « pendant que la lecture est en cours, je n'arrive pas à créer des barres ») : il ne la suit pas non plus tant que la SOURIS est au-dessus de ses cases — sinon la ligne
            // saute sous la main qui vise (mesuré : un glissé de trois secondes dessinait la barre, puis la vue passait à la ligne suivante : la barre « disparaissait »).
            if (!this.modeTel() && !this.mainOccupee() && this.app.selectedIndex == null && this.app.editingIndex == null && (section !== this._s || !this._montres.includes(index))) {
                this._vise = { s: section, i: index };
                this._viseActive = this.app.activeSection || 0;
                this.rafraichir();
            }
        }
        // Appelée à chaque case de double-croche par la lecture (schedulePlayback) : la colonne de la croche qui sonne reçoit la classe `tete`.
        // À l'ORDINATEUR (14/11, « plus de contour vert qui saute de croche en croche ») la classe n'a plus d'aspect : une fine barre verticale verte (#sq-tete) glisse en
        // continu, de la gauche à la droite de la croche pendant sa durée. Cette durée est MESURÉE (le temps écoulé entre deux changements de croche) : elle suit le tempo, la
        // vitesse et un changement de tempo en cours de route, sans rien lire de plus. Au téléphone rien ne change : la case reste entourée.
        tete(section, index, step) {
            if (!this.estOuvert()) return;
            this.suivre(section, index);
            if (section !== this._s) return;
            const k = Math.floor(step / 2);
            const id = index + '/' + k;
            if (this._tete === id) return;
            const maintenant = performance.now();
            const avant = this._teteT0;
            this._tete = id;
            if (this.toutePartie() && !this.mainOccupee()) this.montrerAccord(index);
            this.grille.querySelectorAll('.tete').forEach(el => el.classList.remove('tete'));
            this.grille.querySelectorAll(`[data-c="${index}"][data-k="${k}"]`).forEach(el => el.classList.add('tete'));
            if (this.modeTel() || !this.repere) return;
            // La durée d'une croche : celle qu'on vient de mesurer si elle est plausible (60 ms à 2 s), sinon un quart de seconde (120 BPM).
            const mesure = avant != null ? maintenant - avant : 0;
            this._teteDuree = mesure >= 60 && mesure <= 2000 ? mesure : (this._teteDuree || 250);
            this._teteT0 = maintenant;
            this._teteCase = { c: index, k };
            if (!this._teteImage) this._teteImage = requestAnimationFrame(() => this.animerTete());
        }
        animerTete() {
            this._teteImage = 0;
            const r = this.repere, cible = this._teteCase;
            if (!r || !cible || !this.estOuvert()) { if (r) r.hidden = true; return; }
            const cellule = this.grille.querySelector(`.sq-temps[data-c="${cible.c}"][data-k="${cible.k}"]`);
            if (!cellule) { r.hidden = true; }
            else {
                const f = Math.min(1, (performance.now() - this._teteT0) / (this._teteDuree || 250));
                const rr = this.racine.getBoundingClientRect(), b = cellule.getBoundingClientRect(), gb = this.grille.getBoundingClientRect();
                r.hidden = false;
                // Les coordonnées de la racine (elle défile en interne : la barre défile avec elle) ; de la règle au bas des lignes montrées.
                r.style.left = Math.round((b.left - rr.left + this.racine.scrollLeft + f * b.width) * 10) / 10 + 'px';
                r.style.top = Math.round(gb.top - rr.top + this.racine.scrollTop) + 'px';
                r.style.height = Math.round(gb.height) + 'px';
            }
            this._teteImage = requestAnimationFrame(() => this.animerTete());
        }
        effacerTete() {
            if (this._teteImage) { cancelAnimationFrame(this._teteImage); this._teteImage = 0; }
            this._teteT0 = null; this._teteCase = null;
            if (this.repere) this.repere.hidden = true;
            if (this._tete == null) return;
            this._tete = null;
            this.grille.querySelectorAll('.tete').forEach(el => el.classList.remove('tete'));
        }
    }

    window.SequenceurHarmo = { Sequenceur, MOTIFS, lireAccord, ecrireAccord, resynchroniser, motifSurVoix, etatAvecMotif, voixDe, motifParId, motifActuel, formeDepuisEtat, LIGNE_MIN, LIGNE_MAX, LIGNE_DEFAUT, CROCHE_MIN, CROCHE_MAX, CROCHE_DEFAUT };
})();
