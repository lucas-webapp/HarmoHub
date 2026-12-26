# HarmoHub — mémoire de reprise (CLAUDE-HARMOHUB.md)

Mis à jour le 26/12/2026. **Seul fichier où s'écrit l'état du chantier.** Il est relu à chaque session : il reste COURT. En fin de lot, on REMPLACE, on n'empile pas ; le détail va dans `docs/dette-tests.md`. À lire avec `CLAUDE.md`.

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

**Deux lots à faire, l'un après l'autre, sans rien redemander** : l'utilisateur a dit « Tu peux faire les deux après clear et reprise » (26/12). Un commit, un envoi et une CI verte par lot. Aucun code n'est écrit.
Références de lignes au commit `ca4ff4f` ; les retrouver par le nom si elles ont bougé.

**Les lots**

- [ ] **Lot c — « Mes morceaux »** (`script.js`, tout est dans `renderFilesPanel`, l. ~14800 à 15120). Ce qui existe : sous-dossiers (un dossier = un NOM en chemin « Rock/Années 80 », `SEP_DOSSIER`), cocher et glisser des MORCEAUX, tri Nom / Modifié / Tonalité.
  - **c1. Glisser un dossier dans un autre.** Même geste que les morceaux (`glisserMorceauxFichiers`, l. 15073 : poignée, étiquette, cible entourée, Échap annule). Le déplacement existe déjà dans `startInlineRenameFolder` (l. 15465, fonction
    `ailleurs` : le dossier, ses sous-dossiers et les morceaux suivent) : l'extraire en une fonction commune. Lâcher sur « Sans dossier » = remonter au premier niveau. Refuser soi-même et ses propres sous-dossiers, pendant le geste (cible non entourée).
    Nom déjà pris à l'arrivée : refuser avec le message existant (décidé, pas de fusion). Les dossiers repliés (`harmohub_dossiers_replies`) doivent suivre le nouveau chemin : aujourd'hui, renommer les oublie.
  - **c2. Plusieurs dossiers à la fois.** Case à cocher sur l'en-tête du dossier, `_selFichiers` ne connaît que des id de morceaux : prévoir une sélection de dossiers à côté. La barre du bas compte les deux (« 2 dossiers, 3 morceaux »).
    « Déplacer vers… » et le glisser emportent tout ; un dossier et son sous-dossier cochés = un seul déplacement. UNE étape d'annulation (`pushFilesUndo`) et le message avec « Annuler », comme `moveSongsToFolder` (l. 15362).
  - **c3. Colonnes triables.** À l'ordinateur, des en-têtes Nom · Tonalité · Modifié au-dessus de la liste (clic = trier, second clic = inverser, flèche) REMPLACENT le groupe « Trier » (décidé : pas deux commandes pour la même chose) ; le téléphone garde le groupe.
    **Pas de tri par tempo** (refusé le 09/12). Même réglage retenu et synchronisé (`lireTriFichiers`, `trierMorceaux`, l. 1303-1335).
  - Pièges : `saveFolders` note la synchro (un dossier = un nom), donc tester renommage et déplacement dans `synchro/sous-dossiers.spec.ts` ; cliquer la case ou la poignée d'un `<summary>` ne doit pas replier le dossier.
  - Tests : `tests/e2e/fichiers/` (`sous-dossiers`, `selection-glisser`, `tri`, `telephone`, `recherche-fenetre`), `synchro/sous-dossiers`. `tri.spec.ts` clique le groupe « Trier » : à réécrire pour les en-têtes à l'ordinateur.
