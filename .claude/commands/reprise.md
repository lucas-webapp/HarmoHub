---
description: Reprendre le travail TabHub après /clear ou /compact — retrouve le dépôt, relit CLAUDE-TABHUB.md, annonce la suite et la commence
argument-hint: "[précision facultative : un autre sujet, une question à traiter d'abord…]"
---

Reprise du travail **TabHub**. Tout se dit et s'écrit en français, court.

**Où l'on travaille.** Cette session est ouverte sur le dépôt HarmoHub (branche `claude/tabhub-app-setup-0plidk`), mais le travail est celui de **TabHub**, dans
`/home/user/tabhub`, branche `claude/tabhub-travail-Claude`. Cette branche de HarmoHub ne sert plus qu'à porter la présente commande : on n'y développe rien, et on
ne prend JAMAIS son dernier commit pour « la suite ». Les vraies lignes de HarmoHub et de TrainHub ont leurs propres sessions.

1. **Retrouver le dépôt** (le conteneur est jetable, il peut manquer) :
   - absent → `git clone https://github.com/lucas-webapp/tabhub /home/user/tabhub` ; si l'accès est refusé, le rattacher avec l'outil `add_repo` (accès « push ») ;
   - puis, seulement si `git status` est propre et qu'aucun commit n'attend d'être poussé :
     `git fetch origin && git checkout -B claude/tabhub-travail-Claude origin/claude/tabhub-travail-Claude`. Sinon, ne rien écraser et le signaler d'abord.
2. **Lire en entier** `/home/user/tabhub/CLAUDE-TABHUB.md` (la mémoire de reprise), puis `/home/user/tabhub/.claude/commands/reprise.md`, et **suivre cette seconde
   commande à partir de son étape 1**. C'est elle qui fait foi ; la présente ne fait qu'y conduire.
3. Précision donnée en lançant la commande, qui prime sur le fichier : $ARGUMENTS
