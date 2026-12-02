# Essai neutre des extractions (2 décembre 2026)

Testeur neutre : aucun code, test, document ni rapport lu. Appli pilotée par de vrais gestes (souris, clavier, toucher) dans Chromium, copie figée servie sur le port 8941, hors connexion. Les PDF ont été convertis en images et regardés ; les MIDI lus avec un petit analyseur (pistes, tempo, signature, notes, durées). Images dans `essai-extractions/`.

## Tableau récapitulatif

| N° | Gravité | Sujet |
|---|---|---|
| EX-01 | gênant | Exporter un morceau sans nom : l'export est perdu, il faut le relancer |
| EX-02 | amélioration | PDF de la grille : aucune taille réglable (hauteur, largeur, page) |
| EX-03 | gênant | PDF d'un long morceau : tout est réduit pour tenir sur une page, texte minuscule |
| EX-04 | mineur | Les diagrammes sautent en bloc à la page suivante (45 % de la page 1 vide) |
| EX-05 | amélioration | Hauteur des cases figée : à 2 mesures par ligne ce sont des rubans plats |
| EX-06 | amélioration | Dernière ligne déséquilibrée (6 + 2, 5 + 3) |
| EX-07 | mineur | Les PDF sont des images JPEG : texte non sélectionnable |
| EX-08 | gênant | Répétition ×N : absente du PDF de la grille et du MIDI |
| EX-09 | gênant | MIDI : impossible d'exporter une partie choisie, la plage orange ou la sélection |
| EX-10 | gênant | MIDI en x/8 (6/8, 7/8, 9/8, 12/8) : chaque accord occupe deux mesures dans le logiciel de musique |
| EX-11 | mineur | MIDI : pas de tonalité, « Vitesse » % ignorée, notes à 99,6 % de la mesure, nom de piste coupé |
| EX-12 | mineur | PDF : le bémol chevauche les lettres voisines ; « ♭ » et « b » mélangés |
| EX-13 | mineur | Partie sans nom : « Section » à l'écran, « Partie 1 » dans les exports |
| EX-14 | mineur | Nom de fichier : heure à la minute, rien sur les options |
| EX-15 | mineur (hors extraction) | Menu « Swing » : les lignes se chevauchent |
| EX-16 | à vérifier | Un simple clic sur le « + » d'une partie vide n'ouvre rien |
| EX-17 | gênant | Le PDF ignore le zoom de la grille (Ctrl + molette) pourtant enregistré avec le morceau |
| EX-18 | gênant | Paroles : le texte exporté et le texte copié perdent les accords posés sur les syllabes |
| EX-19 | mineur | PDF des paroles : ni titre, ni tonalité, ni tempo ; pastille « × 1 » grisée parasite |
| EX-20 | mineur | Bandeau « Texte exporté / copié » : reste affiché et décale la page |
| EX-21 | mineur | Export d'un morceau vide : PDF et MIDI vides, sans avertissement |
| EX-22 | à vérifier | MP3 : « Échec de l'export MP3 » en moins de 2 s, sans cause |
| EX-23 | mineur | PDF de la structure : les parties « pas dans la structure » sont absentes sans le dire |

