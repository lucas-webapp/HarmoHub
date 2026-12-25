# HarmoHub — mémoire de reprise (CLAUDE-HARMOHUB.md)

Mis à jour le 25/12/2026. **Seul fichier où s'écrit l'état du chantier.** Il est relu à chaque session : il reste COURT. En fin de lot, on REMPLACE, on n'empile pas ; le détail va dans `docs/dette-tests.md`. À lire avec `CLAUDE.md`.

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

**TOUT EST VALIDÉ (25/12) : faire D1 à D5 et 1 à 12.** L'utilisateur : « Tu pourras faire tous les numéros à la reprise, en ajustant si nécessaire. Si tu n'es pas certain, refais les tests playwright ». **Lots A et B livrés le 25/12, le suivant est le lot C.** `/reprise` continue le premier lot non coché, sans redemander d'accord. **Enchaîner TOUS les lots** (25/12 : « Tu pourras enchainer tous les lots jusqu'à épuisement des tokens avec Clear et reprise »), en mode `/silencieux`.

**Source** : `tests/reports/2026-12-24-essai-simplicite.md` (constats, mesures, points à signaler ; à lire au début de chaque lot). Images avant / après : https://claude.ai/artifact/V391JyA5CxDJZAEMSeXEUY (les « après » sont des maquettes, pas une cote exacte).

