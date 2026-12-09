# HarmoHub — mémoire de reprise (CLAUDE-HARMOHUB.md)

Mis à jour le 09/12/2026 (lot du jour : PDF largeur / diagrammes / une page par partie / paroles, MIDI en huitièmes, tri par tempo retiré ; avant, le 03/12 : plage orange, PDF jeu en groupe, sous-dossiers, exports ; avant, le 02/12 : Mes morceaux, lecture, MIDI partiel, PDF ; avant : tests e2e : ~1 900 tests ; série « structure » terminée : annulation, glisser-déposer, liaison grille, synchro cloud ; plus aucun bug ouvert ; plage à boucler tracée en direct ; fichiers partagés `compte-cloud.js` v2 et `synchro-cloud.js` v3, à recopier dans TabHub et TrainHub). **Seul fichier où s'écrit l'état du chantier.** Volontairement COURT (chargé à chaque session) : le détail va dans `docs/dette-tests.md`, jamais ici. À lire avec `CLAUDE.md`.

| Besoin | Fichier (ne jamais lire en entier : `grep -n` puis `sed -n`) |
|---|---|
| Journal de chaque lot (mesures, sabotages, bancs réécrits) | `docs/dette-tests.md` |
| Décisions détaillées, lettres A à T (`grep -n "^\*\*[A-T]\. "`) | `docs/decisions-13-14-11.md` |
| Phrases exactes de l'utilisateur du 14/11 | `docs/commentaires-14-11.md` |
| Règles de la refonte, ancienne feuille de route | `docs/refonte.md`, `docs/refonte-sequenceur.md` |
| Fichiers partagés avec TabHub / TrainHub | `docs/fichiers-partages.md` |

## Suite à faire (lue par `/reprise` — à réécrire à la fin de CHAQUE lot)