Comptage : bloquant 0, gênant 7, mineur 11, amélioration 3, à vérifier 2 (23 constats ; le non-constat ci-dessous n'est pas compté).

**Non-constat** : un titre avec accent, emoji ou idéogramme donne chez mon outil un fichier nommé `download`. C'est l'outil (Playwright) : un lien témoin fabriqué par moi donne le même résultat. Le nom que l'appli demande est bon (« HarmoHub - Étude n°1 … - Accords - … .pdf », le « / » devenant « _ »), relevé dans l'attribut de téléchargement. Je ne peux donc pas dire comment un vrai navigateur nomme le fichier ; rien n'indique un défaut.

## Où se trouvent les exports

- **Fichiers** (barre du haut) : Choisir un dossier de rangement, Export intégral du morceau (cases : sauvegarde JSON, grille PDF, structure PDF, MIDI ; paroles JSON et MP3 décochés), Exporter en PDF, Exporter en MIDI, Exporter en MP3, Importer un MIDI.
- **Menu du nom du morceau** → Exporter… → Ce morceau / Toute la bibliothèque (JSON).
- **Structure** → Aperçu / PDF (aperçu avant impression).
- **Paroles** : trois boutons d'icône à droite : texte (.txt), copier dans le presse-papiers, PDF ; plus « Options » (taille du texte, enchaîner les accords : rien sur l'export).
- Téléphone (390 × 844, toucher) : bouton « Fichier » en bas, mêmes menus et mêmes dialogues.
- Messages vus : « Génération du PDF… », « PDF exporté → dossier Téléchargements », « MIDI exporté → … », « Texte exporté → … », « Texte copié dans le presse-papiers. ».

## Ce qui marche bien

- PDF de la grille propre et lisible pour un morceau court ou moyen : titre, tonalité, mesure, tempo, parties, degrés, position d'accord, diagrammes de piano dédoublonnés (`pdf-grille-moyen-p1.png`).
- Accords à barre oblique (Dm/F), extensions, 6/8, noms de parties très longs ou avec guillemets : bien rendus.
- Le dialogue PDF retient les derniers réglages. PDF de 60 accords en environ 7 s, sans blocage.
- MIDI : tempo, signature, marqueurs de parties, nom de piste, instrument (programme), swing et rythmes du séquenceur écrits dans les notes, basse des accords à barre oblique respectée, « un fichier par partie » possible.
- PDF de la structure : aperçu avant impression (format, orientation, colonnes, zoom, contenu à cocher) très abouti : c'est le bon modèle.
- JSON : indenté, relisible, complet pour le morceau (accords, basse, rythme, intensité, structure avec répétitions, zooms, tonalité, tempo, instrument).
- Téléphone : mêmes PDF et MIDI qu'à l'ordinateur ; dialogues bien adaptés au pouce.

---

## EX-01 — Exporter un morceau sans nom : l'export est perdu (gênant)