**Les lots** (ordre décidé, ajustable ; un commit et un envoi par lot) :
- [x] **A. Défauts** D1 à D5 (journal, « Session du 25/12 — lot A »).
- [x] **B. Boutons cohérents** : 1 et 9, plus le fond des notes du séquenceur, demandé en route (journal, « lot B »).
- [ ] **C. Menus et mots** : 2 clic droit d'un accord, 17 lignes → 13 en quatre groupes, toutes les fonctions gardées · 7 « Partie » et « Fichiers » partout · 8 un seul endroit pour exporter, « Sauvegarde » nommée.
- [ ] **D. Fenêtres** : 10 supprimer une partie sans fenêtre du navigateur, message « supprimé · Annuler » (il dit aussi les lignes de la Structure touchées et « Annuler » les rend, SN-08) · 11 boutons au même endroit, modèle export PDF.
- [ ] **E. Grille** : 4 grille vide (champ large, exemple Am / F / C / G, suites à cliquer ; « + » qui s'élargit) · 12 « O3 » seulement si l'octave diffère du reste.
- [ ] **F. Fenêtre d'accord** : 3 à droite de la grille si l'écran est assez large, sinon sous la case comme avant (remplace la décision du 12/11).
- [ ] **G. Téléphone** : 5 vraie bande Clavier / Guitare / Fichier au-dessus de la lecture, le piano s'y ouvre ; 44 px, « + Accord » compris.
- [ ] **H. Paroles** : 6 « Options » arrondi, « − + » agrandis, icônes texte et PDF distinctes, une seule heure d'enregistrement.

**Méthode de chaque lot** : (1) reproduire le constat par Playwright sur la version ACTUELLE (l'essai date de `84232bc`) ; s'il n'y est plus, le dire et cocher ; (2) coder, ajuster si la maquette ne convient pas au réel ; (3) en cas de doute sur un choix, refaire un essai Playwright ciblé et trancher, sans l'interroger pour un détail ; (4) comparer des captures avant / après, ordinateur et téléphone ; (5) tests, sabotages, bancs qui citent les libellés réécrits (surtout 7 et 11), puis « Règles de travail ».

**Autres pistes, à lui proposer ensuite** (en lettres, pour ne pas les confondre avec ses numéros) :
- (a) **CI rouge sur Chromium et Edge** (constaté le 25/12). Deux tests, `paroles/glisser-annuler.spec.ts` l. 31 et 110 : la pastille arrive à x = 456,7 alors que le test exige plus de 459,9. Mêmes deux tests rouges depuis au moins `c482bec` (09/12), à chaque envoi vérifié. `avant-envoi` est vert dans la VM, donc on ne le voyait pas. Piste NON vérifiée : police différente en CI, donc phrase moins large (le glissé vise 75 % de la ligne, le seuil est de 150 px fixes). Vérifier si c'est le test ou l'appli avant de toucher au seuil.
- (b) Plage orange : zones de saisie de 28 / 44 px (LE-08), clic sur un numéro de mesure = départ (LE-04), frise cliquable (LE-09), pause (LE-10).
- (c) « Mes morceaux » : glisser un dossier dans un autre, déplacer plusieurs dossiers, colonnes triables.
- (d) Séquenceur : bandeau de la partie aussi au-delà de 1500 px ; « toute la partie » sur ordinateur ; décompte visible.
- (e) Bancs historiques à réécrire pour les Paramètres par onglets : `sequenceur_tailles`, `sequenceur_barre`, `synchro_reglages`, `vignettes_guitare`, `zoom`, `structure_feuille`.

**À lui faire valider** (rien de bloquant ; détail dans l'archive et le journal) :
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
- **Refusés ou écartés** : curseur « main » sur une note ; doubles croches et triolets ; tri par tempo.
- **Libellés courts** (phrase complète en `title`), aucune phrase d'aide sous une fenêtre (seule la consigne du séquenceur au téléphone fait exception), notation internationale (Dm7, Cmaj7, C, Am, D dor).
- **Ordinateur d'abord** : code gardé par `bulleDisponible()`, `modeTel()`, `min-width: 900px`. Au téléphone, seulement ce qu'il demande ou confie.

## Règles de travail en vigueur

- **Branche** : `claude/harmohub-travail-Claude`, `git push origin HEAD:claude/harmohub-travail-Claude`. Si l'environnement crée une branche `claude/harmohub-local-conversation-…`, l'ignorer et basculer : `git checkout -B claude/harmohub-travail-Claude origin/claude/harmohub-travail-Claude`. Aucune pull request ; `main` (version de secours) seulement sur accord explicite.
- **Avant un envoi qui modifie l'appli** : `CI=1 npm run test:e2e:avant-envoi` vert, plus `bash tests/run_cible.sh [mots]` sans régression (décision du 15/11, « en moins de 40 minutes », prime sur `CLAUDE.md`). Ajouter le mot `sentinelle` dès qu'une taille de bouton change. Balayage complet (`run_all_fast.sh`, environ 20 min) seulement sur demande.
- **Après un envoi, lire la CI** : `gh api repos/lucas-webapp/HarmoHub/commits/SHA/check-runs --jq '.check_runs[] | .name + " " + (.conclusion // "-")'`. `gh pr` et autres commandes `gh` classiques ne marchent pas ici, `gh api` oui.
- **Cycle d'une correction** : mesurer, corriger, incrémenter `?v=` dans `index.html` (les 7 occurrences de la valeur actuelle, `202612251800`) et celui de `paroles.css` dans `paroles.html` (actuel 27), écrire le test avec de vrais gestes, le saboter, jouer les modules touchés (7 projets si le code est partagé), journal, cette note, commit, push.
- **Sabotages** : sur une COPIE du site, jamais les fichiers du dépôt. Un test qui ne voit pas un sabotage est durci ; le 24/12, cela a révélé un vrai défaut.
- **Gros passages** en tâche de fond, un seul `emulators:exec` à la fois (ports 8080, 9099, 8936), aucun fichier servi modifié pendant ce temps. Après un passage interrompu, un `serveur-test` peut rester et servir la copie sabotée : `pgrep -af serveur-test`, lire `/proc/PID/cwd`, l'arrêter.
- **Un rouge inattendu** se rejoue sur l'état d'avant (`git archive` dans un dossier temporaire) avant d'être dit « intermittent ».

**Bancs historiques, rouges connus** (tout autre rouge est à examiner) :
- `probe_regle_voisins`, `seq_tiroir_flottant`, `mobile_scroll`, `sequenceur` (« trois sons »), `grille_l5b`, `ajout_clic`, `barre_haut`, `bulle_accord`, `noms_notes_manche`, `paroles`, `probe_touches_piano`, et les six à réécrire cités plus haut ;
- vus le 25/12, identiques sur la version d'avant (gestes de l'ancien séquenceur au doigt, à réécrire) : `apercu_barre_tracee`, `seq_dup_drag`, `seq_repere_glisse`, `three_fixes` ;
- plantages au choix d'un dossier : `export_integral`, `garde_fous_ecrasement`, `mode_simple`, `rangement_fichiers`, `suppression_disque` ;
- sans verdict : `detune`, `instrument_stress`, `probe_cache_perime`, `smoke` ;
- intermittents : `historique_versions`, `sequenceur_pendant_lecture`, `verre` ;
- redevenus verts le 24/12 : `sequenceur_toucher`, `editeur_notes_outils`, `seq_tiroir_barre_outils`.

**Tests e2e intermittents** : `robustesse/deux-onglets`, `lecture/boucle` « tout le morceau » (WebKit), `lecture-stop` « Compteur de mesure » (Chromium), `vitesse-metronome` et `paroles/parties-options` (iPhone, sous charge), `mobile/gestes` « d'un coup d'épaule » (Android). Lecture Firefox toute rouge = son factice tombé : `bash scripts/setup-tests.sh`.

**Pièges** :
- séquenceur : une CASE mesure 3 px de plus que la ligne (lignes jointives depuis le 25/12) ; hauteur de ligne = case − 3 ; un clic sur un nom d'accord le joue, donc `.tete` passe sur les cases ;
- `min-width: 120px` hérité par les boutons des en-têtes de partie ; tout nouveau CSS en FIN de `style.css` ; toute popover se déclare dans `this._popups` ;
- après un redessin, `e.target.closest()` échoue : `e.composedPath()` ;
- au doigt, Chrome « aimante » le toucher vers l'élément voisin : relire `document.elementFromPoint` ;
- Safari ne remplit que `webkitUserSelect` ; `user-select: none` sur un parent bloque la saisie dans un champ non excepté ;
- un clic sur un `.context-menu` doit avoir commencé sur ce menu (`garderMenusAppuiLong`) ;
- `paroles.js` : préfixer les `const` par `PAROLES_` ; ne jamais remplacer `window.localStorage`, patcher `Storage.prototype` ;
- `toContainText` lit aussi le texte caché ; attendre `toBeFocused()` avant `fill()` dans une fenêtre de saisie ;
- Playwright ne fabrique pas de vrais touchers sur WebKit : le dire à l'utilisateur au lieu d'annoncer « vérifié sur iPhone ».

## Commandes et méthode

- `/reprise` relit cet état et continue ; `/silencieux` : aucun message entre les étapes, cinq phrases à la fin ; `/commentaires` traite les commentaires de l'artefact.
- **Essai neutre** (très productif) : seulement si l'utilisateur le demande, car il passe par un sous-agent à qui l'on INTERDIT de lire le code, les tests et les rapports ; il pilote l'appli par de vrais gestes et rend un rapport avec captures dans `tests/reports/`. L'utilisateur tranche ensuite.
- **Artefact commentable** « HarmoHub essai Piano » : https://claude.ai/artifact/NZUhWsrVg4vL4oAAMeouEu (`ArtifactComments` sur `https://claude.ai/code/artifact/ae98c846-bd1d-426f-b2d8-22add8e70c36`). Version ancienne (avant L7 et L9), à ne republier qu'à la demande (méthode : archive, « Artefact commentable »). Réponses signées « Claude · via l'utilisateur » ; ne jamais résoudre un fil soi-même.

## Où on en est

- **Livré** : la refonte complète (lots 1 à 10), les retours des 14 au 16/11 (L1 à L9d), puis les lots du 19/11 au 24/12. Le dernier : lot B, boutons cohérents et fond des notes (journal, « Session du 25/12 (suite) »).
- **Aucun bug ouvert** dans `bugs.md`. Constat non corrigé, inoffensif : modifier un morceau dans la première seconde après la connexion peut ranger une copie `arch_…` dans « Archives ».
- **Derniers contrôles (25/12, lot B)** : `avant-envoi` 454 verts ; séquenceur, affichage et tiroir sur Chromium 204 verts, tests du lot sur les six autres appareils verts ; balayage complet 262 verts, 22 rouges, 4 sans verdict, sans régression.
- **Tests plus rapides** : émulateurs et `node scripts/serveur-test.cjs` laissés allumés, puis `npx playwright test … --shard=1/2` et `--shard=2/2` en même temps (`--workers=2`, `--output` distincts) ; sabotages par trois, chacun sur sa copie et son `PORT_APPLI`. Modules touchés sur sept appareils : 48 min, à réserver au code partagé.
- **TabHub et TrainHub** : `compte-cloud.js` v2 et `synchro-cloud.js` v3 (TabHub) publiés sur leur `main` le 26/11 avec son accord. À corriger un jour chez eux : la pilule de 999 px des toasts. Une autre session pousse sur TrainHub : toujours `git fetch` et fusionner avant de pousser.
- **Branches distantes anciennes** (`claude/festive-cray-0rlnbw`, `claude/tabhub-app-setup-0plidk`, `sauvegarde/sequenceur-avant-refonte-ux`) : à supprimer seulement sur demande.
