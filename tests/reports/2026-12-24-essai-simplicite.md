# Essai du 24/12 — simplicité, cohérence des boutons, aspect visuel

Transmis par l'utilisateur le 25/12. Essai Playwright fait depuis une autre session sur la version publiée `84232bc` (donc AVANT `a4f3ea4`, appuis longs au téléphone). Aucun code modifié.
Images avant / après : https://claude.ai/artifact/V391JyA5CxDJZAEMSeXEUY (privé ; les « après » sont des maquettes posées sur la vraie appli). Texte ci-dessous : celui de l'utilisateur, complété par les précisions de la page.

**TOUT EST VALIDÉ le 25/12** : « Tu pourras faire tous les numéros à la reprise, en ajustant si nécessaire. Si tu n'es pas certain, refais les tests playwright ». Découpage en lots A à H : `CLAUDE-HARMOHUB.md`, « Suite à faire ». Attention, la page n'emploie pas « D1 » à « D5 » : ses cinq défauts sont dans le même ordre.

## Défauts

| N° | Constat | Précision |
|---|---|---|
| D1 | Ordinateur : à l'ouverture d'un morceau, sans accord choisi, allumer Guitare fait passer l'accord affiché de Am à C | rien n'a été choisi |
| D2 | Clavier et Guitare s'allument dans Structure sans rien afficher | les griser, ou ouvrir le panneau |
| D3 | Téléphone : toucher le cadre vide d'une partie ne fait rien | devrait ouvrir l'ajout |
| D4 | Le panneau Voicing n'a pas de croix (Échap le ferme) | le séquenceur et la fenêtre d'accord en ont une |
| D5 | Téléphone, Structure : la fin des accords d'une partie de 8 mesures est coupée | passer à la ligne |

## Propositions (1 à 4 = priorités de l'essai)

| N° | Proposition | Précision | Images |
|---|---|---|---|
| 1 | Un seul style « allumé », vert (cinq styles aujourd'hui) | fond vert pour un bouton ouvert ou activé, texte vert souligné pour un onglet ou un choix parmi plusieurs ; bleu = ajouter / valider ; gris clair = accord choisi. Séquenceur est vert même fermé, Voicing gris même ouvert | B1, B2, s1 à s5 |
| 2 | Clic droit sur un accord : 17 lignes sans séparation → 13 en quatre groupes, toutes les fonctions gardées | quatre « Copier » différents, même crayon pour Modifier et Renommer ; les trois pinceaux sur une ligne, Octave et Insérer aussi | A1, A2 |
| 3 | Fenêtre d'accord à droite de la grille si l'écran est assez large | sous la case elle cache 12 accords sur 20 ; « sous la case » gardé quand l'écran est étroit | G1, G2 |
| 4 | Grille vide : champ large avec exemple Am / F / C / G et suites prêtes à cliquer ; le « + » s'élargit pendant la frappe | « + » de 52 px aujourd'hui, 38 px visibles pour 73 px de texte ; quatre suites ; tout disparaît au premier accord | C1, C2 |
| 5 | Téléphone : Clavier / Guitare / Fichier restent au-dessus de la lecture, dans une vraie bande où le piano s'ouvre | il s'affiche hors écran, à 1041 px pour 664 ; les boutons cachent une ligne d'accords ; boutons de 44 px, « + Accord » compris (28 aujourd'hui) | E1, E2 |
| 6 | Paroles : les mêmes boutons qu'ailleurs | « Options » à coins carrés, « − + » de 18 px, icônes texte et PDF trop proches, deux heures d'enregistrement différentes (10:27 et 10:32) : un seul voyant | D1, D2 |
| 7 | « Partie » partout au lieu de Section / Partie ; « Fichiers » partout | « Ajouter section », « Section », « Partie 1 », « + Partie… » ; « Fichier » au téléphone | |
| 8 | Un seul endroit pour exporter | « Exporter… » du menu du titre donne une sauvegarde, PDF / MIDI / MP3 sont dans Fichiers : tout dans Fichiers, avec « Sauvegarde » nommée | |
| 9 | La roue réservée aux Paramètres, des curseurs pour les réglages locaux | trois roues visibles, quatre avec le séquenceur | |
| 10 | Supprimer une partie sans fenêtre du navigateur | effacer, puis message « Refrain supprimé · Annuler » | |
| 11 | Boutons des fenêtres toujours au même endroit | modèle : export PDF, Annuler puis l'action, côte à côte à droite ; MIDI et Nouveau morceau les empilent | |
| 12 | « O3 » affiché seulement si l'octave diffère du reste | répété sur les 20 accords | |

(Les images D1 et D2 de la page illustrent la proposition 6, pas les défauts D1 et D2.)

## Points d'attention (ajoutés à la réception, non vérifiés dans l'appli)

- **1** : `CLAUDE.md` dit « jamais d'aplat vert vif » : prendre un fond vert sombre, comme l'actuel.
- **3** : revient sur « sous la case », validé le 12/11 (l'utilisateur le sait, c'est écrit dans sa demande).
- **10** : supprimer une partie présente dans la structure demande aujourd'hui confirmation en nommant les lignes touchées (SN-08, 25/11). Le message devra garder cette information, et « Annuler » rendre aussi ces lignes.
- **7** et **11** : beaucoup de tests citent ces libellés et ces boutons, à réécrire dans le même lot.

## Conditions

Chromium, vrais clics et touchers, 1440 × 900, 1280 × 720, 1920 × 1080, iPhone 13 et iPad simulés. Contrastes corrects (aucun texte actif mesuré sous 4,8). **Non essayé** : Safari, vrai téléphone, son, connexion Google.
