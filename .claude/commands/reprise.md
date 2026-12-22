---
description: Reprendre le travail TrainHub après /clear ou /compact — relit CLAUDE-TRAINHUB.md, vérifie le dépôt et la CI, annonce la suite et la commence
argument-hint: "[précision facultative : un autre sujet, une question à traiter d'abord…]"
---

Reprise du travail après un `/clear` ou un `/compact`. Tout se dit et s'écrit en français, court.

**Où l'on travaille.** Cette session est ouverte sur le dépôt HarmoHub, mais le travail en cours est celui de **TrainHub**, dans `/home/user/trainhub`
(autre dépôt, autre appli). HarmoHub est la référence des fichiers partagés : **on n'y touche pas** pour une demande TrainHub, et on ne prend JAMAIS le dernier
commit de HarmoHub pour « la suite » (c'est une erreur déjà faite). La mémoire de reprise est `CLAUDE-TRAINHUB.md`, à la racine de `/home/user/trainhub`.

1. **Mémoire** : lis **en entier** `/home/user/trainhub/CLAUDE-TRAINHUB.md` (règles, autorisations permanentes, cycle de chaque demande, architecture, tests).
   Ne relis pas d'autres fichiers que ceux que la suite exige : `script.js` et `style.css` sont très longs, lecture par plages (`grep -n` puis `sed -n`).
2. **État du dépôt**, sans rien écrire, depuis `/home/user/trainhub` : `git status -sb`, `git log --oneline -3`, `git ls-remote origin main structure-dossiers`
   (les deux branches doivent pointer sur le même commit). Signale tout travail non commité ou non poussé.
3. **Ce qui tourne** : `pgrep -fa "playwright|firebase|serveur-test"`. Si une passe de tests ou un agent travaille encore, **ne lance pas une seconde passe en parallèle**
   (dossier `test-results` partagé) et ne modifie pas `script.js` / `style.css` tant qu'elle n'est pas finie : elle lit les fichiers sur le disque.
   Un agent coupé par la limite d'utilisation se reprend par `SendMessage`.
4. **CI** : si le dernier commit est poussé, regarde sa CI (`curl -s "https://api.github.com/repos/lucas-webapp/TrainHub/actions/runs?head_sha=<sha>"`,
   workflow « Tests e2e »). Une CI rouge sur un commit à nous passe avant toute nouveauté ; ne pousse jamais pendant qu'une CI tourne (un nouveau push l'annule).
5. **Annonce**, en cinq lignes au plus : où on en est (version, CI), la suite prévue, les questions en attente pour l'utilisateur.
6. **Suite** — section **« Suite à faire »** de `CLAUDE-TRAINHUB.md` :
   - si l'utilisateur a précisé quelque chose en lançant la commande, cela prime : $ARGUMENTS
   - **une suite est prévue**, demandée ou validée par l'utilisateur : annonce-la en deux ou trois lignes, puis fais-la en suivant le « Cycle de chaque demande »
     (implémenter, tester, README, `sw.js` + `APP_VERSION`, commit avec les deux lignes de signature, push de `main` ET `structure-dossiers`, CI verte, réécrire « Suite à faire »).
     Ne lui demande pas de te la réexpliquer ;
   - **la suite attend une décision** (point ouvert, ou nouveauté importante : il aime en discuter d'abord) : pose cette seule question, avec ton avis, et arrête-toi là ;
   - **« Rien de prévu »** : dis-le en une ligne, rappelle en deux ou trois puces les idées déjà proposées et demande ce qui vient ensuite. Ne commence rien.
7. **Garde-fous permanents** (détail dans `CLAUDE-TRAINHUB.md`) : production Firebase interdite (émulateurs `demo-trainhub` seulement), aucun secret dans le dépôt,
   jamais affaiblir ni supprimer une vérification pour faire passer un test, pas de pull request, fichiers partagés (`compte-cloud.js`, `docs/fichiers-partages.md`,
   `tests/compte_cloud_test.js`, `tests/_harness.js`) intouchables sans accord. Ne dis jamais qu'un correctif est vérifié sur Safari ou iPhone : les tests tournent sur Chromium et un faux lecteur YouTube.
8. **Fin de chaque demande** : réécrire « Suite à faire » dans `CLAUDE-TRAINHUB.md`, dans le même commit que la version. Pas d'écriture inutile en reprenant.
