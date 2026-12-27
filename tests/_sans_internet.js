// MANDATAIRE QUI REFUSE TOUT : pendant un balayage, les navigateurs des bancs n'ont pas Internet (localhost n'y passe pas).
//
// POURQUOI (27/12). Les bancs ont été écrits dans une VM sans accès à Google. En CI, Internet est ouvert : le vrai SDK Firebase se charge et l'écran d'accueil « Connecte-toi » recouvre
// la page, parfois une seconde après l'ouverture. Les clics tombaient dessus : 107 bancs rouges sur 288 pour un défaut des conditions de test, pas de l'appli. Plutôt que de bloquer Google
// dans deux cents bancs, on donne à tous les mêmes conditions, ici et en CI. La vraie connexion est tenue par les tests de bout en bout (émulateurs).
//
// Usage : node _sans_internet.js FICHIER → écrit son port dans FICHIER, puis refuse chaque demande (403, comme le mandataire de la VM) jusqu'à ce qu'on l'arrête.
const http = require('http');
const { writeFileSync } = require('fs');
const serveur = http.createServer((q, r) => { r.writeHead(403); r.end(); });
serveur.on('connect', (q, prise) => { prise.on('error', () => { /* le navigateur a déjà raccroché : rien à lui répondre */ }); prise.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
serveur.listen(0, '127.0.0.1', () => writeFileSync(process.argv[2], String(serveur.address().port)));
