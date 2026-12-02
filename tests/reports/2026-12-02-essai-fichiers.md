# Essai neutre — gestion des fichiers et des morceaux (2 décembre 2026)

Testeur : sous-agent neutre, sans accès au code, aux tests ni aux rapports.
Application : copie figée sur le port 8941, Chromium, hors connexion.
Appareils : ordinateur 1400×900, téléphone 390×844 (toucher, appui long).
Captures : dossier `tests/reports/essai-fichiers/` (22 images, citées par leur numéro).

## Préparation

- Bibliothèque de test : **61 morceaux dans 8 dossiers** (Rock, Jazz, Bossa nova,
  « Chansons françaises — années 80 (versions longues) », Été 2024, ÉCOLE 101,
  Brouillons, à classer), **8 morceaux sans dossier**, des noms longs, accentués,
  avec chiffres, majuscules et minuscules, et des homonymes
  (Autumn Leaves ×2, Sans titre ×2, Test / test).
- Fabriquée en imitant ce que l'appli range elle-même dans le stockage local
  (après avoir créé un morceau et un dossier par l'interface).
- Tous les gestes ont été faits à la souris, au clavier et au toucher.
  Seul le choix d'un fichier (import) a été simulé par le champ de fichier.

## Où l'on gère les fichiers (état des lieux)

- **Menu du nom du morceau** (barre du haut) : liste des 7 derniers morceaux
  modifiés, « Mes morceaux… », Nouveau, Renommer, Dupliquer, Importer…,
  Exporter… (ce morceau / toute la bibliothèque), Historique, Rangement sur le disque…
- **Bouton « Fichiers »** : exports PDF, MIDI, MP3, export intégral, import MIDI,
  choix d'un dossier de rangement. Rien à voir avec « Mes morceaux ».
- **Fenêtre « Mes morceaux »** : dossiers repliables, tri Nom / Modifié + sens,
  « Nouveau dossier », « N titre(s) en double », export / import de la bibliothèque,
  et sur chaque ligne : dossier (liste déroulante), ▶ Ouvrir, Renommer,
  Exporter (JSON), Supprimer.

## Tableau récapitulatif

Gravités : **gênant** (on perd du temps ou on se trompe), **mineur**,
**amélioration** (rien ne casse, mais on peut mieux faire). Aucun constat bloquant.

| N° | Gravité | Type | Constat |
|---|---|---|---|
| FI-01 | gênant | manque | Pas de sous-dossiers (un nom « Jazz/Standards » devient un dossier plat) |
| FI-02 | gênant | manque | Aucune recherche (60 morceaux = 9 écrans de défilement) |
| FI-03 | gênant | manque | Ni glisser-déposer, ni sélection multiple : déplacer = une liste déroulante par ligne |
| FI-04 | gênant | défaut | Cliquer sur le nom d'un morceau ne fait rien ; seul le petit ▶ ouvre |
| FI-05 | gênant | bug | Téléphone : le bouton « Importer une bibliothèque » sort de l'écran |
| FI-06 | gênant | bug | Clavier : le focus n'entre pas dans la fenêtre, 8 Tab avant d'y arriver, 5 arrêts par ligne |
| FI-07 | gênant | défaut | Les dossiers repliés se rouvrent tous quand on rouvre la fenêtre ; pas de « tout replier » |
| FI-08 | gênant | défaut | Barre d'outils et en-têtes de dossier défilent hors de vue (pas d'en-tête collant) |
| FI-09 | gênant | défaut | Homonymes indiscernables dans le menu du titre ; le dossier du morceau n'apparaît nulle part dans la barre |
| FI-10 | gênant | défaut | Téléphone : boutons de 24 à 26 px, boutons de dossier invisibles, une liste déroulante répétée sur chaque ligne |
| FI-11 | mineur | manque | Ligne pauvre : ni tonalité, ni tempo, ni mesure ; « accord(s) », « titre(s) », « morceau(x) » |
| FI-12 | mineur | défaut | Aucun retour après un déplacement : le morceau disparaît de la vue |
| FI-13 | mineur | incohérence | Avertissement de doublon pour un dossier, aucun pour un morceau ; « rock » et « Rock » acceptés ; nom de 200 caractères accepté |
| FI-14 | mineur | défaut | Renommer un dossier vers un nom existant : le champ disparaît, la saisie est perdue |
| FI-15 | mineur | défaut | Confirmations de suppression : boîtes du navigateur, « Ctrl+Z » cité même au téléphone, ne dit pas que le morceau ouvert sera fermé |
| FI-16 | mineur | manque | Menu du clic droit sur un morceau : seulement Renommer / Supprimer |
| FI-17 | mineur | défaut | Ordre des dossiers imposé, instable en mode « Modifié », jamais réordonnable |
| FI-18 | mineur | défaut | Importer une bibliothèque identique : 61 cartes à parcourir alors que rien ne diffère |
| FI-19 | mineur | défaut | « Titres en double » prend pour doublons des morceaux de dossiers différents ; l'archivage perd le dossier d'origine |
| FI-20 | mineur | libellé | « Fichiers » / « Mes morceaux » / « Rangement sur le disque » : trois portes, des noms qui se ressemblent ; texte de bibliothèque vide périmé |
| FI-21 | amélioration | manque | Les « récents » sont les derniers modifiés, pas les derniers ouverts |
| FI-22 | amélioration | manque | Tri limité à Nom / Modifié ; état du bouton de sens ambigu |
| FI-23 | mineur | défaut | Compteurs (n) mal alignés ; noms de dossier longs tronqués sans moyen de les lire |

