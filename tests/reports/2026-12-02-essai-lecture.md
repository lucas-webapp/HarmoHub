# Essai neutre — lancer la lecture d'où l'on veut, et la barre orange

Date : 02/12/2026. Testeur neutre : aucun code, aucun test, aucun rapport lu. Appli servie sur `localhost:8941` (copie figée), Chromium, ordinateur 1440 x 900 (souris, clavier) et téléphone 390 x 844 (toucher).
Morceau d'essai fabriqué par l'interface : 3 parties x 8 accords, 24 mesures de 4 temps, 120 BPM (une mesure = 2 s). Ce qui « sonne » est lu par la surbrillance de lecture, le compteur de mesure du bas et le nombre de sons démarrés (sonde passive). Captures : `tests/reports/essai-lecture/`.

Légende : M1 à M24 = mesures du morceau. « Plage » = la barre orange. « Anneau » = le bouton de boucle à droite de Stop.

## Ce qui marche bien (court)

- Case sélectionnée + bouton Lecture + boucle éteinte : ça joue à partir de la case jusqu'à la fin du morceau, puis ça s'arrête. Le compteur suit.
- Tracer la plage : les bords s'accrochent aux mesures entières, quel que soit l'endroit du numéro touché et le sens du glissé ; elle traverse les lignes et les parties ; la grille défile toute seule en bordure.
- Plage + boucle éteinte : la plage est jouée une fois, puis arrêt. Plage + boucle : elle boucle, sans refaire de décompte à chaque tour.
- « Boucler » dans la barre de la sélection multiple (Maj + clic) : fait exactement ce qu'on attend (plage = la sélection, boucle allumée).
- Espace avec le focus sur un bouton, un menu ou le tempo : ne se déclenche pas deux fois.
- Les info-bulles de Lecture et de l'anneau changent selon l'état (« Lire la plage tracée en boucle… »).

## Tableau récapitulatif

| N° | Gravité | Type | En une phrase |
|---|---|---|---|
| LE-01 | gênant | bug | Espace tout de suite après un clic sur une case ne lance rien (≈ 2 s) |
| LE-02 | bloquant | bug | Boucle allumée : Lecture ignore la case choisie et repart de M1 |
| LE-03 | bloquant | bug | Plage tracée : Lecture ignore la case choisie, même dedans |
| LE-04 | gênant | défaut | Cliquer un numéro de mesure ne « lance pas d'ici » : crée une plage d'une mesure et allume la boucle |
| LE-05 | gênant | amélioration | « D'ici jusqu'à la fin » existe sans le dire ; rien ne l'annonce |
| LE-06 | gênant | défaut | Effacer la plage : seul geste = cliquer dessus, sans indice ; la boucle reste allumée ; pendant la lecture, retour à M1 |
| LE-07 | gênant | défaut | La plage ne se déplace pas : la glisser la retrace |
| LE-08 | gênant | défaut | Zone de saisie de la règle : 16 px (13 px au téléphone) |
| LE-09 | gênant | défaut | La frise du bas ne réagit à rien (ni clic, ni glissé) |
| LE-10 | gênant | incohérence | Lecture pendant la lecture = redémarre à M1 ; Espace = arrête et revient à la case ; pas de pause |
| LE-11 | mineur | défaut | Flèches pendant la lecture : arrêtent la lecture sans rien dire |
| LE-12 | mineur | défaut | Supprimer un accord avant / dans la plage : la plage reste sur les mêmes rangs et glisse sur d'autres accords |
| LE-13 | mineur | défaut | Retracer / étirer pendant la lecture : saut au début de la plage avec un petit trou |
| LE-14 | mineur | accessibilité | Aucune icône « pause » ; le bouton Lecture n'annonce pas son état |
| LE-15 | mineur | défaut | Compteur « Mesure » trompeur (reste à 1 avec une plage ; reste à 24 après la fin) |
| LE-16 | mineur | défaut | Cliquer l'anneau désélectionne la case choisie |
| LE-17 | mineur | défaut | Plage au tracé : numéros illisibles sous l'orange vif |
| LE-18 | mineur | hors sujet | Téléphone : les boutons flottants recouvrent l'en-tête de la 3e partie |
| LE-19 | amélioration | découvrabilité | La règle n'a ni info-bulle ni survol : rien ne dit qu'on peut la toucher |

