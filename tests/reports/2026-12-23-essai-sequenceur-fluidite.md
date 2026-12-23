# Essai du séquenceur : fluidité et confort à l'usage répété (23/12/2026)

Essai neutre, sans lecture du code, des tests ni des rapports précédents. Chromium, vrais gestes de souris et de clavier, 1440 × 900 puis 1280 × 720, vue Piano surtout, vue Accord aussi. Morceau d'essai : Am F C G, 4/4, 120 BPM. « Constaté » = reproduit au moins deux fois ; « ressenti » = avis de musicien. Les habitudes des autres logiciels sont citées de mémoire, sans les avoir relancés.

Repères à 1440 × 900 (vue Piano) : une croche = 34 px, la première commence à x = 82 ; une ligne = 29 px. Croches comptées à partir de 1 dans chaque accord.

## En bref

1. **Le dessin est fluide, l'atterrissage ne l'est pas.** Pendant les gestes, l'image tient 60 par seconde. Mais une note déplacée ne se pose pas là où on la voit : l'appli regarde la case sous la souris, pas la position de la note. 5 px suffisent parfois à la décaler d'une croche, 29 px parfois à ne rien faire (EF-01). C'est, à mon avis, la première cause de l'impression « moins fluide que GarageBand ».
2. **Trop de gestes sont refusés** au lieu d'être arrangés : note trop près d'une autre, ronde montée d'un demi-ton avec quelques pixels de travers (EF-02, EF-03).
3. **Recopier est le point le plus lassant.** Coller le rythme sur trois accords oblige à viser la grille du haut, invisible en 1280 × 720 (EF-04) ; coller des notes les pose hors du temps (EF-05).
4. **Des pixels à viser** : le vrai bout d'une note la déplace au lieu de l'étirer (EF-06).
5. **Des réglages que l'appli pourrait retenir** : la longueur de la dernière note (EF-07), le groupe p · mf · f sans mode à allumer (EF-08).
6. **Un accroc mesuré** : tracer une note longue hors de l'accord fige l'écran environ 0,2 s au relâché (EF-09).
7. Beaucoup est déjà très bon : collage du rythme qui s'adapte à l'accord, modification pendant la lecture, annulation.