- [ ] **Lot d — séquenceur** (`sequenceur.js`). Mesuré le 26/12 à 1440, 1600 et 1920 px.
  - **d1. Nom de la partie sur grand écran.** Au-delà de 1500 px, il n'est qu'en petit (12 px, gris) dans la barre d'outils : « Couplet 1/2 ». Le bandeau `#sq-partie` (« Couplet · ligne 1 sur 2 », 25 px de haut) existe déjà mais s'arrête à 1499 px
    (`style.css` l. ~8201) : l'étendre à toutes les largeurs dès 900 px, et retirer alors le nom de la barre d'outils (`.sq-ligne-nom`, `.sq-ligne-n`) pour ne pas le dire deux fois ; les flèches ▲ ▼ restent.
  - **d2. Voir toute la partie d'un coup.** Le séquenceur montre la LIGNE de la grille (sa décision du 14/11, `docs/decisions-13-14-11.md` point 3) : cela reste le réglage de départ. Ajouter un interrupteur « Toute la partie » dans les réglages du
    séquenceur (`dessinerReglages`, ids `sq-r-…`), retenu par appareil, ordinateur seulement ; allumé, `ligneMontree` (l. 997) rend tous les accords et la grille défile de côté, en suivant la lecture. Avec lui, ▲ ▼ passent d'une partie à l'autre.
    **Ne PAS remettre le choix de portée** « Toute la partie | Cet accord » : retiré le 14/11 (« ces boutons compliquent un peu l'application ») ; tout agit toujours sur l'accord choisi. Appliquer un rythme partout existe déjà : clic droit, « Ce rythme pour
    toute la partie », ou plusieurs accords sélectionnés.
  - **d3. Décompte visible.** Il ne s'écrit que dans `#current-chord-display`, à gauche du clavier (« Décompte 2 / 4 », et le mot déborde de sa colonne à 1600 px) : clavier et guitare fermés, on ne voit rien. Le montrer aussi dans la barre de lecture,
    toujours à l'écran, et allumer les chiffres 1 2 3 4 de la règle du séquenceur sur l'accord de départ (`.sq-temps`). Code : boucle `countInBeats` de `playProgression` (l. ~7588). Garder le compteur sur la mesure de DÉPART pendant le décompte (EB-17, testé).
    Le réglage pour le couper existe (`metronomeCountIn`). Pause, Stop et saut pendant le décompte doivent l'effacer.
  - Tests : `tests/e2e/sequenceur/` (`ouverture`, `vues`, `plein-ecran`, `retours-23-12`), `lecture/` (`lecture-stop`, `vitesse-metronome`, `pause-et-depart`) ; bancs `sequenceur_ligne`, `sequenceur_plein`, `sequenceur_pendant_lecture`.

**Après ces deux lots**, à lui proposer : (e) bancs historiques à réécrire pour les Paramètres par onglets : `sequenceur_tailles`, `sequenceur_barre`, `synchro_reglages`, `vignettes_guitare`, `zoom`, `structure_feuille`.

**À lui faire valider** (rien de bloquant ; détail dans l'archive et le journal) :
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
- **Refusés ou écartés** : curseur « main » sur une note ; doubles croches et triolets ; tri par tempo.
- **Libellés courts** (phrase complète en `title`), aucune phrase d'aide sous une fenêtre (seule la consigne du séquenceur au téléphone fait exception), notation internationale (Dm7, Cmaj7, C, Am, D dor).
- **Ordinateur d'abord** : code gardé par `bulleDisponible()`, `modeTel()`, `min-width: 900px`. Au téléphone, seulement ce qu'il demande ou confie.

## Règles de travail en vigueur

- **Branche** : `claude/harmohub-travail-Claude`, `git push origin HEAD:claude/harmohub-travail-Claude`. Si l'environnement crée une branche `claude/harmohub-local-conversation-…`, l'ignorer et basculer : `git checkout -B claude/harmohub-travail-Claude origin/claude/harmohub-travail-Claude`. Aucune pull request ; `main` (version de secours) seulement sur accord explicite.
- **Avant un envoi qui modifie l'appli** : `CI=1 npm run test:e2e:avant-envoi` vert, plus `bash tests/run_cible.sh [mots]` sans régression (décision du 15/11, « en moins de 40 minutes », prime sur `CLAUDE.md`). Ajouter le mot `sentinelle` dès qu'une taille de bouton change. Balayage complet (`run_all_fast.sh`, environ 20 min) seulement sur demande.
- **Après un envoi, lire la CI** : `gh api repos/lucas-webapp/HarmoHub/commits/SHA/check-runs --jq '.check_runs[] | .name + " " + (.conclusion // "-")'`. `gh pr` et autres commandes `gh` classiques ne marchent pas ici, `gh api` oui.
- **Cycle d'une correction** : mesurer, corriger, incrémenter `?v=` dans `index.html` (les 7 occurrences de la valeur actuelle, `202612270200`), dans `paroles.html` ceux de `verre-surfaces.css` (même valeur), `paroles.css` (actuel 28) et `paroles.js` (actuel 40), écrire le test avec de vrais gestes, le saboter, jouer les modules touchés (7 projets si le code est partagé), journal, cette note, commit, push.
- **Sabotages** : sur une COPIE du site, jamais les fichiers du dépôt. Un test qui ne voit pas un sabotage est durci ; le 24/12, cela a révélé un vrai défaut.
- **Gros passages** en tâche de fond, un seul `emulators:exec` à la fois (ports 8080, 9099, 8936), aucun fichier servi modifié pendant ce temps. Après un passage interrompu, un `serveur-test` peut rester et servir la copie sabotée : `pgrep -af serveur-test`, lire `/proc/PID/cwd`, l'arrêter.
- **Tests de reprise de lecture** : à vitesse normale, jamais à 200 % (une page qui gèle n'allume pas les cases déjà passées). Un sabotage de code partagé se joue aussi sur `mobile-android`.
- **Un rouge inattendu** se rejoue sur l'état d'avant (`git archive` dans un dossier temporaire) avant d'être dit « intermittent ».

**Bancs historiques, rouges connus** (tout autre rouge est à examiner) :
- `probe_regle_voisins`, `seq_tiroir_flottant`, `mobile_scroll`, `sequenceur` (« trois sons »), `grille_l5b`, `ajout_clic`, `barre_haut`, `bulle_accord`, `noms_notes_manche`, `paroles`, `probe_touches_piano`, et les six à réécrire cités plus haut ;
- vus le 25/12, identiques sur la version d'avant (gestes de l'ancien séquenceur au doigt, à réécrire) : `apercu_barre_tracee`, `seq_dup_drag`, `seq_repere_glisse`, `three_fixes` ;
- plantages au choix d'un dossier : `export_integral`, `garde_fous_ecrasement`, `mode_simple`, `rangement_fichiers`, `suppression_disque` ;
- sans verdict : `detune`, `instrument_stress`, `probe_cache_perime`, `smoke` ;
- intermittents : `historique_versions`, `sequenceur_pendant_lecture`, `verre` ;
- redevenus verts le 24/12 : `sequenceur_toucher`, `editeur_notes_outils`, `seq_tiroir_barre_outils`.

**Tests e2e intermittents** : `robustesse/deux-onglets`, `lecture/boucle` « tout le morceau » (WebKit), `lecture-stop` « Compteur de mesure » (Chromium), `vitesse-metronome` « à 200 % » et `paroles/parties-options` (iPhone, sous charge), `mobile/gestes` « d'un coup d'épaule » (Android). Lecture Firefox toute rouge = son factice tombé : `bash scripts/setup-tests.sh`.

**Pièges** :
- téléphone : ce qui se pose en bas de l'écran compte `--haut-barre-lecture` ET `--haut-bande` (mesurées) ; `.viz-card` et `.chord-header-row` vivent dans `#viz-bande-corps` sous 900 px ;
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

- **Livré** : la refonte complète (lots 1 à 10), les retours des 14 au 16/11 (L1 à L9d), les lots du 19/11 au 24/12, les lots A à H du 25/12 (essai de simplicité), puis les lots a et b du 26/12 (annulation, lecture).
- **Aucun bug ouvert** dans `bugs.md`. Constat non corrigé, inoffensif : modifier un morceau dans la première seconde après la connexion peut ranger une copie `arch_…` dans « Archives ».
- **Derniers contrôles (26/12, lots a et b)** : avant-envoi 478 verts ; 87 bancs ciblés sans régression ; lecture et séquenceur verts sur sept appareils. CI de `ca4ff4f` verte sur les sept appareils. Dernier balayage complet : 25/12, 262 verts, 22 rouges et 4 sans verdict, tous connus.
- **Tests plus rapides** : émulateurs et `node scripts/serveur-test.cjs` laissés allumés, puis `npx playwright test … --shard=1/2` et `--shard=2/2` en même temps (`--workers=2`, `--output` distincts) ; sabotages par trois, chacun sur sa copie et son `PORT_APPLI`. Modules touchés sur sept appareils : 48 min, à réserver au code partagé.
- **TabHub et TrainHub** : `compte-cloud.js` v2 et `synchro-cloud.js` v3 (TabHub) publiés sur leur `main` le 26/11 avec son accord. À corriger un jour chez eux : la pilule de 999 px des toasts. Une autre session pousse sur TrainHub : toujours `git fetch` et fusionner avant de pousser.
- **Branches distantes anciennes** (`claude/festive-cray-0rlnbw`, `claude/tabhub-app-setup-0plidk`, `sauvegarde/sequenceur-avant-refonte-ux`) : à supprimer seulement sur demande.