Total : 19 constats — 2 bloquants, 8 gênants, 8 mineurs, 1 amélioration. La proposition d'ensemble est à la fin.

---

## LE-01 — Espace juste après un clic sur une case ne lance rien (gênant, bug)

Étapes : morceau chargé, décompte coupé. Cliquer la case « C » de la partie 2 (M11). Appuyer sur Espace moins de 2 s plus tard.
Observé : rien ne démarre (aucune case allumée, aucun son). Il faut appuyer une 2e fois. Mesuré : Espace à 0,3 s, 1,0 s, 1,8 s = rien ; à 2,2 s et 3 s = ça démarre. La fenêtre correspond à la durée du son d'aperçu de la case.
Attendu : Espace lance la lecture à partir de la case, comme le bouton Lecture, qui lui démarre bien même 0,3 s après le clic.
Vérifié 4 fois (souris ailleurs, flèche avant, etc.). Capture : `14-sequenceur-ouvert-arret.png` (état de départ du séquenceur), le défaut lui-même ne se voit pas à l'écran, il se mesure.

## LE-02 — Boucle allumée : Lecture ignore la case choisie (bloquant, bug)

C'est le cœur du retour de l'utilisateur.
Étapes : allumer l'anneau (ou clic droit sur Lecture), cliquer la case M22 (le compteur affiche « 22 / 24 »), cliquer Lecture.
Observé : le compteur saute à 1 et la lecture démarre à M1. Idem avec M11. Sans la boucle, la même séquence démarre bien à M22.
Attendu : démarrer à M22, puis revenir à M1 à la fin (boucle du morceau entier). Le compteur et le point de départ doivent dire la même chose.
Conséquence : pour « jouer d'ici », l'utilisateur est obligé d'éteindre la boucle ou de tracer la plage orange.
Vérifié 2 fois.

## LE-03 — Plage tracée : Lecture ignore la case choisie (bloquant, bug)

Étapes : tracer la plage M10-M12 (boucle allumée automatiquement). Cliquer la case M11 (dans la plage), ou M18 (hors plage). Lecture.
Observé : départ à M10 dans les deux cas. Le compteur affiche d'abord 11 (ou 18), puis saute à 10 au démarrage.
Attendu : dans la plage, démarrer à M11 puis revenir à M10 à la fin de la plage (comportement des logiciels de musique). Hors plage : démarrer à la case, ou au minimum ne pas annoncer 18 puis jouer 10.
Vérifié 2 fois.

## LE-04 — Cliquer un numéro de mesure : plage d'une mesure + boucle (gênant, défaut)

Étapes : cliquer le « 3 » de la 2e partie (M11), sans glisser.
Observé : une plage orange d'une mesure apparaît, la boucle s'allume, le bouton Lecture devient brun-orange. Aucun message. Le compteur reste à « 1 / 24 ». Lecture joue M11 en boucle, indéfiniment.
Attendu : un musicien qui clique un numéro de mesure s'attend à « placer la tête de lecture ici » (jouer d'ici). Une plage d'une mesure en boucle est un cas utile, mais pas celui d'un simple clic.
Capture : `01-clic-numero-mesure-cree-bande.png`.

## LE-05 — « D'ici jusqu'à la fin » : existe sans le dire (gênant, amélioration)

Ce qui existe : case sélectionnée + Lecture, boucle éteinte (LE-02 à part). Mais :
- rien ne l'indique : le clic droit sur une case propose Copier, Insérer, Modifier, Octave, Séquenceur, Intensité, Supprimer, aucun « Lire d'ici » (capture `05-menu-clic-droit-case.png`) ;
- avec plusieurs cases choisies (Maj + clic), la lecture ne s'arrête pas à la sélection : elle part de la première et continue jusqu'à la fin du morceau (M10 à M24 observé). La seule façon de n'en jouer que ces cases est le bouton « Boucler » de la barre de sélection ;
- le double-clic sur une case ouvre le renommage de l'accord (capture `06-double-clic-edition-nom.png`), pas la lecture.
Attendu : un geste unique et annoncé pour « lire d'ici ».

