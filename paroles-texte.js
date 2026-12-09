// Mise en forme PARTAGÉE des paroles avec leurs accords au-dessus des mots : le .txt et la copie de la page Paroles (paroles.js), et le PDF de la grille (script.js,
// « Paroles » dans la boîte d'export). Un seul endroit pour le calcul des colonnes, sinon la feuille imprimée et le texte copié finiraient par ne plus s'aligner pareil.
// Retour de l'utilisateur du 09/12 : paroles « dans des pages à part avec les accords au-dessus ». Fichier sans dépendance (ni état, ni DOM de la page) : il ne lit que
// le conteneur qu'on lui donne.

// Les lignes TAPÉES d'un texte (un retour à la ligne), pas les retours automatiques de l'écran : `debut` est l'index, dans le texte concaténé des nœuds texte, du
// premier caractère de la ligne (c'est ce que mémorise un accord posé « sur un caractère »).
function lignesTapees(container) {
    const lignes = [{ texte: '', debut: 0 }];
    let decalage = 0, entame = false;
    const courante = () => lignes[lignes.length - 1];
    const nouvelle = () => lignes.push({ texte: '', debut: decalage });
    const visiter = (noeud) => {
        if (noeud.nodeType === Node.TEXT_NODE) { courante().texte += noeud.textContent; decalage += noeud.textContent.length; entame = true; return; }
        if (noeud.nodeName === 'BR') {
            const seulDansBloc = noeud.parentNode !== container && noeud.parentNode.childNodes.length === 1;
            if (!seulDansBloc) { nouvelle(); entame = true; }
            return;
        }
        const bloc = noeud.nodeName === 'DIV' || noeud.nodeName === 'P';
        if (bloc) { if (entame) nouvelle(); entame = true; }
        noeud.childNodes.forEach(visiter);
    };
    container.childNodes.forEach(visiter);
    return lignes;
}

// Les lignes de texte avec, pour chacune, les accords posés dessus et leur colonne. `placements` : ceux de la partie ; `symboleDe(placement)` rend le symbole de
// l'accord visé, ou rien s'il n'existe plus (le placement est alors ignoré). Un accord posé sans caractère (mode libre) se range à sa position horizontale relative.
function lignesAvecAccords(container, placements, symboleDe) {
    const lignes = lignesTapees(container);
    const parLigne = lignes.map(() => []);
    (placements || []).forEach(p => {
        const symbole = symboleDe(p);
        if (!symbole) return;
        if (p.type === 'char') {
            let i = lignes.findIndex(l => p.charIndex <= l.debut + l.texte.length);
            if (i < 0) i = lignes.length - 1;
            parLigne[i].push({ colonne: Math.max(0, p.charIndex - lignes[i].debut), symbole });
        } else {
            const i = Math.max(0, Math.min(lignes.length - 1, p.lineIndex || 0));
            parLigne[i].push({ colonne: Math.round((p.xPct || 0) / 100 * lignes[i].texte.length), symbole });
        }
    });
    return lignes.map((l, i) => ({ texte: l.texte, accords: parLigne[i].sort((a, b) => a.colonne - b.colonne) }));
}

// La ligne d'accords, alignée en colonnes : deux accords trop proches se suivent (un espace entre eux), jamais l'un sur l'autre.
function ligneDAccords(accords) {
    let ligne = '';
    accords.forEach(({ colonne, symbole }) => { ligne = ligne.padEnd(Math.max(colonne, ligne ? ligne.length + 1 : 0)) + symbole; });
    return ligne;
}

// Coupe une ligne trop longue pour la page en plusieurs lignes de `max` caractères au plus (à un espace de préférence), chaque accord suivant le mot sous lequel il
// est posé. Une ligne qui tient reste telle quelle. Sert à la feuille imprimée : une ligne qui déborderait serait rognée, et ses accords ne tomberaient plus sous les mots.
function couperLigneAvecAccords(ligne, max) {
    const morceaux = [];
    let debut = 0;
    const texte = ligne.texte;
    const fin = Math.max(texte.length, ligne.accords.reduce((m, a) => Math.max(m, a.colonne + a.symbole.length), 0));
    if (fin <= max) return [ligne];
    while (debut < Math.max(texte.length, 1)) {
        let coupe = Math.min(texte.length, debut + max);
        if (coupe < texte.length) {
            const espace = texte.lastIndexOf(' ', coupe);
            if (espace > debut) coupe = espace + 1;
        }
        const dernier = coupe >= texte.length;
        morceaux.push({
            texte: texte.slice(debut, coupe).replace(/\s+$/, ''),
            accords: ligne.accords.filter(a => a.colonne >= debut && (dernier || a.colonne < coupe)).map(a => ({ colonne: a.colonne - debut, symbole: a.symbole })),
        });
        debut = coupe;
        if (dernier) break;
    }
    return morceaux.length ? morceaux : [ligne];
}