Total : **0 bloquant, 10 gênants, 11 mineurs, 2 améliorations** (23 constats).
Bugs au sens strict : FI-05, FI-06 (et FI-14, FI-23 en petit).
Le reste est du **manque** ou de l'**ergonomie**.

## Ce qui marche bien

- Fenêtre lisible à 61 morceaux : noms en gras, détail en gris, dossiers nommés
  avec leur nombre, noms longs coupés proprement avec « … » (capture 01).
- **Tri correct** : insensible aux accents et à la casse, numérique
  (Camping 1, 2, 10 ; Exercice 1, 2, 10), « Sans dossier » toujours à la fin.
  Le choix de tri est **retenu** (même après rechargement).
- Dossier vide affiché avec « Dossier vide » ; noms de dossiers avec HTML ou
  guillemets affichés tels quels, sans casse.
- **Ctrl+Z** annule un déplacement, une suppression de morceau et une suppression
  de dossier (le dossier retrouve sa place et ses morceaux). Au téléphone, le
  bouton Annuler de la barre fait de même.
- Le défilement de la liste est **conservé** après suppression, renommage,
  repli et déplacement.
- Suppression d'un dossier : la confirmation dit combien de morceaux repassent
  « Sans dossier ». Rien n'est perdu.
- Ouvrir un autre morceau avec des modifications en cours : fenêtre claire à
  quatre choix (capture 20). Le menu du titre coche le morceau ouvert.
- Dupliquer ajoute « (2) » dans le même dossier et le dit. Export / import de
  la bibliothèque : dossiers (même vides) et morceaux restitués à l'identique.
- Les doublons sont rangés dans « Archives », sans rien supprimer, et le dit.
- « Nouveau dossier » depuis la liste déroulante d'une ligne (capture 22) : pratique.

---

## Constats détaillés

### FI-01 — Pas de sous-dossiers (gênant, manque)

**Étapes** : Mes morceaux → Nouveau dossier → taper « Jazz/Standards » → Entrée.
Refaire avec « Rock > Hard ». Chercher un geste pour mettre un dossier dans un autre.
**Observé** : un dossier **plat** nommé « Jazz/Standards » apparaît à côté de « Jazz ».
Aucun moyen d'imbriquer, de glisser un dossier dans un autre, ni de menu « Déplacer vers ».
Le « / » n'est ni refusé ni interprété : on croit créer un sous-dossier, on obtient un homonyme (capture 08).
**Attendu** : une arborescence (Jazz › Standards), ou au minimum un refus clair du « / ».
Quelqu'un qui range « comme dans un explorateur » veut Artiste › Album, ou Année › Concert.
**Sûr ?** Oui (vérifié deux fois, à la souris et en lisant le contenu du stockage).