Étapes : nouveau morceau, 2 accords, Fichiers → Exporter en PDF → Exporter.
Observé : la fenêtre se ferme et le titre devient un champ « Nom du morceau… » (`nom-demande-a-lexport.png`). Après le nom et Entrée, le morceau est enregistré mais **aucun PDF n'est produit** ; il faut tout refaire. Vu à chaque essai, au téléphone aussi.
Attendu : demander le nom puis poursuivre l'export, ou le dire.
Non testé : même cas pour le MIDI (je nommais d'abord).

## EX-02 — Pas de taille réglable dans le PDF de la grille (amélioration, demande de l'utilisateur)

Le dialogue (`dialogue-pdf-grille.png`) ne propose que : Position d'accord, Diagrammes des accords, Mesures par ligne (2, 3, 4, 5, 6, 8). Ni hauteur de case, ni largeur, ni page, ni orientation, ni marges. Une case fait environ 26 pt de haut sur A4 : l'utilisateur a raison, elle est petite en hauteur.

## EX-03 — Long morceau : réduction à une page, texte minuscule (gênant)

8 parties, 60 accords :
- 4 mesures par ligne : une page, réduite à 64 %, et seulement 65 % de la largeur utilisée (`pdf-grille-long-4-par-ligne-reduit.png`).
- 2 par ligne : réduite à 37 %, un tiers de la largeur de page, illisible une fois imprimée (`pdf-grille-long-2-par-ligne-minuscule.png`).
- 8 par ligne : une page, lisible (`pdf-grille-long-8-par-ligne.png`).
Attendu : couper en plusieurs pages à taille constante (comme le fait le PDF de la structure) plutôt que réduire ; ou proposer le choix.

## EX-04 — Les diagrammes sautent à la page suivante (mineur)

Morceau de 18 accords : la page 1 s'arrête à la moitié et tout le bloc « Voicings » passe en page 2 (`pdf-grille-moyen-p1.png`, `pdf-grille-moyen-p2-voicings.png`). Attendu : commencer sous la grille, couper par rangées.

## EX-05 — Hauteur des cases figée (amélioration)

En baissant les mesures par ligne, les cases s'élargissent mais gardent la même hauteur (`pdf-grille-options-2-3-5-6-8.png`, 4e page).

## EX-06 — Dernière ligne déséquilibrée (amélioration)

8 mesures donnent 6 + 2 à 6 par ligne, 5 + 3 à 5, 3 + 3 + 2 à 3 (même image). Attendu (option) : 4 + 4.

## EX-07 — PDF = images JPEG (mineur)

Chaque page est une image JPEG (212 points par pouce) : `pdftotext` ne trouve rien, on ne sélectionne ni ne cherche un accord. Vrai aussi pour la structure et les paroles.

## EX-08 — Répétition ×N absente du PDF de la grille et du MIDI (gênant, à confirmer)

Partie « Couplet » → « … » → Répéter ×2 (pastille ×2 dans la grille).
- Vue Structure et PDF de la structure : « Couplet ×2 », 16 mesures. Correct.
- PDF de la grille : « Couplet — 4 mesures », aucun ×2.
- MIDI : 8 accords sur 32 temps, la répétition n'est pas jouée. Le compteur de lecture reste à « 1 / 8 ».
Attendu : au moins une option « suivre la structure » pour le MIDI.

## EX-09 — MIDI : pas d'export partiel choisi (gênant, demande de l'utilisateur)

Ce que propose l'export (`dialogue-midi.png`) : « Un seul fichier » ou « Un fichier par partie » (chacune sur sa timeline).
- Avec une plage orange (mesures 2 à 4, `dialogue-midi-avec-plage-orange.png`) : fenêtre identique, fichier = tout le morceau (48 notes, 48 temps).
- Avec un accord sélectionné : idem.
- « Un fichier par partie » produit toutes les parties d'un coup ; on ne peut pas n'en demander qu'une.

## EX-10 — MIDI en x/8 : un accord occupe deux mesures (gênant)

Mesuré (un accord par mesure, 120 BPM, 480 ticks par noire) :

| Signature | Ticks par accord | Ticks d'une vraie mesure |
|---|---|---|
| 3/4 | 1440 | 1440 |
| 4/4 | 1920 | 1920 |
| 5/4 | 2400 | 2400 |
| 6/8 | 2880 | 1440 |
| 7/8 | 3360 | 1680 |
| 12/8 | 5760 | 2880 |

La signature écrite est 6/8, mais l'accord dure 6 noires : dans GarageBand, chaque accord s'étale sur deux mesures de 6/8. La durée en secondes est la même que dans l'appli (la vue Structure compte 12 s pour 4 mesures de 6/8 à 120 BPM : l'appli prend le BPM comme valeur de la croche). Soit écrire 240 ticks par croche, soit changer la convention ; je ne sais pas laquelle l'utilisateur veut. L'écart fichier ↔ signature est certain.

## EX-11 — MIDI : détails (mineur)

