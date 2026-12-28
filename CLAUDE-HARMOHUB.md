# HarmoHub — mémoire de reprise (CLAUDE-HARMOHUB.md)

Mis à jour le 28/12/2026. **Seul fichier où s'écrit l'état du chantier.** Il est relu à chaque session : il reste COURT. En fin de lot, on REMPLACE, on n'empile pas ; le détail va dans `docs/dette-tests.md`. À lire avec `CLAUDE.md`.

| Besoin | Fichier (ne jamais lire en entier : `grep -n` puis `sed -n`) |
|---|---|
| Journal de chaque lot (mesures, sabotages, bancs réécrits) : `grep -n "^## Session"` | `docs/dette-tests.md` |
| Ancienne version complète de cette note (lots du 14/11 au 24/12, tous les balayages) | `docs/archive-reprise-2026-12-25.md` |
| Décisions détaillées, lettres A à T (`grep -n "^\*\*[A-T]\. "`) | `docs/decisions-13-14-11.md` |
| Phrases exactes de l'utilisateur du 14/11 | `docs/commentaires-14-11.md` |
| Règles de la refonte, ancienne feuille de route | `docs/refonte.md`, `docs/refonte-sequenceur.md` |
| Bugs et essais neutres | `tests/reports/bugs.md`, `tests/reports/` |
| Fichiers partagés avec TabHub / TrainHub | `docs/fichiers-partages.md` |

## Suite à faire (lue par `/reprise` — à réécrire à la fin de CHAQUE lot)

**Les lots de la revue « musicien professionnel » (27/12).** Il a retenu : accords manquants (livré), réception d'un fichier, mode répétition, tempo et mesure par partie, puis cinq améliorations. Un commit et un envoi par lot, dans cet ordre :
1. ~~Accords manquants et « N.C. »~~ : livré.
2. ~~Barres de mesure et raccourcir sans décaler~~ : livré.
3. ~~Réception d'un fichier~~ : livré.
4. ~~Degrés expliqués au survol, grille un peu plus large~~ : livré.
   - ~~Guitare (demande du 28/12) : diagrammes vérifiés, les plus logiques, en nombre suffisant~~ : livré.
5. ~~Enchaînement automatique~~ : livré.
6. ~~Tempo et mesure par partie~~, ~~capo~~ : livrés.
7. ~~Mode répétition~~ : livré.

**Rien de prévu** : la revue est entièrement livrée. Lui demander ce qui vient ensuite.

NON demandés : lecture ou MP3 « selon la structure », lien de partage, morceau commun.