### FI-02 — Aucune recherche (gênant, manque)

**Étapes** : ouvrir Mes morceaux avec 61 morceaux ; taper « mis » au clavier ; Ctrl+F.
**Observé** : rien ne se filtre, aucun champ de recherche, aucun saut à la frappe.
Pour retrouver « Misty » il faut défiler et lire (environ 7 écrans à 1400×900, davantage au téléphone où chaque morceau prend 3 niveaux).
**Attendu** : un champ « Rechercher un morceau » en haut, qui filtre en direct
(nom, dossier, tonalité), garde les dossiers concernés dépliés, et surligne le texte trouvé.
Capture 01 : 9 lignes visibles sur 61.

### FI-03 — Pas de glisser-déposer ni de sélection multiple (gênant, manque)

**Étapes** : (a) presser sur « Riff 12 mesures », glisser jusqu'à l'en-tête « ÉCOLE 101 », relâcher ;
(b) Ctrl+clic et Maj+clic sur deux morceaux ; (c) touche Suppr sur une ligne.
**Observé** : (a) le glissé **sélectionne du texte** (capture 07), rien ne bouge ;
(b) aucune sélection, aucune case à cocher ; (c) rien.
Seul moyen de déplacer : la liste déroulante de **chaque** ligne (une à la fois).
Ranger 20 morceaux = 20 déroulants à ouvrir.
**Attendu** : glisser un morceau (ou plusieurs) sur un dossier ; cases à cocher ou Ctrl/Maj+clic ;
barre d'actions « 3 sélectionnés : Déplacer vers… / Exporter / Supprimer ».
**Sûr ?** Oui (aucun élément déplaçable détecté dans la fenêtre).

### FI-04 — Le nom d'un morceau ne s'ouvre pas au clic (gênant, défaut)

**Étapes** : Mes morceaux → clic simple, puis double-clic, sur le nom « Rock around 2 ».
**Observé** : rien (la fenêtre reste, le titre en haut ne change pas).
Il faut viser le bouton **▶** de 26 px à droite, dont l'icône est celle de la **lecture**
(le même ▶ que le bouton Lecture de la barre du bas) : on croit lancer le son.
**Attendu** : clic (ou double-clic) sur la ligne = ouvrir ; Entrée au clavier ;
l'icône « Ouvrir » ne doit pas être un triangle de lecture.
Vérifié deux fois (clic simple, double-clic) ; l'ouverture par ▶ fonctionne.

### FI-05 — Téléphone : « Importer une bibliothèque » hors de l'écran (gênant, bug)