**FAIT DU 23 AU 25/11** (détail : `docs/dette-tests.md` « Session du 23/11 », « 24/11 », « 25/11 » ; `tests/reports/bugs.md`) :
- **Plage à boucler (bande orange) tracée EN DIRECT**, grille et séquenceur (`tests/e2e/lecture/plage-en-direct.spec.ts`). **À lui faire valider** : zone de règle sur toute la largeur de l'accord, défilement automatique en bordure, poignées visibles aux bouts de la bande du séquenceur, bande plus lisible pendant le tracé.
- **Plus aucun bug ouvert.** Corrigés : G-01, L-04, L-05 / L-06, ES-18, ES-20, P-08, D-04 (24/11) ; Z-07, ES-17, Y-01, Y-03 (25/11). Décidés sans changement : Y-02, T-05, D-03.
- **À lui faire valider (25/11)** : Z-07 — l'onglet qui montre un ancien morceau SUIT l'autre et le dit ; un second onglet ouvert PRÉVIENT les deux (« Ce morceau est aussi ouvert dans un autre onglet… », puis à la première modification), rien n'est bloqué. ES-17 — la fenêtre de connexion ne revient pas avant sept jours après un refus, et le dit.
- **TabHub et TrainHub rattachés** (clones `/home/user/tabhub`, `/home/user/trainhub`). `compte-cloud.js` v2 (+ `synchro-cloud.js` v3 pour TabHub) copiés, tests verts (TabHub : `compte_cloud` 51, `synchro_cloud` 110, `verre` 54 ; TrainHub : `demarrage` 59 verts, `avant-envoi` 81 verts, v284). **PUBLIÉS SUR `main` le 26/11 avec l'accord de l'utilisateur** (TabHub : `main` = `0c65b62`, avance rapide ; TrainHub : `main` et `structure-dossiers` identiques = `7b1071b`, après fusion de `main` qui avait avancé — une autre session y pousse des tests e2e : toujours `git fetch` et fusionner avant de pousser ; `avant-envoi` TrainHub vert, 155).
**FAIT LE 25/11 (suite) — série de tests « structure »** (détail : `docs/dette-tests.md` « Session du 25/11 (suite) » ; rapport : `tests/reports/2026-11-25-essai-structure.md`, SN-01 à SN-17) : essai neutre fait ; annulation des gestes de structure (SN-01/02, la structure fait partie de l'instantané Ctrl+Z), vue Structure qui suit le morceau (SN-03), liaison grille (SN-08 : partie supprimée = lignes nommées + confirmation ; SN-06 : mesures à virgule et positions entières ; SN-07 : ×N de Paroles grisé quand une structure est arrangée), clavier (SN-04 : focus, Espace, Maj+F10), petits défauts SN-05/09/10/11/14/15/16. **Décision de l'utilisateur : la lecture ne suit PAS la structure** (banc `structure/lecture.spec.ts` le fige). Module `structure` : 122 tests.
**À lui faire valider** : annuler / rétablir sur la structure (Ctrl+Z défait un geste à la fois, y compris après un geste de grille) ; ×N grisé dans Paroles quand la structure est arrangée ; menu de ligne au clavier (Maj+F10).
**FAIT LE 26/11** (l'utilisateur a laissé le choix : « fais au plus logique » ; détail : `docs/dette-tests.md` « Suite du 26/11 ») : **SN-14 glisser-déposer** d'une ligne par sa poignée « ⋮⋮ » (annulable, Échap annule) ; **SN-13** ligne « Pas dans la structure : … » + bouton « Ajouter » ; **SN-12** « passage(s) » au lieu de « partie(s) », feuille « Nouveau morceau », « mes. 13 » ; **SN-11** boutons de ligne de 44 px au téléphone (sur leur rangée) ; **SN-17** PDF trop long : coupé en pages à la taille choisie au lieu d'être réduit à 60 %. **Synchro cloud de la structure** (« très importante ») : `synchro/structure.spec.ts`, 9 tests sur deux appareils, **aucun défaut trouvé** (envoi sans Enregistrer, appareil neuf, direct, annuler, glissé, hors ligne, conflit + Archives). Plan « structure » terminé (G fait ; L sans objet : le PDF est une image). Module `structure` : 140 tests (+ 9 dans `synchro/structure.spec.ts`).
**À lui faire valider (26/11)** : le glisser-déposer des lignes (souris et doigt) ; la ligne « Pas dans la structure » ; « passage(s) » ; les boutons de 44 px au téléphone ; le PDF coupé à 100 %.
**Constat non corrigé** : modifier un morceau dans la 1re seconde après la connexion peut ranger une copie `arch_…` du même appareil dans « Archives » (fusion générique, `base` absent) ; inoffensif, vu 1 fois sur 10 sous charge.
**FAIT LE 27/11** (détail : `docs/dette-tests.md` « Session du 27/11 ») : **bouton Enregistrer** (le titre du morceau passait sous lui après l'enregistrement : `.tb-morceau { min-width: 128px }`) ; **tri de « Mes morceaux »** (Nom / Modifié + sens, dossiers et morceaux, retenu et synchronisé) ; **Paramètres par onglets** (Son, Affichage avec l'Apparence, Historique, À propos ; colonne à gauche, rangée au téléphone ; dernier onglet retenu). Bancs : `fichiers/bouton-enregistrer`, `fichiers/tri`, `parametres/onglets`, et tout le module `parametres` réécrit avec `allerA` / `ouvrirSur`.
**À lui faire valider (27/11)** : le bouton Enregistrer (plus aucun chevauchement) ; le tri (par défaut : récents d'abord, dossiers compris — avant les dossiers étaient en A → Z) ; les onglets des Paramètres (au téléphone les icônes sont cachées sous 430 px).
**FAIT LE 02/12** (détail : `docs/dette-tests.md` « Session du 02/12 » ; rapports `tests/reports/2026-12-02-essai-fichiers.md`, `-lecture.md`, `-extractions.md`) : **Mes morceaux** (recherche, en-têtes collants, dossiers repliés retenus, sélection multiple, glisser-déposer, déplacement groupé annulable en un geste) ; **lecture d'où l'on veut** (le départ ne dépend plus de la boucle ; Espace juste après un clic ; « Lire d'ici » ; Échap efface la plage) ; **export MIDI partiel** (tout / plage orange / sélection / parties cochées ; « Exporter en MIDI… » au clic droit) ; **PDF de la grille** (hauteur des cases, morceau long coupé en pages). Bancs : `fichiers/recherche-fenetre`, `selection-glisser`, `midi-partiel`, `pdf-taille`, `lecture/depart`.
**À lui faire valider (02/12)** : lancer la lecture d'une case boucle allumée (première passe d'ici, puis la boucle repart du début) ; « Lire d'ici » ; Échap sur la plage orange ; la boîte MIDI et ses étendues ; les hauteurs de cases du PDF et le découpage en pages ; la sélection / le glisser des morceaux (souris, doigt = cases + « Déplacer vers… »).
**FAIT LE 03/12** (détail : `docs/dette-tests.md` « Session du 03/12 ») : **plage orange** (un clic sur la bande OU sur une poignée la retire, même d'un accord d'un temps ; une seule opacité, plus de « orange plus vif » pendant le tracé ; elle ne se déplace PAS, décision de l'utilisateur) ; **PDF de la grille pour le jeu en groupe** (page Portrait / Paysage, taille des accords, 1 à 16 mesures par ligne, « 2 / 3 » en pied de page) ; **Mes morceaux** (sous-dossiers par chemin « A/B » en arbre, renommer = modifier le chemin = déplacer, ligne « tonalité · BPM · accords · date », tri par Tonalité et Tempo) ; **exports** (un export d'un morceau sans nom reprend tout seul après le nom ; grille vide refusée ; « · ×2 » dans le PDF ; accords au-dessus des mots dans le .txt et la copie des Paroles). Bancs : `lecture/plage-supprimer`, `fichiers/pdf-groupe`, `fichiers/sous-dossiers`, `fichiers/exports-divers`, `synchro/sous-dossiers`, `paroles/export`.
**À lui faire valider (03/12)** : cliquer sur la plage orange (et sur ses bouts) la supprime ; la boîte d'export PDF (Page, Taille des accords, Mesures par ligne) et le rendu en paysage ; l'arbre de dossiers (créer un sous-dossier au survol d'un dossier, renommer avec un chemin pour déplacer, supprimer un parent) ; les lignes « C majeur · 96 BPM » ; le tri Tonalité / Tempo ; l'export sans nom ; le texte des Paroles avec accords.
**FAIT LE 09/12** (détail : `docs/dette-tests.md` « Session du 09/12 ») : **tri par tempo retiré** (Nom / Modifié / Tonalité ; un tempo retenu retombe sur Modifié) ; **PDF** : largeur des cases en mm par mesure (le nombre de mesures par ligne en découle, « Mesures par ligne » se grise), taille et nombre de diagrammes par ligne (grisés sans diagrammes), **une page par partie**, **paroles sur des pages à part avec les accords au-dessus** (nouveau fichier partagé `paroles-texte.js`, aussi utilisé par le .txt de la page Paroles) ; **MIDI en huitièmes** (6/8, 7/8, 9/8, 12/8 : un temps = une croche, mesure et tempo de la noire écrits vrai, aller-retour exact ; avant, un 6/8 exporté se relisait en 3/4) ; **PDF et zoom de l'écran : décidé, il ne le suit pas** (les options règlent la feuille). Bancs : `fichiers/pdf-options`, `fichiers/midi-huitiemes`, `fichiers/sous-dossiers` (tri), `midi_segment_test` réécrit.
**À lui faire valider (09/12)** : la boîte d'export PDF (Largeur des cases, Taille et nombre des diagrammes, Une page par partie, Paroles) et le rendu des paroles (police 15 px, lignes longues coupées entre deux mots) ; un 6/8 ou un 12/8 exporté en MIDI s'ouvre avec les bonnes mesures et le tempo de la noire (moitié du BPM de l'appli) dans son logiciel ; un MIDI 6/8 d'ailleurs s'importe en 6/8 (tempo ramené à 240 s'il dépasse) ; le tri de « Mes morceaux » sans « Tempo ».
**Décisions du 09/12** (l'utilisateur : « fais au plus logique ») : MIDI x/8 = croche par temps ; ×N toujours ignoré dans le MIDI (25/11) ; PDF indépendant du zoom écran ; pas de transposition du PDF (trop compliqué pour les accords de guitare) ; paroles en pages à part.
**Idées restantes pour la feuille de jeu en groupe (à lui proposer seulement s'il en reparle)** : mise en gras du premier temps, un décompte « 1 2 3 4 » en tête.
**PROCHAINE ÉTAPE (à lui proposer, dans cet ordre)** : (1) plage orange : zones de saisie 28 / 44 px (LE-08), clic sur un numéro de mesure = départ (LE-04), frise cliquable (LE-09), pause (LE-10) ; (2) lignes de « Mes morceaux » : glisser un dossier dans un autre, déplacer plusieurs dossiers, vue en colonnes triables. Piège : après un `pkill` d'un passage `emulators:exec`, vérifier `pgrep -af "playwright|emulators|java"` et tuer aussi `serveur-test` (port 8936) avant d'en relancer un (ports 8080 / 9099 / 8936).
- **Balayage COMPLET du 26/11** (`run_all_fast.sh`, 19 min 53 s, après le lot structure) : 266 verts, 18 rouges, 4 sans verdict (288 suites). Aucune régression : les 18 rouges = ligne de base de ce conteneur (14) + `bulle_accord` (« 12/23/13 »), `noms_notes_manche` (F# / G♭), `paroles` (accord armé, bouton « Arrêter »), `probe_touches_piano` (D♭4, B♭3…), **rouges identiques sur `9a976b9`, avant le lot** (vérifié en rejouant les quatre avec les anciens fichiers servis). À corriger un jour : notation dièses / bémols du manche et des lignes de piano au téléphone, Paroles au doigt.
- Le banc historique `historique_versions` (« le morceau supprimé reste dans l'historique, marqué ») est INTERMITTENT, aussi sur `HEAD` (2 essais sur 4) : à ne pas confondre avec une régression.
- Bancs historiques `ajout_clic` (fondamentale en 12 notes / 23 boutons), `sequenceur` (« trois sons ») et `barre_haut` (« choisir un autre morceau l'ouvre », vérifié sur `6f04b19`) rouges aussi sans ces changements, en plus de la ligne de base de ce conteneur. Intermittents vus : `paroles/parties-options` « taille du texte » (iPhone, sous charge).
État de départ : tout est poussé sur `claude/harmohub-travail-Claude`, CI « Tests e2e » à chaque envoi.
- **Méthode d'un essai neutre** (a donné deux rapports de 19 constats chacun) : sous-agent généraliste à qui l'on INTERDIT de lire le code, les tests et les rapports ; il pilote Chromium par des scripts Playwright dans `/tmp`
  (vrais gestes : souris, clavier, toucher), consigne ce qui ne va pas ET ce qui pourrait s'améliorer, écrit un rapport dans `tests/reports/` avec captures dans un dossier voisin. Donner à l'agent les centres d'intérêt de l'utilisateur
  (le 20/11 : l'effet des notes ajoutées sur le nom de l'accord, déplacements / étirements / rythmes sans accrochage) et « pas besoin de son ». Ensuite : l'utilisateur tranche, on corrige, on teste, on pousse.
- **Cycle d'une correction** : corriger, **retirer le `test.fail`** du test qui l'attendait, incrémenter `?v=` dans `index.html` (toutes les occurrences), écrire le test (vrais gestes) et un **sabotage** qui le fait rougir (puis restaurer),
  lancer les modules touchés (7 projets si le code est partagé), `CI=1 npm run test:e2e:avant-envoi`, commit en français avec les lignes d'attribution, `git push origin HEAD:claude/harmohub-travail-Claude`, puis `tests/reports/bugs.md` (tableau « Bugs corrigés ») et cette section.
  Lancer les gros passages en tâche de fond (`run_in_background`), les guetter avec un Monitor, **ne jamais modifier un fichier servi pendant qu'ils tournent**. Un seul `emulators:exec` à la fois (ports 8080 / 9099).
- **Pièges de test appris** : `toContainText` lit aussi le texte CACHÉ (`display: none`) : pour « le nom est visible », cibler le `span` et `toBeVisible()` ; le son factice (Firefox) revient avec `bash scripts/setup-tests.sh` (le hook de reprise peut dire « pas de sortie audio » : le relancer) ;
  une barre qui déborde n'a pas le même seuil sur tablette (pointeur tactile) ; un test de géométrie se vérifie par sabotage sur au moins deux moteurs. Intermittents connus (verts seuls, à ne pas confondre avec une régression) : `robustesse/deux-onglets` (Z-07, rouge aussi sans changement),
  `lecture/boucle` « tout le morceau » (WebKit), `lecture-stop` « Compteur de mesure après Stop » (Chromium), `vitesse-metronome` (iPhone, sous charge).
- **Fait du 19 au 22/11** (détail : `tests/reports/bugs.md`, journal : `docs/dette-tests.md` « Session du 19 au 22/11 ») : 61 bugs de la phase 5 presque tous corrigés ou décidés ; essai neutre n° 1 (`tests/reports/2026-11-20-essai-sequenceur.md`, ES-01 à ES-20) puis n° 2 (`…-2.md`, EB-01 à EB-19) ;
  le séquenceur reconnaît l'accord d'après toutes les notes (renversements compris), propose / n'impose jamais, lasso, flèches, Alt + glisser, Ctrl+C / V de notes, menu d'une note (Copier, Dupliquer, double-clic), rythmes sur les accords sélectionnés, refus de dépôt montrés en rouge,
  arpèges et Ballade adaptés aux triades, rang des voix, graphies Am(add9) / Am(maj7).
- **Plus aucun bug ouvert** (25/11) : voir `bugs.md`, tableau « Bugs corrigés » (les lignes « décidé » disent pourquoi rien n'a changé).
- **Améliorations du 2e essai** : toutes faites sauf deux, **à lui proposer** : « toute la partie » sur ordinateur (un bouton de plus dans une barre déjà serrée) et un décompte visible sur le séquenceur. Le curseur « main » sur une note est **refusé** (15/11). **Doubles croches et triolets : écartés** (20/11).
  Restent aussi des idées du 1er essai : vignette d'après la forme perso, indication « note de passage ». Décisions « sans changement » du 21/11 : EB-15 (grille rognée par « Ajouter section » : conforme à la décision du 15/11), EB-18 (curseur : flèche).
- **L'utilisateur a délégué les arbitrages** (20/11 : « je te laisse prendre les meilleures décisions ») : chaque décision est notée « (décidé) » dans `bugs.md`. Il a demandé de ne lancer le balayage complet des bancs historiques que si nécessaire.
- **Piège** : ne pas remplacer `window.localStorage` (`synchro-harmohub.js` compare `this === window.localStorage`) : patcher `Storage.prototype`, comme lui. `main` (version de secours) n'est touchée que sur accord explicite.

**À lui faire valider** (détail : `docs/dette-tests.md`, « Session du 15/11 (suite 9) » et « Session du 16/11 ») :
1. **Plein écran du séquenceur** : il ne vient que de la poignée du haut (jamais des douze lignes de départ). La vue Voix ne masque jamais la grille. La bulle d'accord se referme à l'entrée. Le plein écran n'est pas retenu d'une session à l'autre.
2. **Barres pendant la lecture** : le glissé choisit l'accord, et la vue ne change pas de ligne tant que la souris est sur les cases. S'il voit encore un défaut, lui demander son appareil (souris, pavé tactile, écran tactile) et ce qu'il voit.
3. **Téléphone** : proposition de renommer (quatre croches sur huit = note tenue), cycle d'intensité bouclé, règle et noms d'accords collés en haut quand les lignes défilent.
4. **Notes ajoutées** : même touche que les voix plus une croix, place à leur hauteur, renommage au clic (ordinateur seulement) et par le champ de la bande « Note libre ». Les dièses et bémols suivent la tonalité (`Eb` tapé s'affiche `D#` en do).
5. **Réglages anciens** : douze lignes visibles au départ en vue Piano, fenêtre de 5 demi-tons dessous / 1 octave dessus, en-tête de partie à gauche dès 1500 px avec 200 px de marge.

**Questions restées ouvertes** (à poser au bon moment) :
- variante « sans sélection, séquenceur vide » ;
- flèches ↑ ↓ à tige plutôt que chevrons ;
- limite à 3 lignes pour les rythmes ;
- mention drop / renversement dans les cases ;
- petit « + » bleu `.cell-ins` ;
- harmoniser l'anneau de lecture en boucle ;
- clavier de piano qu'on joue en glissant (non fait).

**Hors dépôt** : les toasts de TrainHub et TabHub ont le défaut de pilule à 999 px corrigé ici. C'est à corriger dans leurs dépôts (`list_repos` puis `add_repo`).

## Règles de travail en vigueur

- **Balayages (décision de l'utilisateur du 15/11, prime sur `CLAUDE.md`)** : « en moins de 40 minutes ». Avant un push, `bash tests/run_cible.sh` suffit (mots en argument pour élargir, `MAX_BANCS=` pour resserrer). Le balayage COMPLET (`run_all_fast.sh`, ~19 min, seul) ne se lance que sur demande.
- **Ligne de base de CE conteneur** (complet du 16/11, toutes identiques sur `20769d8`, avant L9) :
  - rouges : `probe_regle_voisins`, `editeur_notes_outils`, `seq_tiroir_barre_outils`, `seq_tiroir_flottant`, `sequenceur_toucher`, `mobile_scroll` ;
  - cinq plantages « Target page … has been closed » au choix d'un dossier : `export_integral`, `garde_fous_ecrasement`, `mode_simple`, `rangement_fichiers`, `suppression_disque` ;
  - sans verdict : `detune`, `instrument_stress`, `probe_cache_perime`, `smoke`.

  Les quatre autres rouges de la liste de `CLAUDE.md` sont verts ici. Tout autre rouge est une régression.
- **Sabotages** : sur une copie du site servie sur le port 8935 (jamais les fichiers du dépôt pendant qu'un balayage tourne). Un banc qui ne voit pas un sabotage est durci, pas le sabotage affaibli.
- **Avant tout envoi qui modifie l'appli** : `npm run test:e2e:avant-envoi` (`@smoke` et `@critique` sur Chromium) ; s'ils échouent, on ne pousse pas (en plus du balayage ciblé des bancs).
- **Branche** : travailler sur la branche locale `claude/harmohub-travail-Claude`, alignée sur `origin` (remise d'aplomb le 16/11), et pousser `git push origin HEAD:claude/harmohub-travail-Claude`. L'environnement cloud peut créer au démarrage une branche locale `claude/harmohub-local-conversation-…` (consigne de session) : sans utilité, on bascule sur `claude/harmohub-travail-Claude` (`git checkout -B claude/harmohub-travail-Claude origin/claude/harmohub-travail-Claude`) et le hook qui réclame de la pousser est à ignorer ; elle n'existe pas sur GitHub.
- **Ordinateur d'abord** : tout code ordinateur est gardé (`bulleDisponible()`, `modeTel()`, `min-width: 900px`). Au téléphone, seulement ce que l'utilisateur demande ou confie (« carte blanche »).
- **Libellés courts** (phrase complète en `title`), aucune phrase d'aide sous une fenêtre, notation internationale (Dm7, Cmaj7, C, Am, D dor).
- **Pièges** :
  - `min-width: 120px` hérité par les boutons des en-têtes de partie (surcharger) ;
  - après un redessin, `e.target.closest()` échoue (`e.composedPath()`) ;
  - toute popover se déclare dans `this._popups` ;
  - tout nouveau bloc CSS va en FIN de `style.css`.

## Commandes et méthode

- **Commandes** (`.claude/commands/`) :
  - `/reprise` : relit cet état et continue ;
  - `/silencieux` : aucun message entre les étapes, une réponse de cinq phrases à la fin ;
  - `/commentaires` : traite tous les commentaires de l'artefact d'un coup.
- **Artefact commentable** « HarmoHub essai Piano » : https://claude.ai/artifact/NZUhWsrVg4vL4oAAMeouEu (`ArtifactComments` sur `https://claude.ai/code/artifact/ae98c846-bd1d-426f-b2d8-22add8e70c36`).
  - Version 5 = avant L7 et L9. **Ne le republier qu'à la demande.**
  - La page = `index.html` sans enveloppe, `<title>HarmoHub essai Piano</title>`, script « Jeu de départ » inséré avant `<!-- BARRE DU HAUT`, `files` = fichiers qui ont changé.
  - Réponses signées « Claude · via l'utilisateur ». Ne jamais résoudre un fil soi-même.
  - Aucun commentaire en attente.

## Où on en est

- **Livrés** : la refonte complète (lots 1 à 10, ordinateur et téléphone), puis les retours de l'utilisateur des 14, 15 et 16/11 :
  - L8 : diagrammes guitare et piano, moteur des doigtés, « Mes doigtés » ;
  - L1 à L3 : séquenceur (tailles, notes, barre d'outils) ;
  - L4 : conduite des voix « Voicing » ;
  - L5 : barre du haut, grille, barre de lecture ;
  - L6 : fenêtre d'accord à trois onglets ;
  - L6bis : vue Piano ;
  - L7 : téléphone ;
  - L9 : plein écran, lecture, adaptation téléphone ;
  - L9d : notes ajoutées.
- **Derniers bancs ajoutés** : `sequenceur_plein` (51), `sequenceur_pendant_lecture` (34), `telephone_adaptations` (26), `telephone_regle_collee` (14), `sequenceur_notes_ajoutees` (31).
- **Dernier balayage complet** (09/12, fin du lot PDF / MIDI en huitièmes / tri) : 259 verts, 25 rouges, 4 sans verdict en 19 min 55 s. Aucune régression : le rouge en plus du 03/12, `sequenceur_pendant_lecture`, est intermittent (34/34 seul). E2E : fichiers, paroles, synchro, paramètres sur 7 projets, 2426 verts, 0 échec ; `avant-envoi` 410 verts.
- **Dernier balayage complet** (03/12, fin du lot plage orange / PDF jeu en groupe / sous-dossiers / exports) : 260 verts, 24 rouges, 4 sans verdict en 19 min 27 s. Aucune régression : les 24 rouges sont ceux de la ligne de base (dont les six du 02/12 à réécrire pour les Paramètres par onglets) ; `filet_sequenceur_et_sortie` est redevenu vert. E2E : fichiers, lecture, paroles, robustesse, séquenceur, grille, synchro, paramètres, structure, mobile sur 7 projets verts (2 bancs réécrits : `fichiers/midi`, `robustesse/etats-vides`, un export d'une grille vide est refusé) ; `avant-envoi` 398 verts. Intermittents vus : `sequenceur/formes` « Enregistrer la forme… » (Android, aussi sur l'état d'avant), 41 bancs de lecture Firefox rouges quand la sortie audio factice tombe en cours de passage (verts seuls).
- **Dernier balayage complet** (02/12, fin du lot Mes morceaux / lecture / exports) : 259 verts, 25 rouges, 4 sans verdict en 18 min 12 s. Une seule régression (`filet_sequenceur_et_sortie`, Espace après un aperçu), banc réécrit. Rouges identiques avant le lot, à réécrire pour les Paramètres par onglets du 27/11 : `sequenceur_tailles`, `sequenceur_barre`, `synchro_reglages`, `vignettes_guitare`, `zoom`, `structure_feuille`.
- **Dernier balayage complet** (16/11, après L9d) : 271 verts, 13 rouges, 4 sans verdict sur 288 suites, en 18 min 47 s. Aucune régression : les 11 rouges restants sont ceux de la ligne de base de ce conteneur, et les 2 bancs que L9d faisait rougir ont été réécrits puis sont repassés verts.
- **Tests e2e (16/11)** : `@playwright/test` + émulateurs Firebase (`demo-harmohub`), 7 projets (Chromium, Firefox, WebKit, Edge, Android, iPhone, iPad) tous disponibles dans la VM, CI « Tests e2e » à chaque envoi (verte), bancs historiques chaque dimanche, sous-agent `testeur-e2e`. Module `demarrage` ☑ (4 tests). Vidéos du smoke : https://claude.ai/artifact/CK7d9FvPvuPuBD2TBV72xR.
- **Ménage du 16/11** : retirés le code d'essai de l'aperçu (`docs/apercu-14-11/`), l'essai écarté de L9a (`docs/l9a-essai-une-ligne/`) et les anciens scripts `tests/cibler.sh` et `tests/run_all.sh` (remplacés par `run_cible.sh` et `run_all_fast.sh`). Tout reste dans l'historique git. Les sorties de bancs ignorées ont été effacées.
- **Branches distantes anciennes** (`claude/festive-cray-0rlnbw`, `claude/tabhub-app-setup-0plidk`, `sauvegarde/sequenceur-avant-refonte-ux`) : à supprimer seulement sur demande.