**À lui faire valider** (rien de bloquant ; détail dans l'archive et le journal) :
- **Répétition, 28/12** : menu du morceau › « Répétition » ; lecture seule, ordre de la structure, A− A+, Accords ou Paroles, listes de concert synchronisées, pédale Bluetooth ; l'appli s'ouvre sans réseau après une première visite. À essayer
  sur SON iPhone : l'écran qui reste allumé, et l'ouverture en mode avion (installer l'appli sur l'écran d'accueil, sinon Safari peut effacer la copie après quelques jours).
- **Capo, 28/12** : puce « Capo » à côté de « Son », visible guitare affichée ou capo mis ; grille, piano et son restent en notes réelles, la guitare montre la forme à jouer et la grille écrit son nom ; les cases gardent leur vrai
  numéro ; un doigté fixé injouable derrière le capo attend et revient avec « Sans ».
- **Tempo et mesure par partie, 28/12** : dans le menu ⋯ de la partie ; « 3/4 · 90 BPM » ne s'écrit à côté du titre que si la partie s'écarte du morceau ; changer la mesure d'une partie faite de mesures entières garde son
  nombre de mesures ; 12/8 montre deux mesures par ligne ; un MIDI ajouté à un morceau commencé garde son tempo sur sa partie.
- **Enchaînement, 28/12** : « Rapprocher » dans la fenêtre Voicing (toute la partie, s'annule d'un coup) ; « Enchaînement automatique » dans Paramètres › Son, éteint au départ ; le premier accord ne bouge pas ; à la guitare, un accord
  rapproché garde sa forme ouverte.
- **Guitare, 28/12** : la forme de recueil d'abord (ouverte, puis barrés du bas vers le haut) ; 3 à 6 propositions (6 au plus au départ, 4 avant) ; réglé sur 8, l'appli montre aussi ce qui se joue moins bien ; tous les
  doigts à plat sont dessinés ; C/E, D/F#, G/B ouvrent sur la forme connue ; en do majeur la grille écrit D/F#, A/C#, E/G# (elle disait D/G♭, A/D♭, E/A♭).
- **Degrés et grille, 28/12** : une bulle explique le chiffre romain au survol (Paramètres › Affichage pour l'éteindre) ; quatre mesures font 600 px au lieu de 480 dès 1440 px de large, un peu moins à 1366, rien ne change à 1280.
- **Recevoir un fichier, 27/12** : un morceau seul s'ouvre dès l'import ; versions identiques, aucune question ; sinon les accords qui diffèrent sont surlignés partie par partie (fichier importé, disque, première connexion) ;
  plusieurs morceaux d'un coup : message avec « Voir ».
- **Barres de mesure et place libre, 27/12** : « | Dm7 G7 | C | % | » partout où l'on tape des accords (« // » marche toujours) ; « C / G » avec des espaces = deux accords ; raccourcir laisse une case « + » muette à la place
  des temps rendus (la supprimer rapproche la suite), au téléphone aussi ; imprimée « N.C. ».
- **Accords, 27/12** : 30 types derrière « Plus… » (retenu sur l'appareil) ; « N.C. » ; « m7♭5 » avec un vrai ♭ ; C2, C4, Lam, Sol7 toujours refusés ; une mesure muette d'un MIDI importé devient « N.C. » ; do + sol tenus ensemble = C5.
- **Vue Piano, 27/12** : lignes de 14 à 20 px (18 à 26 avant), noms en 9 px dans les barres ; si 14 px gêne à la souris, remonter à 16 (`LIGNE_PIANO_MIN`).
- **Mes morceaux, 26/12** : colonnes Nom · Tonalité · Modifié à la place de « Trier » ; fenêtre un peu plus large (900 px) ; Ctrl+A ne prend que les morceaux ; un nom de dossier déjà pris refuse tout le déplacement ; « Supprimer » des dossiers cochés garde leurs morceaux.
- **Séquenceur, 26/12** : « Toute la partie » dans ses réglages (éteint au départ) ; nom de la partie au-dessus des notes à toutes les largeurs ; le décompte s'écrit en chiffres SUR le bouton de lecture et s'allume dans la règle.
- **Lecture, 26/12** : « Lecture » devient « Pause » (Espace aussi), Stop revient au départ ; reprise au début de l'accord ; un clic sur un numéro de mesure place le départ au lieu de tracer une plage (tirer la trace
  toujours) ; la frise du bas se clique et se glisse ; changer le tempo en jouant ne repart plus du début.
- **Lots C à H, 25/12** : menu du clic droit en quatre groupes ; import et export seulement dans « Fichiers » ; suppression d'une partie sans question, avec « Annuler » ; quatre suites proposées sur une grille vide ; octave écrite seulement
  si elle diffère ; fenêtre d'accord à droite de la grille ; au téléphone, piano fermé tant qu'on ne l'ouvre pas, et caché pendant qu'on règle un accord (pas sur tablette) ; Paroles : « Options » sans son mot au téléphone.
- **Lot B, 25/12** : le nouveau fond des notes du séquenceur (deux tons en vue Piano, un seul en vue Accord, lignes jointives) ; un seul vert « allumé » ; curseurs au lieu de la roue.
- **Lot A, 25/12** : Clavier, Guitare (et Séquenceur au téléphone) grisés dans Structure et Paroles, plutôt que d'ouvrir le panneau par-dessus.
- **Téléphone, 24/12.** Son retour sur le séquenceur : « Ça fonctionne mieux ». Restent : l'appui long qui ne surligne plus (à confirmer sur SON iPhone, Playwright ne reproduit pas ce surlignage) ; toucher = choisir au lieu d'effacer ; consigne toujours visible ; glisser le nom de l'accord pour changer d'accord.
- **Séquenceur à l'ordinateur, 23/12** : longueur retenue au clic (EF-07) ; p · mf · f sans mode (EF-08) ; vue Piano ouverte sur toutes les notes, grille plus courte au-dessus (EF-13) ; double-clic = effacer ; la note posée remplace celle du dessous ; Ctrl+V va dans l'accord suivant ; sensibilité verticale (environ 20 px).
- **Paroles, 23/12** : poignées de taille et d'interligne ; trois espacements entre les mots ; légendes retirées (d'autres à enlever ?).
- **PDF et MIDI, 02 au 22/12** : aperçu en direct, onglets par rubrique, Structure en tête, un rectangle par mesure, largeur des cases, paroles sur des pages à part ; MIDI partiel ; 6/8 et 12/8 dans son logiciel.
- **Mes morceaux, 27/11 au 03/12** : tri, sous-dossiers, sélection multiple, glisser ; Paramètres par onglets.
- **Lecture, 23/11 au 03/12** : plage orange tracée en direct, un clic la retire ; « Lire d'ici » ; départ boucle allumée.
- **Structure, 25 et 26/11** : annuler / rétablir, glisser les lignes, « Pas dans la structure », ×N grisé dans Paroles. Deux onglets ouverts : l'appli prévient (Z-07).
- **Plus ancien, 15 et 16/11** : plein écran du séquenceur, barres pendant la lecture, notes ajoutées.

**Questions ouvertes** (à poser au bon moment) : « sans sélection, séquenceur vide » ; flèches ↑ ↓ à tige plutôt que chevrons ; limite à 3 lignes pour les rythmes ; mention drop / renversement dans les cases ; petit « + » bleu `.cell-ins` ; anneau de lecture en boucle ; clavier de piano joué en glissant ; vignette d'après la forme perso ; indication « note de passage ».

## Ce que l'utilisateur veut (décisions qui tiennent toujours)

- **Critère** : « pratique à utiliser, sans que je m'en lasse ». L'usage répété compte, pas la ressemblance avec un logiciel ; ne pas empiler options ni boutons.
- **Arbitrages délégués** : « fais au plus logique », en s'inspirant des DAW les plus appréciés. On décide, on note « (décidé) », on ne pose que les vraies questions.
- **Séquenceur au doigt, UNE règle sans mode** : de haut en bas on défile, de côté on agit sur les notes ; toucher choisit ; « Effacer » ou deux touchers enlèvent.
- **Suivi au pixel** pendant un glissé, accrochage au relâché seulement.
- La plage orange ne se déplace pas ; la lecture ne suit PAS la structure ; ×N ignoré dans le MIDI ; MIDI x/8 = une croche par temps ; PDF indépendant du zoom, piano seul par défaut, sans transposition.
- **Refusés ou écartés** : curseur « main » sur une note ; doubles croches et triolets ; tri par tempo ; correction du limiteur de sortie (27/12, « Garder le son actuel » : il ne retient presque rien, sans effet audible mesuré).
- **Libellés courts** (phrase complète en `title`), aucune phrase d'aide sous une fenêtre (seule la consigne du séquenceur au téléphone fait exception), notation internationale (Dm7, Cmaj7, C, Am, D dor).
- **Ordinateur d'abord** : code gardé par `bulleDisponible()`, `modeTel()`, `min-width: 900px`. Au téléphone, seulement ce qu'il demande ou confie.

## Règles de travail en vigueur

- **Branche** : `claude/harmohub-travail-Claude`, `git push origin HEAD:claude/harmohub-travail-Claude`. Si l'environnement crée une branche `claude/harmohub-local-conversation-…`, l'ignorer et basculer : `git checkout -B claude/harmohub-travail-Claude origin/claude/harmohub-travail-Claude`. Aucune pull request ; `main` (version de secours) seulement sur accord explicite.
- **Avant un envoi qui modifie l'appli** : `CI=1 npm run test:e2e:avant-envoi` vert, plus `bash tests/run_cible.sh [mots]` sans régression (décision du 15/11, « en moins de 40 minutes », prime sur `CLAUDE.md`). Ajouter le mot `sentinelle` dès qu'une taille de bouton change. Balayage complet (`run_all_fast.sh`, environ 20 min) seulement sur demande.
- **Après un envoi, lire la CI** : `gh api repos/lucas-webapp/HarmoHub/commits/SHA/check-runs --jq '.check_runs[] | .name + " " + (.conclusion // "-")'`. `gh pr` et autres commandes `gh` classiques ne marchent pas ici, `gh api` oui.
- **Avant l'avant-envoi**, chercher les noms inconnus (dix secondes) : `node $(npm root -g)/typescript/bin/tsc --allowJs --checkJs --noEmit --target es2022 --lib es2022,dom --skipLibCheck script.js sequenceur.js | grep -E 'TS2304|TS2552'` ; un nom qui n'est défini dans aucun autre fichier du site est un bug.
- **Cycle d'une correction** : mesurer, corriger, incrémenter `?v=` dans `index.html` (les 9 occurrences de la valeur actuelle, `202612281700`), dans `paroles.html` ceux de `verre-surfaces.css` et de `historique.js` (même valeur), `paroles.css` (actuel 28) et `paroles.js` (actuel 40), écrire le test avec de vrais gestes, le saboter, jouer les modules touchés (7 projets si le code est partagé), journal, cette note, commit, push.
- **Sabotages** : sur une COPIE du site, jamais les fichiers du dépôt. Un test qui ne voit pas un sabotage est durci ; le 24/12, cela a révélé un vrai défaut.
- **Gros passages** en tâche de fond, un seul `emulators:exec` à la fois (ports 8080, 9099, 8936), aucun fichier servi modifié pendant ce temps. Après un passage interrompu, un `serveur-test` peut rester et servir la copie sabotée : `pgrep -af serveur-test`, lire `/proc/PID/cwd`, l'arrêter.
- **Tests de reprise de lecture** : à vitesse normale, jamais à 200 % (une page qui gèle n'allume pas les cases déjà passées). Un sabotage de code partagé se joue aussi sur `mobile-android`.
- **Un seul gros passage à la fois** : le 26/12, trois passages en même temps (charge 16 à 23 pour 4 cœurs) ont fait rougir une dizaine de tests de lecture pour rien. Pour coder pendant un passage : une copie figée du dépôt, `PORT_APPLI` à part.
- **Un rouge inattendu** se rejoue sur l'état d'avant (`git archive` dans un dossier temporaire) avant d'être dit « intermittent ».

**Bancs historiques** : AUCUN rouge connu depuis le 27/12 (`tests/rouges-connus.txt` est vide, 288 verts sur 288) ; tout rouge est donc une régression ou un banc à réécrire. `run_all_fast.sh` rejoue seul tout rouge hors liste, puis échoue s'il le reste ; la tâche CI « bancs » (dimanche, ou à la demande) suit ce verdict.
- les balayages coupent Internet aux navigateurs (`tests/_sans_internet.js`) ; un banc lancé seul par `node` ne l'est pas : sur une machine connectée, la fenêtre « Connecte-toi » peut couvrir la page ;
- le Chromium de la VM est retouché, celui de la CI non : un écart entre les deux se rejoue ici avec `CHROMIUM_HEADLESS_SHELL=playwright node tests/X_test.js` ;
- un banc qui choisit un dossier ouvre un profil normal (`launchPersistentContext('')`) ; en profil privé, Chromium meurt à la relecture ;
- après un tracé au séquenceur, un clic pose la même longueur : `R.poserCroche(p, c, n)`, `R.retourCroche` pour revenir à la croche ;
- un banc qui touche aux Paramètres passe par `tests/_reglages.js` (`ouvrirReglages(p, 'affichage')`), jamais par `#open-settings` seul.

**Tests e2e intermittents** : `robustesse/deux-onglets`, `lecture/boucle` « tout le morceau » (WebKit), `lecture-stop` « Compteur de mesure » (Chromium), `vitesse-metronome` « à 200 % » et `paroles/parties-options` (iPhone, sous charge), `mobile/gestes` « d'un coup d'épaule » (Android). Lecture Firefox toute rouge = son factice tombé : `bash scripts/setup-tests.sh`.

**Pièges** :
- téléphone : ce qui se pose en bas de l'écran compte `--haut-barre-lecture` ET `--haut-bande` (mesurées) ; `.viz-card` et `.chord-header-row` vivent dans `#viz-bande-corps` sous 900 px ;
- séquenceur : une CASE mesure 3 px de plus que la ligne (lignes jointives depuis le 25/12) ; hauteur de ligne = case − 3 ; un clic sur un nom d'accord le joue, donc `.tete` passe sur les cases ;
- un test e2e marqué `@ordinateur @mobile` ne tourne nulle part (chaque projet exclut l'étiquette de l'autre) : pour tous les appareils, aucune étiquette ;
- `min-width: 120px` hérité par les boutons des en-têtes de partie ; tout nouveau CSS en FIN de `style.css` ; toute popover se déclare dans `this._popups` ;
- après un redessin, `e.target.closest()` échoue : `e.composedPath()` ;
- au doigt, Chrome « aimante » le toucher vers l'élément voisin : relire `document.elementFromPoint` ;
- Safari ne remplit que `webkitUserSelect` ; `user-select: none` sur un parent bloque la saisie dans un champ non excepté ;
- un clic sur un `.context-menu` doit avoir commencé sur ce menu (`garderMenusAppuiLong`) ;
- `paroles.js` : préfixer les `const` par `PAROLES_` ; ne jamais remplacer `window.localStorage`, patcher `Storage.prototype` ;
- `toContainText` lit aussi le texte caché ; attendre `toBeFocused()` avant `fill()` dans une fenêtre de saisie ;
- tout affichage calé sur une note passe par `dessinerA(t, afficher, valable)`, jamais par `Tone.Draw.schedule` seul (il perdait ce qui arrivait en retard) ;
- WebKit « Page crashed » partout dans la VM : `export GALLIUM_OVERRIDE_CPU_CAPS=sse4.1` (processeur changé en cours de session) ;
- `sw.js` : tout nouveau fichier chargé par `index.html` ou `paroles.html` entre seul dans la copie hors ligne ; un fichier chargé autrement (par du code) doit y être ajouté ; un test hors ligne passe par un vrai profil (`launchPersistentContext`) ;
- Playwright ne fabrique pas de vrais touchers sur WebKit : le dire à l'utilisateur au lieu d'annoncer « vérifié sur iPhone ».

## Commandes et méthode

- `/reprise` relit cet état et continue ; `/silencieux` : aucun message entre les étapes, cinq phrases à la fin ; `/commentaires` traite les commentaires de l'artefact.
- **Essai neutre** (très productif) : seulement si l'utilisateur le demande, car il passe par un sous-agent à qui l'on INTERDIT de lire le code, les tests et les rapports ; il pilote l'appli par de vrais gestes et rend un rapport avec captures dans `tests/reports/`. L'utilisateur tranche ensuite.
- **Artefact commentable** « HarmoHub essai Piano » : https://claude.ai/artifact/NZUhWsrVg4vL4oAAMeouEu (`ArtifactComments` sur `https://claude.ai/code/artifact/ae98c846-bd1d-426f-b2d8-22add8e70c36`). Version ancienne (avant L7 et L9), à ne republier qu'à la demande (méthode : archive, « Artefact commentable »). Réponses signées « Claude · via l'utilisateur » ; ne jamais résoudre un fil soi-même.

## Où on en est

- **Livré** : la refonte complète (lots 1 à 10), les retours des 14 au 16/11 (L1 à L9d), les lots du 19/11 au 24/12, les lots A à H du 25/12 (essai de simplicité), puis les lots a à f du 26/12 (annulation, lecture, « Mes morceaux », séquenceur, bancs, page figée), g (lignes fines de la vue Piano) et h (bancs) du 27/12.
- **Aucun bug ouvert** dans `bugs.md`. Constat non corrigé, inoffensif : modifier un morceau dans la première seconde après la connexion peut ranger une copie `arch_…` dans « Archives ».
- **Revue, lot 7, répétition (28/12)** : avant-envoi 537 verts, 500 verts sur les six autres appareils, 60 bancs ciblés sans rouge restant, trente-sept sabotages vus. Pas vérifié sur un vrai iPhone.
- **Revue, lot 6, capo (28/12)** : avant-envoi 532 verts, 470 verts sur les six autres appareils, 66 bancs ciblés sans rouge restant, vingt-deux sabotages (un seul invisible, sans effet).
- **Revue, lot 6, tempo et mesure (28/12)** : une régression trouvée et corrigée avant l'envoi (la bande orange), avant-envoi 529 verts, 158 bancs ciblés sans rouge restant, aucun rouge sur les six autres appareils, vingt-neuf sabotages vus.
- **Revue, lot 5 (28/12)** : enchaînement automatique ; avant-envoi 524 verts, 60 bancs ciblés sans rouge, 180 verts sur les six autres appareils, dix-huit sabotages vus.
- **Guitare (28/12)** : recueil de 53 types relu note à note dans les douze tons, règle de la main réécrite ; avant-envoi 522 verts, 66 bancs ciblés sans rouge, 172 verts sur les six autres appareils ; seize sabotages vus.
- **Revue, lot 4 (28/12)** : degrés expliqués, grille plus large ; avant-envoi 520 verts, 69 bancs ciblés sans rouge, onze sabotages vus.
- **Revue, lot 3 (28/12)** : réception d'un fichier ; avant-envoi 516 verts, bancs ciblés sans régression après deux défauts attrapés et corrigés (morceau seulement renommé, paroles non annoncées), treize sabotages vus.
- **Revue, lot 2 (27/12)** : barres de mesure, place libre ; avant-envoi 510 verts et deux tests adaptés, 284 verts de plus sur les sept appareils, 74 bancs ciblés, dix-huit sabotages vus.
- **Revue, lot 1 (27/12)** : 53 types d'accords et « N.C. » ; avant-envoi 506 verts, 146 bancs ciblés sans régression, seize sabotages vus.
- **Lot h (27/12)** : les 19 derniers bancs dépassés réécrits (aucun défaut de l'appli derrière), F-04 résolu (tests seulement). Balayage complet 288 verts, 0 rouge, 0 sans verdict ; 23 sabotages vus. La CI des bancs, réparée le même jour, cachait 107 rouges sous un vert.
- **Lot g (27/12)** : avant-envoi 498 verts et un test instable corrigé (`dossiers-glisser`), 157 verts sur les autres appareils, 63 bancs ciblés sans régression, sept sabotages vus.
- **Derniers contrôles (26/12, lots c et d)** : avant-envoi 487 verts (lot c), 493 verts et un délai dépassé sous charge, vert rejoué seul (lot d) ; bancs ciblés sans régression ; nouveaux tests verts sur sept appareils. CI de `34125ef` (lot c) et `20c4933` (lot d) vertes.
  Lot e : les six bancs verts, appli inchangée ; `pdf-options` coupé en deux et porté à 90 s (il avait fait rougir la CI de `968b7d7` sur WebKit). Lot f : avant-envoi 497 verts, 39 bancs ciblés sans régression, 87 verts sur les autres appareils ; CI de `e2cc882` verte sur les sept appareils (un seul test repassé au 2e essai : `synchro/structure` « arrive EN DIRECT sur B », iPhone, vu une fois).
- **Tests plus rapides** : émulateurs et `node scripts/serveur-test.cjs` laissés allumés, puis `npx playwright test … --shard=1/2` et `--shard=2/2` en même temps (`--workers=2`, `--output` distincts) ; sabotages par trois, chacun sur sa copie et son `PORT_APPLI`. Modules touchés sur sept appareils : 48 min, à réserver au code partagé.
- **TabHub et TrainHub** : `compte-cloud.js` v2 et `synchro-cloud.js` v3 (TabHub) publiés sur leur `main` le 26/11 avec son accord. À corriger un jour chez eux : la pilule de 999 px des toasts. Une autre session pousse sur TrainHub : toujours `git fetch` et fusionner avant de pousser.
- **Branches distantes anciennes** (`claude/festive-cray-0rlnbw`, `claude/tabhub-app-setup-0plidk`, `sauvegarde/sequenceur-avant-refonte-ux`) : à supprimer seulement sur demande.