**Si on ne fait que trois choses** : EF-01 avec EF-02 (la note va où on la voit et se cale au bord), EF-04 (Maj + clic sur les noms d'accords), EF-07 (longueur retenue).

## Tâches, avec le nombre de gestes

| Tâche | 1re fois | 2e fois, plus vite | Ce qui lasse |
|---|---|---|---|
| a. Rythme sur Am (basse tenue, C4 et E4 sur les croches 1, 4-5, 7) | 10 : 6 clics, 2 glissés, 2 touches | 9 : 6 clics, 2 glissés, 1 touche (Maj + clic puis Suppr) | effacer d'abord les notes tenues ; refaire chaque longueur à la main |
| b. Corriger (une trop courte, une mal placée, une de trop, une trop forte) | 8 : 5 clics, 2 glissés, 1 touche | 8 | l'intensité prend 4 clics à elle seule (choisir, allumer, p, éteindre) |
| c. Recopier sur F, C, G | 8 clics, 5 900 px de trajet, 8 trajets de plus de 350 px | 5 clics, 3 500 px, 4 longs trajets (par la grille du haut) | va-et-vient entre les noms d'accords et les boutons à droite |
| d. Variante sur G (B3, C4, C#4, D4) | 5 clics | 5 clics | rien : très direct |
| e. Boucler Am + F et modifier pendant la lecture | 1 glissé et Espace pour lancer ; puis 2 clics, 1 touche, 2 glissés | non refait | rien : la lecture ne s'interrompt pas |

En b, mon script a visé une fois l'ancien emplacement du bouton d'intensité et a obtenu « f » au lieu d'éteindre le mode : voir EF-08. Le nombre de clics reste celui d'un geste réussi.

## Constats, du plus rentable au moins rentable

### EF-01 — Une note déplacée ne se pose pas là où on la voit (constaté, à chaque déplacement)
- **Étapes** : note C4 sur les croches 3 à 5 (x 150 à 252). La saisir à x = 182, glisser jusqu'à 187 (5 px), lâcher.
- **Attendu** : elle revient à sa place. **Constaté** : elle avance d'une croche entière.
- **Inverse** : la saisir à x = 186, glisser jusqu'à 215 (29 px, 85 % d'une croche) : elle ne bouge pas. 4 px vers la gauche depuis 186 : elle recule d'une croche.
- **Lecture** : c'est le passage de la souris d'une case à l'autre qui compte, donc l'endroit où l'on a saisi la note. Rien ne le montre à l'écran. En vertical, le comportement est sain (environ 16 px depuis le milieu de la ligne).
- **Ailleurs** : Ableton, Logic / GarageBand et Reaper calculent d'après le déplacement de la note, pas la case du pointeur.
- **Proposition** : arrondir la distance parcourue à la croche la plus proche (moins de 17 px = pas de décalage). Aucun bouton, aucune option.
- Captures : `08-tenue-5px.png`, `09-lachee-5px.png`.

### EF-02 — Une note longue refuse de monter si la main dévie un peu (constaté, fréquent)
- **Étapes** : A3 tenue sur tout Am, saisie à x = 216, glissée d'une ligne vers le haut avec 4 px de travers.
- **Attendu** : A#3. **Constaté** : « Déplacement impossible : la note sortirait de la mesure ou de l'accord ». Même refus à 22 px depuis x = 200, et avec trois notes choisies ensemble. À 14 px sans changer de case, cela passe.
- **Ailleurs** : dans un piano-roll, la note se cale ou dépasse, elle n'est pas refusée.
- **Proposition** : buter contre le bord de l'accord au lieu de refuser. EF-01 règle déjà les petites déviations. **Ne pas prendre** : une touche à tenir pour verrouiller la direction.
- Capture : `06-ronde-22px.png`.

### EF-03 — Poser sur une place occupée : refusé, ou découpé en morceaux (constaté, fréquent)
- **Déplacer** une note sur une autre : refus. L'étirer jusqu'à une autre : elle s'arrête contre elle (correct).
- **Tracer** par-dessus : E4 en croche 4, tracé des croches 2 à 6. L'aperçu montre une seule barre ; on obtient trois notes (2-3, 4, 5-6) à réparer ensuite.
- Le rouge du refus se voit mal sur les notes rouges de la 3e voix.
- **Ailleurs** : Ableton et Bitwig laissent la dernière note écrite remplacer ou raccourcir celle du dessous.
- **Proposition** : une règle unique, « la dernière note écrite gagne ». Ctrl+Z défait. **Ne pas prendre** : les notes superposées sur une même ligne (Logic, FL Studio), illisibles ici.
- Captures : `04-trace-par-dessus.png`, `05-refus-depot.png`.

### EF-04 — Recopier un rythme sur plusieurs accords demande trop de trajets (constaté, à chaque morceau)
- **Étapes** : copier le rythme de Am, clic sur le nom F puis Maj + clic sur G dans le séquenceur, coller. **Constaté** : seul G est choisi et reçoit le rythme.
- La même sélection marche dans la grille du haut (« Rythme collé sur 3 accords »), mais en 1280 × 720, vue Piano, le séquenceur la recouvre entièrement : il faut alors 8 clics.
- Avec un accord choisi, Ctrl+C puis Ctrl+V ne colle pas le rythme : cela **insère un nouvel accord** et décale la suite. Logique dans la grille, surprenant ici.
- **Ailleurs** : Maj + clic étend une sélection partout.
- **Proposition** : Maj + clic (et glisser) sur les noms d'accords du séquenceur choisit plusieurs accords, comme dans la grille. **Ne pas prendre** : un bouton « appliquer partout » de plus.
- Capture : `11-1280x720-grille-cachee.png`.

### EF-05 — Coller des notes les pose juste derrière les originales, hors du temps (constaté, fréquent)
- **Étapes** : lasso sur six notes de Am (croches 1, 4, 7), Ctrl+C, clic sur le nom F, Ctrl+V.
- **Attendu** : mêmes temps dans F. **Constaté** : collage à partir de la croche 8 de Am, donc croches 8, puis 3 et 6 de F ; l'accord F choisi est ignoré. Si F est occupé : « Collage impossible ».
- **Ailleurs** : Logic colle à la tête de lecture, Ableton au repère d'insertion ; FL Studio duplique en restant calé sur la mesure.
- **Proposition** : coller au **même temps** dans l'accord choisi ; si c'est celui d'origine, dans le suivant. Un deuxième Ctrl+V va à l'accord d'après.
- Capture : `02-coller-notes-decale.png`.

### EF-06 — Le vrai bout d'une note la déplace au lieu de l'étirer (constaté, fréquent)
- **Étapes** : note d'une croche affichée de x = 84 à 115. Tirer depuis 109 : elle s'étire. Tirer depuis 114,5, sur le bord visible : elle se déplace.
- La zone d'étirement fait 8 px et s'arrête 2 px **avant** le bord. À 116, on est déjà dans la case voisine et on crée une note.
- **Ailleurs** : la zone va jusqu'au bord, souvent un peu au-delà.
- **Proposition** : commencer la zone au bord et la faire déborder de 3 à 4 px dehors quand la case voisine est vide. Garder un milieu saisissable d'environ 13 px.

### EF-07 — La longueur de la dernière note n'est pas retenue (constaté, à chaque rythme)
- **Étapes** : tracer C4 sur 2 croches, puis cliquer en croche 4. **Constaté** : une croche.
- **Ailleurs** : FL Studio et Logic / GarageBand reprennent la dernière longueur : une fois la noire réglée, tout se fait au clic.
- **Proposition** : le clic simple reprend la longueur de la dernière note tracée ou étirée, coupée par la note suivante ou la fin de l'accord. À associer à EF-10, pour que la longueur se voie avant le clic. **Ne pas prendre** : un menu de valeurs de notes. Point à valider avec l'utilisateur : cela change une habitude.

### EF-08 — L'intensité est un mode, et son bouton se dérobe (constaté, à chaque nuance)
- Une note plus douce = 4 clics. Mode allumé, cliquer une note pour la choisir **change aussi sa force** (normal, fort, doux, normal).
- À l'allumage, le groupe p · mf · f apparaît et pousse le bouton de 108 px vers la gauche. Un second clic au même endroit tombe sur « f » : la note devient forte.
- Deux boutons portent alors le même nom, « mf ».
- **Ailleurs** : on choisit les notes, puis on règle leur force ; Ableton et Bitwig permettent aussi de le faire directement sur la note.
- **Proposition** : retirer le mode. Le groupe p · mf · f remplace le bouton, à place fixe, grisé sans note choisie. Deux clics au lieu de quatre, un bouton de moins. **Ne pas prendre** : la piste de barres d'intensité sous la grille, trop pour trois niveaux.

### EF-09 — L'écran se fige au relâché d'une note longue hors de l'accord (constaté, mesuré)
- Tracer D#4 sur 7 croches dans Am : blocage de 212 et 228 ms (deux passages), 282 à 303 ms sur un morceau de 12 accords. G3 sur 3 croches : 110 et 155 ms. Une note de l'accord : 50 à 75 ms.
- Le nombre d'éléments recréés suit la longueur : environ 1 170 par croche plus une fois, soit 9 345 pour 7 croches. La grille semble redessinée une fois par croche au lieu d'une fois par geste.
- Mesuré dans une machine virtuelle : sur un ordinateur récent, ce sera plus court, mais le rapport reste.
- **Proposition** : écrire toute la note, puis redessiner une seule fois.

### EF-10 — Rien ne montre où la note va tomber (constaté, à chaque geste)
- Survol d'une case vide : la ligne et sa touche s'éclairent, la case non. En déplaçant une note seule, aucune place d'arrivée n'est dessinée. En copiant plusieurs notes, elle l'est, en gris presque invisible.
- **Ailleurs** : dans beaucoup d'éditeurs, la note saute de pas en pas : on voit toujours le résultat.
- **Proposition** : une seule marque discrète, le contour de la note à sa place d'arrivée, au survol, au tracé et au déplacement. Garder le suivi au pixel. **Ne pas prendre** : une infobulle de position.
- Capture : `01-survol-case-vide.png`.

### EF-11 — Effacer n'a pas de geste direct à la souris (constaté, fréquent)
- Trois façons : clic puis Suppr ou Retour arrière ; clic droit puis « Supprimer la note » ; double-clic, qui ouvre **le même menu** que le clic droit. Le glissé avec le bouton droit n'efface rien, il laisse le menu ouvert.
- **Ailleurs** : double-clic = effacer dans Ableton et Reaper ; clic droit ou balayage dans FL Studio.
- **Proposition** : le double-clic sur une note l'efface ; le menu reste au clic droit. **Attention** : un double-clic dans le vide crée aujourd'hui une note puis ouvre son menu ; il ne devra pas la créer puis l'effacer. **Ne pas prendre** : une gomme, ni l'effacement au clic droit, qui ferait perdre le menu.

### EF-12 — En déplaçant plusieurs notes, une seule suit la souris (constaté)
- Six notes choisies, glissées d'une ligne : seule la note saisie bouge, les autres restent grisées à leur ancienne place. Le résultat est juste, on le découvre au relâché.
- **Proposition** : faire suivre toutes les notes choisies, comme pour l'étirement de plusieurs notes, qui le fait déjà.
- Capture : `03-deplacer-6-notes.png`.

### EF-13 — À l'ouverture de la vue Piano, les basses sont cachées (constaté, à chaque ouverture)
- Douze lignes visibles, F4 à F#3 : F3, E3 et C3 (basses de F et de C) sont dessous, sans aucun signe. C semble n'avoir qu'une note.
- La grille s'arrête à x = 1170 alors qu'elle peut aller jusqu'à 1406 (croches de 41 px) : un cinquième de cible en plus, gratuit.
- **Proposition** : montrer d'abord toutes les notes de la ligne, quitte à réduire un peu la hauteur des lignes ; remplir la largeur par défaut. **Ne pas prendre** : des boutons de zoom.
- Capture : `10-ouverture-vue-piano.png`.

### EF-14 — Pas de défilement automatique vers le bas ou le haut (constaté)
- Note A3 tenue au bas de la grille à y = 728, 735, 745 puis 780, plus d'une seconde chaque fois : la vue ne bouge pas. La molette pendant le glissé fonctionne, elle.
- **Proposition** : défiler doucement près du bord. Moins utile si EF-13 est fait.

### EF-15 — Suppr efface une note alors qu'un autre accord vient d'être choisi (constaté, rare)
- Choisir E4 dans Am, cliquer sur le nom F : F devient l'accord choisi, E4 reste choisie. Suppr efface E4.
- **Proposition** : choisir un accord par son nom désélectionne les notes. **Attention** à EF-05 : les notes copiées doivent rester dans le presse-papiers.

### EF-16 — Petits bruits visuels (constaté pour les faits, ressenti pour la gêne)
- Pendant et après une lecture, un cadre vert reste sur la case de la ligne survolée, même vide.
- La tête de lecture reste affichée après la courte écoute d'un accord.
- Une note hors de l'accord se trace en rouge (D4) ou en violet (D#4), puis devient vert-gris au relâché.
- Le lasso n'éclaire pas les notes prises avant le relâché.
- Sur une note longue, le survol encadre une seule croche, comme si la note était en morceaux.
- **Proposition** : retirer le cadre vert, tracer dans la couleur finale, éclairer les notes pendant le lasso, encadrer la note entière.

### EF-17 — Ctrl + molette défile au lieu de zoomer (constaté, gêne faible)
- Toute la ligne tient déjà dans la largeur : le zoom manque peu. **Proposition** : ne rien ajouter.

## Ce qui marche déjà bien, à ne pas toucher

- **Coller un rythme** : il s'adapte aux notes de chaque accord. Aucun des logiciels cités ne le fait aussi simplement.
- **Modifier pendant la lecture** : effacer, créer, déplacer sans coupure.
- Suivi au pixel pour créer et étirer, étirement de plusieurs notes, étirement par la gauche comme par la droite.
- Tracer vers la gauche ; tracer une note qui passe d'un accord au suivant quand la place est libre.
- Annulation : un Ctrl+Z par geste.
- Alt + glisser pour copier, flèches, Ctrl+A, Échap, Espace, Maj + clic, Maj + glisser (lasso).
- Plage orange : un glissé sur la règle ; un clic sur la règle boucle une mesure.
- Ligne et touche éclairées au survol, nom de la note écrit sur la barre.
- Curseurs : ↔ sur la zone d'étirement et la règle, croix sur une case vide.
- Fluidité pendant les gestes : 60 images par seconde au survol, au tracé, au déplacement, à la plage et pendant la lecture.

## Ce que je n'ai pas pu vérifier

- **Le son** : ni les retours sonores à la pose, ni l'effet d'une modification sur la boucle entendue.
- **Un vrai pavé tactile** : inertie et pincement (petits défilements simulés seulement, corrects en vertical).
- **La proposition de renommer l'accord** (« Am + D : renommer en Am(add11) ? ») : vue une fois par-dessus la grille du haut, pas reproduite ensuite. Ni sa fréquence ni sa durée ne sont établies.
- **Le passage d'une partie à l'autre** : seules les flèches entre deux lignes d'une même partie ont été essayées (elles marchent). Glisser une note vers une autre ligne n'a pas été essayé.
- **La lassitude réelle** : deux passages comptés ne remplacent pas une semaine d'usage.
- Autres navigateurs, écran tactile et téléphone.