- Pas d'évènement de tonalité (ré mineur non écrit).
- La « Vitesse » (50 à 200 %) n'est pas appliquée : 90 BPM à 150 % exporte 90 BPM (`tempo-vitesse.png`). Probablement voulu.
- Chaque accord dure 99,6 % de sa mesure (1912 ticks sur 1920).
- Nom de piste « Cordes synthe » (coupé ; l'appli dit « Cordes synth. »).
- Vélocité 102 pour les accords plaqués ; avec rythmes, vélocités variées (61 à 89), swing ternaire bien écrit (note à 0,667 temps). Un seul canal.

## EX-12 — Bémol du PDF (mineur)

« G♭m7b5 », « B♭13 » (`pdf-grille-zoom-bemol.png`) : le ♭ est collé et chevauche G et m. Le même nom mélange ♭ (symbole) et « b » (lettre).

## EX-13 — Partie sans nom (mineur)

Champ « Section » (grisé) dans la grille ; « Partie 1 » dans la barre du bas, le PDF et le MIDI.

## EX-14 — Noms de fichiers (mineur)

`HarmoHub - <titre> - Accords - 2026-12-02 0952.pdf` ; `… - MIDI - …mid` ; `… - MIDI Intro - …mid` ; `… - Structure - …pdf` ; `… - Paroles - …pdf` ; `… - Texte - …txt` ; `… - Morceau - …json` ; `HarmoHub - Bibliotheque - …json`. Les caractères interdits deviennent « _ ». Défauts : l'heure s'arrête à la minute (deux exports dans la minute portent le même nom), rien ne dit « 8 par ligne » ni « sans diagrammes », « Bibliotheque » sans accent.

## EX-15 — Menu Swing (mineur, hors extraction)

Les trois entrées (Droit, Shuffle léger, Ternaire) se chevauchent à 1400 × 900 (`menu-swing-chevauchement.png`).

## EX-16 — Un clic sur le « + » ne suffit pas (à vérifier)

Sur une partie vide, un clic simple sur « + » ne montre pas la fenêtre « Ajouter à Partie 1 » (6 essais, même après 3 s) ; le double-clic l'ouvre. Défaut ou effet de mon outil : je ne sais pas.

## EX-17 — Le PDF ignore le zoom de la grille (gênant, lié à la demande de l'utilisateur)

Étapes : grille à l'écran, Ctrl + molette : les cases grandissent (2 par ligne, très hautes, `grille-zoomee-ctrl-molette.png`). Exporter en PDF.
Observé : le PDF est identique à celui d'une grille non zoomée (`pdf-ignore-le-zoom-de-la-grille.png`). Pourtant le fichier JSON du morceau contient des réglages de zoom X et Y de la grille, de densité et de largeur : la taille choisie est donc retenue, mais pas utilisée à l'export.
Attendu : le PDF reprend la taille de l'écran, ou au moins propose « comme à l'écran ». C'est le chemin le plus court vers la demande « personnaliser en hauteur et en largeur ».

## EX-18 — Paroles : texte et copie perdent les accords (gênant)

Étapes : onglet Paroles, taper deux lignes, poser C sur « Ceci » et Am sur « premier » (mode Syllabe), puis bouton texte (.txt) et bouton copier.
Observé : le .txt et le presse-papiers donnent « Accords : C, Am, F, G7 » puis les paroles seules ; la place des accords est perdue. Le PDF des paroles, lui, garde C et Am au-dessus des bons mots (`pdf-paroles-avec-accords.png`).
Attendu : texte avec accords au-dessus des mots (format « accords sur ligne »), ou option.

## EX-19 — PDF des paroles pauvre en en-tête (mineur)

Pas de titre du morceau, de tonalité ni de tempo ; seulement les cartes « COUPLET / 4 mesures | × 1 » (le « × 1 » grisé est du bruit). Page presque vide en dessous. Le .txt, lui, commence par le titre.

## EX-20 — Bandeau d'export des paroles (mineur)

« Texte exporté → dossier Téléchargements » / « Texte copié… » s'affiche en haut de la page, décale tout vers le bas de 56 px et ne s'est pas effacé en plus de 20 s (croix pour fermer). Les autres messages d'export sont des toasts qui disparaissent.

## EX-21 — Export d'un morceau vide (mineur)

Morceau sans accord : le PDF sort avec le titre et « — », le MIDI avec une piste sans note, et le message dit « exporté ». Attendu : prévenir ou refuser.

## EX-22 — MP3 : échec sans cause (à vérifier)

Fichiers → Exporter en MP3 : « Échec de l'export MP3 » en moins de 2 s (`mp3-echec.png`). Mon environnement bloque le réseau (les sons de piano sont probablement chargés en ligne), donc je ne peux pas dire si c'est un défaut de l'appli. Le message ne dit pas pourquoi ni quoi faire.

## EX-23 — PDF de la structure : parties absentes (mineur)

Quand une partie n'est pas dans la structure (« Pas dans la structure : Refrain » dans la vue Structure), le PDF de la structure ne la montre pas, sans le dire ; le JSON non plus (liste `structure` sans elle). Attendu : une ligne en bas du PDF, ou une case « inclure les parties hors structure ».

## Non testé

Export intégral (la fenêtre a été vue, pas lancée), « Un fichier par partie » dans un vrai navigateur (plusieurs téléchargements : Chrome peut demander l'autorisation), import MIDI, MP3 réussi, noms de fichiers avec accents dans un vrai navigateur, tablette.

---

## Propositions

### 1. Taille de la grille personnalisable (PDF)

Principe : remplacer le petit dialogue actuel par la fenêtre « Aperçu avant impression » que la Structure possède déjà (format, orientation, zoom, aperçu en direct), avec un groupe « Grille » en plus.

| Option | Valeurs | Défaut |
|---|---|---|
| Hauteur des cases | Compacte 70 %, Normale 100 %, Aérée 140 %, Très aérée 200 %, ou curseur 50 à 250 % | « Comme à l'écran » (reprend le zoom Y de la grille) |
| Largeur / mesures par ligne | 1 à 8 ; case « répartir également » (4 + 4 plutôt que 6 + 2) | 4, répartition égale cochée |
| Largeur de la page | « Remplir la largeur » ou « taille fixe » | Remplir |
| Pages | « Couper en pages (taille conservée) » ou « Tout sur une page (réduit) » | Couper en pages |
| Format et orientation | A4 / Lettre, portrait / paysage | A4 portrait |
| Diagrammes | cocher ; « sous la grille » ou « sur une autre page » ; couper par rangées | cochés, sous la grille |
| Contenu | position d'accord, degrés, ×N des parties, numéros de mesure | tout coché |

Où : bouton « Aperçu / PDF » du menu Fichiers (comme en Structure), l'aperçu montrant tout de suite l'effet. Retenir le réglage avec le morceau (le fichier garde déjà « grilleLargeur » et des zooms). Le plus économique pour une première version : seulement « Hauteur des cases » (4 valeurs) et « Couper en pages », avec « Comme à l'écran » par défaut (EX-17).

### 2. MIDI d'une partie du morceau seulement

Remplacer « Un seul fichier / Un fichier par partie » par une fenêtre « Que faut-il exporter ? » :

| Choix | Détail | Défaut |
|---|---|---|
| Tout le morceau | | oui si rien n'est choisi |
| Une ou plusieurs parties | liste cochable des parties (Intro, Couplet…) | |
| La plage à boucler | grisée sans plage orange ; texte « mesures 2 à 4 » | pré-choisie quand une plage existe |
| La sélection | grisée sans sélection ; « 2 accords » | pré-choisie quand une sélection existe |

Options en dessous : « Suivre la structure et les répétitions ×N » (coché si la structure est arrangée), « Commencer à la mesure 1 » (coché ; décoché = garde la position d'origine, utile pour recoller dans un DAW), « Un fichier par partie » (le choix actuel, conservé). Le fichier prend le nom du choix (« … - MIDI mes 2-4 - … », « … - MIDI Couplet - … »). Raccourcis : clic droit sur la plage orange → « Exporter cette plage en MIDI » ; menu « … » d'une partie → « Exporter cette partie en MIDI ». Corriger au passage l'écart x/8 (EX-10) et ajouter la tonalité (EX-11).
