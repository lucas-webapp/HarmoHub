// LES PARAMÈTRES PAR ONGLETS (26/11 : « les paramètres triés par onglet, par exemple son, affichage… »). Une catégorie est montrée à la fois : un banc qui ouvre
// la fenêtre et clique tout de suite sur un réglage tombe sur un élément caché, sauf si son onglet était le dernier consulté. On passe donc par l'onglet, d'un vrai clic, comme l'utilisateur.
//
//   const { ouvrirReglages, ongletReglages } = require('./_reglages');
//   await ouvrirReglages(p, 'affichage');      // la fenêtre, puis l'onglet
//   await ongletReglages(p, 'son');            // fenêtre déjà ouverte : seulement l'onglet
//
// Les deux LÈVENT une erreur si la catégorie ne s'affiche pas : `focus()` ne dit rien sur un champ caché, et les flèches partaient alors dans le vide.
const ONGLETS = ['son', 'affichage', 'historique', 'apropos'];

async function ongletReglages(p, nom) {
    if (!ONGLETS.includes(nom)) throw new Error(`onglet de Paramètres inconnu : « ${nom} »`);
    await p.click(`#settings-tab-${nom}`);
    await p.waitForSelector(`#settings-page-${nom}`, { state: 'visible', timeout: 5000 });
}

async function ouvrirReglages(p, nom) {
    await p.click('#open-settings');
    await p.waitForSelector('.settings-tabs', { state: 'visible', timeout: 5000 });
    await ongletReglages(p, nom);
    await p.waitForTimeout(250);
}

module.exports = { ouvrirReglages, ongletReglages };