**Étapes** : téléphone 390×844 → menu du titre → Mes morceaux → regarder la rangée du haut.
**Observé** : la rangée « Nouveau dossier · 3 titre(s) en double · Exporter · Importer »
est trop large. Le bouton **Importer** est à x = 382–414 pour une fenêtre qui s'arrête à
382 (écran de 390) : **coupé, impossible à toucher** (capture 16, seule l'icône Exporter se voit).
**Attendu** : la rangée passe à la ligne, ou les deux icônes vont dans un menu « ⋯ ».
Vérifié deux fois (capture et mesure de position).
Contournement : le menu du titre propose aussi Importer… → Toute la bibliothèque.

### FI-06 — Clavier : focus et navigation (gênant, bug d'accessibilité)

**Étapes** : ouvrir Mes morceaux, puis presser Tab 22 fois en notant le focus.
**Observé** :
- à l'ouverture le focus reste sur la page (rien dans la fenêtre) ;
- les 7 premières tabulations vont sur des boutons **cachés derrière** la fenêtre
  (Enregistrer, Fichiers, Grille, Structure, Paroles, Paramètres, Se connecter) :
  pas de piège de focus ; le premier arrêt dans la fenêtre est la 8e tabulation ;
- chaque morceau a **5 arrêts** (dossier, Ouvrir, Renommer, Exporter, Supprimer) :
  60 morceaux = 300 arrêts ; les flèches ne naviguent pas ; Entrée sur un nom ne fait rien ;
- Échap ferme bien la fenêtre, mais le focus retombe sur la page, pas sur le bouton d'origine.
**Attendu** : focus dans la fenêtre à l'ouverture, Tab qui y reste, flèches haut/bas
entre les lignes, Entrée = ouvrir, F2 = renommer, Suppr = supprimer (avec confirmation).
Bon point : les en-têtes de dossier se replient bien à Entrée / Espace.

### FI-07 — Les dossiers repliés ne sont pas mémorisés (gênant, défaut)

**Étapes** : replier Rock, ÉCOLE 101 et Jazz (capture 04) ; fermer la fenêtre ; la rouvrir.
**Observé** : les **9 dossiers sont de nouveau ouverts** (6 ouverts après les replis, 9 à la réouverture).
Pas de « Tout replier / Tout déplier ».
**Attendu** : mémoriser l'état par dossier (et le retenir après rechargement), plus un
bouton « Tout replier ». Avec 8 dossiers de 6 à 9 morceaux on veut ne voir que les titres de dossiers.
Vérifié deux fois.

### FI-08 — Pas d'en-tête qui reste visible (gênant, défaut)

**Étapes** : défiler vers le bas de la liste (molette de 1500 px) ; essayer de changer le tri.
**Observé** : seul le titre « Mes morceaux » reste. La rangée « Nouveau dossier / Trier »
**disparaît** (capture 03) : pour changer de tri ou créer un dossier, il faut remonter tout en haut.
L'en-tête du dossier courant disparaît aussi : on lit une liste de morceaux
sans savoir dans quel dossier on est (on ne voit que la liste déroulante de chaque ligne).
**Attendu** : barre d'outils collée en haut ; en-tête du dossier courant collé pendant le défilement.

### FI-09 — Homonymes indiscernables, dossier invisible dans la barre (gênant, défaut)

**Étapes** : avoir « Autumn Leaves » dans Jazz et dans Brouillons, tous deux récents ;
ouvrir le menu du nom du morceau (capture 14).
**Observé** : deux lignes « Autumn Leaves » identiques, sans dossier ni autre indice
(seule la date les distingue). Une fois ouvert, **rien dans la barre n'indique le dossier**
(le titre est tronqué : « Rock aroun… »).
**Attendu** : afficher le dossier en petit sous (ou à côté de) chaque titre ; l'indiquer
aussi dans la barre du haut (« Rock › Rock around 2 »). Le menu garde le coche du morceau ouvert (bien).

### FI-10 — Téléphone : cibles trop petites et lignes très hautes (gênant, défaut)

**Étapes** : téléphone → Mes morceaux (captures 16, 17, 18).
**Observé** :
- boutons de ligne **26 px**, boutons de dossier **24 px** (norme de la maison au téléphone : 44 px) ;
- les icônes Renommer / Supprimer **du dossier ne sont pas dessinées** au toucher
  (elles n'existent qu'au survol à la souris). Seul l'**appui long** sur l'en-tête
  ouvre un petit menu Renommer / Supprimer, mais rien ne le laisse deviner ;
- chaque morceau occupe 3 niveaux (titre, puis date, puis la liste déroulante
  du dossier avec 4 boutons) : environ 7 morceaux par écran, dossier répété à chaque ligne
  alors que l'en-tête le donne déjà ;
- nom de dossier long coupé (« Chansons françaises — années 8… ») sans moyen de le lire.
**Attendu** : lignes de 44 px, une seule action visible (ouvrir au toucher) et un menu « ⋯ »
pour le reste ; glisser latéral ou appui long pour les actions ; déplacer via « Déplacer vers… ».

### FI-11 — Ce que montre chaque ligne (mineur, manque)

**Observé** : nom, « N accord(s) », date de modification. Libellés à forme
« (s) » ou « (x) » (« accord(s) », « 3 titre(s) en double », « 6 morceau(x) repasseront »).
Rien sur la **tonalité**, le **tempo**, la **signature**, le **nombre de parties ou de mesures**,
ni aperçu. Une date « Aujourd'hui 09:46 » mais jamais « Hier ».
**Attendu** : ex. « Am · 125 BPM · 6/8 · 12 mesures · modifié hier » ; accords
au singulier / pluriel corrects ; pour les listes de 60 morceaux, une vignette de la
progression (quelques accords en texte : « Am — F — C — G »).

### FI-12 — Aucun retour après un déplacement (mineur, défaut)

**Étapes** : changer le dossier de « Riff 12 mesures » de Rock vers Jazz via sa liste déroulante.
**Observé** : la ligne **disparaît** (capture 09), sans message, sans mise en évidence
dans le dossier d'arrivée (qui peut être trois écrans plus bas). Le compteur Rock passe de 7 à 6.
Seul Ctrl+Z (non annoncé) permet de revenir.
**Attendu** : toast « Déplacé vers Jazz — Annuler », éventuellement saut / surlignage dans le dossier d'arrivée.

### FI-13 — Doublons de noms : traitement incohérent (mineur, incohérence)

**Étapes** : créer les dossiers « Rock », puis « rock », puis « Rock » ; renommer « Misty »
en « Autumn Leaves » dans Jazz ; enregistrer un nouveau morceau sous « Misty » ; créer un dossier de 200 « X ».
**Observé** :
- dossier « Rock » une 2e fois : refusé, toast « Le dossier « Rock » existe déjà » (bien) ;
- dossier « rock » : **accepté** (la casse compte pour les dossiers, mais « Test » et
  « test » sont traités comme doublons par l'outil de doublons) ;
- renommer un morceau vers un nom déjà pris dans le même dossier : **accepté sans un mot**
  (Jazz contient alors trois « Autumn Leaves » avec Brouillons) ;
- enregistrer un nouveau morceau « Misty » alors qu'il existe : accepté sans question ;
- nom de dossier de 200 caractères accepté ; nom vide ou espaces seuls : ignoré **sans message**.
**Attendu** : une règle unique (casse ignorée, avertissement « Un morceau porte déjà ce nom
dans ce dossier »), une longueur raisonnable, et un message pour le nom vide.

### FI-14 — Renommer un dossier vers un nom pris : la saisie est perdue (mineur, défaut)

**Étapes** : survoler « Bossa nova », crayon, taper « Rock », Entrée. (Vérifié deux fois, captures 10.)
**Observé** : toast « Le dossier « Rock » existe déjà » ; le **champ disparaît** et le nom
revient à l'ancien. Il faut recommencer.
**Attendu** : garder le champ ouvert, texte sélectionné, message sous le champ.

### FI-15 — Confirmations de suppression (mineur, défaut)

**Observé** : suppression d'un morceau ou d'un dossier = boîte native du navigateur
(grise, hors charte) : « Supprimer « Wave » ? (Ctrl+Z pour annuler juste après si besoin) ».
- au **téléphone** on lit « Ctrl+Z » alors que ce clavier n'existe pas (le bouton Annuler
  de la barre fonctionne, mais il est caché derrière la fenêtre tant qu'elle est ouverte) ;
- « 6 morceau(x) » ;
- supprimer le morceau **actuellement ouvert** referme l'éditeur sur un morceau vierge
  sans que la confirmation le dise ;
- aucune mention de l'« historique » où le morceau pourrait être retrouvé.
**Attendu** : suppression **sans** boîte, avec toast « « Wave » supprimé — Annuler » (bouton cliquable,
y compris au toucher), et la boîte de confirmation seulement pour un dossier non vide.

### FI-16 — Menus contextuels pauvres (mineur, manque)

**Étapes** : clic droit sur un morceau (capture 06) et sur un dossier (capture 05) ; appui long au toucher (capture 18).
**Observé** : toujours **Renommer / Supprimer** uniquement. Pas d'Ouvrir, Dupliquer,
Déplacer vers…, Exporter, Nouveau sous-dossier. **Dupliquer n'existe que depuis le morceau ouvert**
(menu du titre), pas depuis la liste.
**Attendu** : même menu complet sur la ligne et sur le bouton « ⋯ ».

### FI-17 — Ordre des dossiers (mineur, défaut)

**Observé** : en tri « Modifié », les dossiers se classent par leur morceau le plus récent :
**enregistrer un morceau fait remonter son dossier en tête**, tout bouge sans que l'on ait rien demandé.
En tri « Nom », ordre alphabétique (« à classer », Bossa nova, Brouillons, Chansons…, ÉCOLE 101, Été, Jazz, Rock).
Dossiers vides toujours après les autres, « Sans dossier » toujours en dernier,
« Archives » entre les deux. Aucun moyen de **placer ses dossiers favoris en haut**
ni de les ordonner à la main.
**Attendu** : ordre manuel des dossiers (glisser), indépendant du tri des morceaux ;
le tri choisi ne s'applique qu'à l'intérieur des dossiers.

### FI-18 — Import d'une bibliothèque identique (mineur, défaut)

**Étapes** : exporter la bibliothèque, la réimporter telle quelle (capture 15).
**Observé** : fenêtre « Ce morceau existe déjà » avec **61 cartes** (une par morceau)
alors que « En place » et « Fichier » sont **identiques** (même date, mêmes accords).
Les choix globaux « la plus récente / écraser / garder les deux / ignorer » sont bons.
**Attendu** : ignorer d'office les morceaux strictement identiques (« 61 identiques ignorés »)
et ne présenter que ceux qui diffèrent. À l'inverse, un import dans une bibliothèque
vide est parfait (« 61 importé(s) », dossiers vides compris).

### FI-19 — « Titres en double » : définition trop large (mineur, défaut)

**Étapes** : bouton « 3 titre(s) en double » (capture 11), puis « Ranger ».
**Observé** : « Autumn Leaves » de **Jazz** et de **Brouillons** sont déclarés doublons
(deux morceaux différents, dossiers différents), de même « Test » / « test ».
Ranger envoie les perdants dans « Archives » (capture 12) : rien n'est supprimé (bien),
mais le **dossier d'origine n'est plus indiqué** dans Archives.
**Attendu** : ne proposer que les doublons **d'un même dossier** (ou contenus identiques),
et noter « venait de : Brouillons » sur les morceaux archivés, avec un « Remettre à sa place ».

### FI-20 — Libellés et entrées multiples (mineur, libellé)

**Observé** :
- bouton **« Fichiers »** = exports (PDF, MIDI, MP3) et dossier de rangement des exports,
  alors que le mot fait penser à la gestion des morceaux (capture 19) ;
- « **Rangement sur le disque…** » (menu du titre) = choisir où vont les exports : on lit
  « ranger mes morceaux » ;
- import / export de la bibliothèque : **trois endroits** (icônes de Mes morceaux,
  menu du titre, menu Fichiers), pas de nom commun (« sauvegarde », « bibliothèque ») ;
- texte de la bibliothèque vide (capture 02) : « Utilise « 💾 Enregistrer » dans la
  **carte Morceau** » : cette carte n'existe plus, le bouton s'appelle « Enregistrer » dans la barre.
**Attendu** : renommer « Fichiers » en « Exporter » (ou « Partager ») ; « Rangement… » en
« Dossier d'export… » ; texte vide à jour avec un bouton « Enregistrer ce morceau ».

### FI-21 — « Récents » = modifiés, pas ouverts (amélioration)

**Observé** : le menu du titre liste les 7 derniers morceaux **modifiés**. Ouvrir un
vieux morceau pour le jouer ne le remonte pas. Le morceau ouvert n'est pas épinglé en tête
(il apparaît à sa date, cochée).
**Attendu** : trier par dernière ouverture (ou proposer les deux), ouvert en premier.

### FI-22 — Tri limité (amélioration)

**Observé** : deux critères (Nom, Modifié) et un sens. Le bouton de sens affiche l'**état**
actuel (« Récents d'abord », « A → Z ») alors que l'info-bulle dit l'**action**
(« Inverser l'ordre : Anciens d'abord ») : on hésite. Le critère actif ne se distingue que par un
cadre clair (capture 21). Pas de tri par tonalité, tempo, nombre d'accords, date de création, dossier.
**Attendu** : en-têtes de colonnes cliquables avec flèche ▲▼ ; au moins Nom, Modifié, Créé,
Tonalité, Tempo.

### FI-23 — Détails d'affichage (mineur, défaut)

- Les compteurs « (n) » ne sont pas alignés : « Sans dossier (8) » est ~60 px plus à droite que
  « Rock (7) », car les autres en-têtes réservent la place des icônes de survol (capture 08).
- Liste déroulante de dossier de largeur fixe : « Chansons fran… », nom illisible (captures 17, 08).
- Les icônes crayon / corbeille de l'en-tête de dossier ne s'affichent qu'au survol :
  invisibles au clavier tant que l'on n'a pas tabulé jusqu'à elles, et au toucher.
- Le statut en haut (« Enregistré 6 janv. 202… ») est tronqué.

---

## Proposition d'ensemble

### Principe

Une fenêtre de type **explorateur** : un arbre à gauche, la liste à droite, une
recherche toujours visible. Même contenu au téléphone, mais en **pile de pages**.

### Croquis ordinateur (≥ 900 px, fenêtre large de 1000 à 1100 px)

```
┌ Mes morceaux ──────────────────────────────────────────── ✕ ┐
│ [🔍 Rechercher un morceau…            ]  [+ Dossier] [⋯]    │
├──────────────────┬──────────────────────────────────────────┤
│ ▸ Tous (69)      │ Jazz › Standards                 12 morc. │
│ ▸ Récents        │ Nom ▲        Tonalité  BPM  Mes.  Modifié │
│ ▾ Jazz (9)       │ Autumn Leaves   Gm     120   32   hier    │
│    ▸ Standards   │ Blue Bossa      Cm     140   16   2 déc.  │
│    ▸ Bossa       │ Misty           Eb      72   32   6 janv. │
│ ▸ Rock (7)       │ …                                        │
│ ▸ ÉCOLE 101 (7)  │                                           │
│ ▸ Sans dossier   │ ── 3 sélectionnés ── Déplacer · Exporter  │
│ ▸ Archives (3)   │    · Supprimer ─────────────────────────  │
└──────────────────┴──────────────────────────────────────────┘
```

- **Colonne gauche** : Tous / Récents / dossiers imbriqués (▸ ▾) / Sans dossier / Archives.
  Glisser pour réordonner à la main ; état déplié mémorisé ; compteur à droite.
- **Liste à droite** : le contenu du dossier choisi (ou de la recherche), en **lignes de
  32 px** avec colonnes triables (clic sur l'en-tête = tri, flèche = sens), choisies parmi :
  Nom, Tonalité, Tempo, Mesure, Mesures, Modifié, Créé, Dossier. Mémorisées.
- **Barre de recherche** collée en haut : filtre le nom, la tonalité et le dossier ;
  « 5 résultats dans 3 dossiers », avec le chemin affiché sous chaque résultat.
- **Fil d'Ariane** en tête de la liste (« Jazz › Standards ») : cliquable.
- **Barre d'actions** qui apparaît dès qu'une sélection existe.
- Le menu du titre garde les 5 derniers **ouverts**, avec le **dossier en petit** sous le nom.

### Gestes à prévoir

| Geste | Effet |
|---|---|
| Clic / Entrée sur une ligne | ouvre le morceau (fenêtre refermée) |
| Double-clic sur le nom ou F2 | renomme sur place |
| Ctrl+clic, Maj+clic, Ctrl+A, case à cocher | sélection multiple |
| Glisser une ou plusieurs lignes sur un dossier de l'arbre | déplace (avec toast « Annuler ») |
| Glisser un dossier sur un autre | l'imbrique ; sur la marge, il le réordonne |
| Maintenir Alt (ou Ctrl) pendant le glissé | copie au lieu de déplacer |
| Suppr | supprime (toast « Annuler », sans boîte de confirmation) |
| ↑ ↓ ← → | navigue dans la liste / l'arbre (← replie, → déplie) |
| Clic droit / « ⋯ » / appui long | menu complet : Ouvrir, Dupliquer, Renommer, Déplacer vers…, Exporter, Supprimer |
| Ctrl+Z / Ctrl+Y | annule / rétablit tout geste de rangement (déjà vrai pour la suppression et le déplacement) |
| Ctrl+F ou « / » | met le focus dans la recherche |
| Échap | efface la recherche, puis ferme |

### Téléphone (390 px, cibles de 44 px)

- **Page 1** : recherche, puis la liste des dossiers (une ligne de 44 px chacune, avec
  nombre de morceaux et flèche ›), puis « Sans dossier ».
- **Page 2** (dossier ouvert) : titre = nom du dossier, bouton ‹ Retour, lignes de morceaux
  à **deux niveaux** (nom ; « Am · 125 BPM · 12 mesures · hier »), **une seule action** : toucher ouvre.
- **Appui long** sur une ligne = passe en mode sélection (cases à cocher) ; barre du bas :
  Déplacer vers… (feuille avec l'arbre), Exporter, Supprimer.
- Glissé latéral d'une ligne : Supprimer (rouge) / Déplacer (bleu) avec toast Annuler.
- Le tri et « Nouveau dossier » dans un bouton « ⋯ » en haut à droite (ce qui règle FI-05).

### Données

Le stockage actuel est une **liste plate de noms de dossiers** et un champ « dossier »
(nom) par morceau. Pour les sous-dossiers, deux voies sûres : un **chemin** « Jazz/Standards »
(interdire « / » dans un nom, et migrer les noms existants qui en contiendraient),
ou un champ « parent ». Dans les deux cas, prévoir la migration silencieuse et la
compatibilité avec la synchro cloud (un dossier = un nom + horodatage).

### Ordre de réalisation conseillé

1. **Correctifs rapides** : FI-05 (rangée du téléphone), FI-06 (focus), FI-04 (ouvrir au clic),
   FI-07 (replis mémorisés), FI-14, FI-23, texte du FI-20.
2. **Recherche + en-tête collant + « Tout replier »** (FI-02, FI-07, FI-08) : gros gain, peu de risque.
3. **Sélection multiple + glisser-déposer + toast « Annuler »** (FI-03, FI-12, FI-15).
4. **Lignes enrichies + tri par colonnes** (FI-11, FI-22).
5. **Sous-dossiers + arbre à gauche** (FI-01, FI-17) : le plus gros chantier (données).
6. **Doublons** plus fins et import intelligent (FI-18, FI-19), « Récents » = ouverts (FI-21).

## Limites de l'essai

- Pas d'essai connecté : la synchro cloud des dossiers n'a pas été vue.
- « Rangement sur le disque… » (choix d'un dossier d'export) non essayé : ce n'est pas
  possible sans interface système ; seul le message « Aucun dossier choisi — les exports iront
  dans Téléchargements » a été lu.
- L'import a été simulé par le champ de fichier, pas par l'explorateur du système.
- Les 61 morceaux ont été fabriqués en imitant le format du stockage : leur contenu
  musical est synthétique (accords variés, 2 à 8 par partie). Le comportement d'ouverture
  a été vérifié sur trois d'entre eux (Rock around 2, Misty, Giant Steps).
- Au téléphone, le choix d'un dossier dans la liste déroulante native n'a pas été
  capturé (le sélecteur natif n'est pas photographiable).
- Pas de test de charge au-delà de 61 morceaux (ouverture de la fenêtre : ~0,7 s avec 61).