## LE-06 — Effacer la plage (gênant, défaut)

Observé : le seul moyen trouvé est de cliquer sur la plage elle-même (curseur « main », aucune info-bulle). Échap ne fait rien. Double-clic : rien de plus. Clic droit : le menu de la grille (« Ajouter une section »), rien sur la plage (capture `07-clic-droit-sur-bande-menu-de-grille.png`). Une fois la plage effacée, la boucle reste allumée sur « tout le morceau » : il faut un 2e geste pour l'éteindre.
Pendant la lecture, effacer la plage fait repartir la lecture à M1 au lieu de continuer là où l'on est.
Attendu : un geste annoncé (info-bulle « Cliquer pour effacer »), un petit « x » ou Échap ; la lecture continue sans à-coup.

## LE-07 — La plage ne se déplace pas (gênant, défaut)

Étapes : plage M10-M12. Prendre la barre par le milieu (zone entre les deux poignées) et la glisser d'une mesure vers la droite.
Observé : la plage est redessinée à partir de la mesure touchée (M10-M11 ou M11-M12 selon l'endroit) : l'ancienne est perdue. Un simple clic sur le milieu l'efface (LE-06). Pas de geste « déplacer ».
Poignées : elles marchent (étirer et réduire par les deux bouts), mais elles ne dépassent pas la fin de la ligne en horizontal : il faut descendre sur la ligne suivante pour étirer.
Attendu : glisser le milieu = déplacer la plage entière, en gardant sa longueur.

## LE-08 — Zone de saisie de la règle trop étroite (gênant, défaut)

Mesuré : la règle fait 16 px de haut (barre de 13 px). Poignées : 41 px de large, de 6 px avant le bord à 35 px dedans ; sur une plage d'une mesure (110 px) les deux poignées se recouvrent presque (28 px de milieu). Au téléphone (toucher), la barre fait 13 px de haut : les appuis à 8 px au-dessus ou 12 px au-dessous du numéro ne font rien. Aucune poignée visible au téléphone. Un doigt couvre 40 px.
Attendu : zone de saisie d'au moins 28 px à la souris et 44 px au doigt (comme les autres boutons), sans grossir la règle visible.
Capture : `11-telephone-bande-minuscule.png`.

## LE-09 — La frise du bas ne réagit à rien (gênant, défaut)

Étapes : clic sur la partie 2 de la frise (en bas), à l'arrêt puis pendant la lecture ; glisser la tête verte pendant la lecture.
Observé : rien, ni déplacement ni message. La frise est l'endroit le plus naturel pour « aller à tel endroit » (comme dans un lecteur).
Attendu : clic = placer le départ (ou sauter pendant la lecture) ; glisser la tête = parcourir.

## LE-10 — Lecture / Espace / Stop : trois comportements différents (gênant, incohérence)

Mesuré :
- Lecture cliqué pendant la lecture : arrête et redémarre à M1, même avec une case choisie à M11 ;
- Espace pendant la lecture : arrête et revient à la case de départ (compteur 11), la sélection est gardée ; l'Espace suivant repart de là ;
- Stop : arrête, remet le compteur à 1 et efface la sélection. Lecture repart donc de M1 ;
- il n'y a pas de pause (on ne peut pas reprendre là où l'on s'est arrêté).
Attendu : au minimum, Lecture pendant la lecture = pause (reprise au même endroit) ou même effet que Espace. Capture : `13-lecture-bouton-sans-icone-pause.png`.

## LE-11 — Flèches pendant la lecture (mineur, défaut)

Observé : → pendant la lecture arrête la lecture (sans message), déplace la sélection d'une case et joue l'accord en aperçu. Les flèches suivantes ne font que déplacer la sélection.
Attendu : soit la lecture continue (les flèches ne servent qu'à l'édition), soit l'arrêt est annoncé.

## LE-12 — Modifier la grille sous la plage (mineur, défaut)

Étapes : plage M10-M12 (F C G). Supprimer l'accord Am de la partie 2 (avant la plage), ou un accord dans la plage.
Observé : la plage reste sur les mêmes rangs et recouvre maintenant C G Am (ou F G Am) : elle a glissé sur d'autres accords, sans message. Ajouter un accord à la fin d'une partie, copier-coller en fin de partie : la plage ne bouge pas, c'est bon. Renommer, transposer : bon. Ctrl+Z après le tracé : ne défait pas la plage.
Attendu : suivre les accords, ou s'effacer en le disant (toast).
Capture : `08-suppression-accord-la-bande-glisse.png`. Vérifié 2 fois (suppression avant, suppression dedans).

## LE-13 — Retracer ou étirer pendant la lecture (mineur, défaut)

Observé : tracer une plage pendant la lecture saute tout de suite à son début (M3 depuis M5 ; M10 depuis M2) : c'est logique. Mais étirer le bout droit d'une plage en cours de lecture (M12 à M14) fait redémarrer à M10 avec un trou d'environ 0,2 s ; effacer la plage fait repartir à M1 (LE-06).
Attendu : étirer une poignée ne coupe pas la lecture.

## LE-14 — Pas d'icône pause, état du bouton muet (mineur, accessibilité)

Observé : pendant la lecture, le bouton Lecture garde son triangle, son nom accessible « Lecture » et `aria-pressed = false` (il devient `true` seulement quand la boucle est allumée : il annonce la boucle, pas la lecture). Seule la case allumée et le compteur montrent que ça joue. Pendant le décompte, seul le panneau de gauche affiche « Décompte 3 / 4 » (capture `12-decompte.png`) ; piano et guitare fermés : aucun retour visuel, seulement 4 clics.

## LE-15 — Compteur « Mesure » trompeur (mineur, défaut)

Observé : plage tracée sans avoir lancé : le compteur reste « 1 / 24 », la lecture démarrera à 10. Clic sur une case hors plage : « 18 / 24 » puis saut à 10 (LE-03). Après la fin du morceau : « 24 / 24 », puis Espace repart à 1.

## LE-16 — Cliquer l'anneau désélectionne la case (mineur, défaut)

Étapes : cliquer la case M22, cliquer l'anneau de boucle. La case n'est plus sélectionnée (le compteur reste à 22 mais Lecture démarre à 1). À l'inverse, Lecture ne désélectionne pas. Il faut choisir la boucle avant la case.

## LE-17 — Numéros illisibles sous l'orange (mineur, défaut)

Pendant le tracé, la plage est d'un orange vif qui cache les numéros de mesure (capture `03-trace-sur-trois-parties-pendant-le-geste.png`) ; au repos elle est sombre et lisible (`04-bande-apres-trace.png`). La plage couvre la ligne même des numéros : on ne voit plus quelle mesure on touche pendant qu'on la trace.

## LE-18 — Téléphone : boutons flottants sur l'en-tête de la 3e partie (mineur, hors sujet)

Capture `10-telephone-depart.png` : piano, guitare et « Fichier » se posent sur « Section » et « + Accord » de la 3e partie.

## LE-19 — La règle ne se laisse pas découvrir (amélioration)

Survol d'un numéro de mesure : curseur « main », mais aucun surlignage ni info-bulle. Le seul indice est l'info-bulle de l'anneau (« trace une plage sur la règle des mesures… »), qu'on ne lit qu'en survolant l'anneau. Au téléphone cette info-bulle n'est pas visible au doigt.
Le séquenceur fait mieux : tracée sur sa règle des temps, la plage a deux poignées bien visibles aux bouts (capture `15-sequenceur-trace-de-la-plage.png`). Dans la grille, au repos, la plage est une barre mince sans poignée apparente.

## Autres observations (sans numéro)

- Séquenceur ouvert : Espace, clic sur une case, lecture et défilement du séquenceur se comportent comme sans lui. Cliquer une note dans le séquenceur ne déplace pas le compteur mais la lecture part bien de la mesure de la note.
- Défilement automatique en bordure pendant le tracé : fonctionne, environ 250 px/s, mais seulement dans les 40 px du bas de la zone ; dans la zone la plus basse on atteint la fin sans à-coup.
- Téléphone : le tracé au doigt marche (glissé sur la ligne des numéros) et on peut étirer le bout droit au doigt ; poignées de 33 x 20 px, invisibles. Tout le reste est identique à l'ordinateur : Lecture avec boucle allumée repart de M1 malgré la case choisie (LE-02, mesuré aussi), 2e appui sur Lecture = redémarrage (LE-10).
- Régularité du tempo : sans décompte et avec plage, les changements de case tombent à 2,00 s (± 0,03). Avec décompte ou sans plage, j'ai mesuré des mesures de 2,04 à 2,34 s sur le même appareil. Je ne peux pas dire si c'est le défaut de l'appli ou la charge de la machine d'essai (le son synthétique est coupé du réseau) : **je ne suis pas sûr**, à recontrôler sur un vrai poste.
- Un instant « case suivante allumée avant la bonne » vu au démarrage d'une boucle de sélection n'a pas pu être reproduit (une fois sur trois essais) : écarté.
- Décompte : 4 clics (≈ 2 s) une seule fois, pas à chaque tour de boucle. Le panneau de gauche affiche « Décompte 3 / 4 » ; piano fermé, aucun retour visuel (voir LE-14).
- Clic droit ou appui long sur Lecture : allume / éteint la boucle sans lancer la lecture (info-bulle correcte). Trois façons de faire la même chose, dont deux sans indice visuel.

## Proposition d'ensemble

Principe : **un seul « point de départ », séparé de la boucle.** Cliquer une case, un numéro de mesure ou la frise du bas place le départ (trait vert + compteur à jour). Lecture et Espace jouent toujours d'ici, quoi que soit l'état de la boucle. La boucle ne décide jamais du départ : elle décide seulement de ce qui se passe à la fin.

1. **Départ** : clic sur une case = départ (déjà vrai) ; clic sur un numéro de la règle = départ, plus de plage d'une mesure au simple clic ; clic sur la frise = départ ; pendant la lecture, ces clics sautent à l'endroit.
2. **Fin** (boucle éteinte) : jusqu'à la fin du morceau, puis arrêt. Boucle allumée sans plage : jusqu'à la fin puis retour à M1. Plage tracée : si le départ est dedans, d'ici jusqu'au bout de la plage puis retour au début de la plage ; s'il est dehors, on joue d'abord d'ici jusqu'à la plage ou on part du début de la plage, mais le compteur doit dire la vérité (LE-15).
3. **Plage orange** : se trace en glissant sur la règle (comme aujourd'hui) ou par Maj + clic ; se déplace en la glissant par le milieu ; se règle par ses poignées, visibles au repos comme dans le séquenceur ; s'efface par Échap ou une petite croix sur la plage ; zones de saisie de 28 px à la souris et 44 px au doigt ; étirer ou effacer ne coupe jamais la lecture.
4. **Transport** : Lecture pendant la lecture = Pause (icône pause, reprise au même endroit) ; Espace fait pareil ; Stop revient au départ choisi sans effacer la sélection ; Espace doit marcher aussi juste après un clic (LE-01).
5. **Libellés courts** : menu de clic droit sur une case : « Lire d'ici » et « Boucler cette mesure » ; info-bulle de la règle : « Clic : départ · Glisser : plage à boucler » ; anneau : « Boucle » (état dit par la couleur et le nom accessible).
6. Les flèches pendant la lecture ne l'arrêtent pas ; modifier la grille sous la plage la fait suivre les accords ou l'efface avec un message.

Ordre conseillé pour rendre la fluidité demandée : LE-02 et LE-03 (le départ ne dépend plus de la boucle), puis LE-04 (clic règle = départ), LE-09 (frise), LE-10 (pause), LE-06 / LE-07 / LE-08 (plage).
