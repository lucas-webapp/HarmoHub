// MODULE « structure » — mise en page de la fenêtre : elle s'ouvre SOUS la barre du haut (les onglets restent atteignables), tient dans l'écran, ne fait pas
// défiler la page de côté, et reste utilisable quand la structure est longue (on défile dans la fenêtre, la barre de lecture ne cache rien).
import { test, expect } from '../support/fixtures';
import {
  morceauTroisParties, ouvrirStructure, retourGrille, fenetre, lignes, ligne, ajoutPartie, ajouterPartie, ongletGrille, ongletStructure,
  plus, moins, monter, descendre, ouvrirMenu, menuLigne, appuyer, ouvrirApercu, apercu, estMobile,
} from './aide-structure';
import { tientDansL_ecran, defilementHorizontal, barreLecture, boite } from '../mobile/aide-mobile';

test.describe('Mise en page @structure', () => {
  test('la fenêtre s\'ouvre sous les onglets : Grille et Structure restent atteignables @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    const f = await boite(fenetre(page));
    const onglets = await boite(ongletStructure(page));
    expect(f.y).toBeGreaterThanOrEqual(onglets.y + onglets.height - 1);        // rien ne recouvre la rangée des onglets
    await expect(ongletGrille(page)).toBeVisible();
    await retourGrille(page);                                                    // et on s'en sert pour revenir
  });

  test('la fenêtre tient dans la largeur de l\'écran, sans défilement latéral', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    const f = await boite(fenetre(page)), v = page.viewportSize()!;
    expect(f.x).toBeGreaterThanOrEqual(0);
    expect(f.x + f.width).toBeLessThanOrEqual(v.width + 1);
    expect(await defilementHorizontal(page)).toBeLessThanOrEqual(0);
    for (let n = 0; n < 3; n++) {
      const l = await boite(ligne(page, n)), b = await boite(plus(page, n));
      expect(l.x + l.width).toBeLessThanOrEqual(v.width + 1);
      expect(b.x + b.width).toBeLessThanOrEqual(l.x + l.width + 1);              // les quatre boutons restent dans leur ligne
    }
  });

  test('les quatre boutons d\'une ligne sont visibles et cliquables sans se chevaucher', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    const bs = [moins(page, 1), plus(page, 1), monter(page, 1), descendre(page, 1)];
    const boites = [];
    for (const b of bs) { await expect(b).toBeVisible(); await expect(b).toBeEnabled(); boites.push(await boite(b)); }
    for (let i = 1; i < boites.length; i++) expect(boites[i].x).toBeGreaterThanOrEqual(boites[i - 1].x + boites[i - 1].width - 1);
    for (const b of boites) { expect(b.width).toBeGreaterThanOrEqual(24); expect(b.height).toBeGreaterThanOrEqual(24); }
  });

  test('au téléphone, les boutons d\'une ligne font 44 px et restent dans la ligne ; à l\'ordinateur ils gardent leur taille (SN-11)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    const ligne1 = await boite(lignes(page).nth(1));
    for (const b of [moins(page, 1), plus(page, 1), monter(page, 1), descendre(page, 1)]) {
      const r = await boite(b);
      if (estMobile(page)) { expect(r.width).toBeGreaterThanOrEqual(43.5); expect(r.height).toBeGreaterThanOrEqual(43.5); }
      else { expect(r.width).toBeLessThan(40); }                                        // l'ordinateur ne bouge pas : 30 px
      expect(r.x + r.width).toBeLessThanOrEqual(ligne1.x + ligne1.width + 1);
      expect(r.x).toBeGreaterThanOrEqual(ligne1.x - 1);
    }
    expect(await defilementHorizontal(page)).toBeLessThanOrEqual(0);
  });

  test('une structure longue : on défile dans la fenêtre jusqu\'à « + Partie… », la barre de lecture ne la cache pas', async ({ ouvrirAppli }) => {
    test.setTimeout(90_000);
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    for (let i = 0; i < 12; i++) await ajouterPartie(page, [/^Couplet/, /^Refrain/, /^Pont/][i % 3]);
    await expect(lignes(page)).toHaveCount(15);
    await ajoutPartie(page).scrollIntoViewIfNeeded();
    await expect(ajoutPartie(page)).toBeInViewport({ ratio: 1 });
    const a = await boite(ajoutPartie(page)), barre = await boite(barreLecture(page));
    expect(a.y + a.height).toBeLessThanOrEqual(barre.y + 1);                      // au-dessus de la barre de lecture, pas dessous
    // et la dernière ligne aussi
    await ligne(page, 14).scrollIntoViewIfNeeded();
    const l = await boite(ligne(page, 14));
    expect(l.y + l.height).toBeLessThanOrEqual(barre.y + 1);
  });

  test('le menu d\'une ligne s\'ouvre dans l\'écran, même sur la dernière ligne', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    await ouvrirMenu(page, 2);
    await tientDansL_ecran(page, menuLigne(page));
  });

  test('l\'aperçu avant impression recouvre la fenêtre et tient dans l\'écran', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    await ouvrirApercu(page);
    await tientDansL_ecran(page, apercu(page));
    await expect(apercu(page).getByRole('button', { name: 'Enregistrer en PDF' })).toBeVisible();
  });

  test('la légende rappelle le geste du menu : clic droit à l\'ordinateur, appui long au téléphone', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    const legende = fenetre(page).getByTitle(/^Clic droit \(appui long au doigt, Maj\+F10 au clavier\) sur une partie : dupliquer, renommer, commenter, retirer\.$/);
    await expect(legende).toHaveText(estMobile(page) ? 'Appui long : options' : 'Clic droit : options');   // SN-11 : le téléphone n'a pas de clic droit
    await appuyer(page, legende);   // la légende est inerte : elle n'ouvre rien
    await expect(menuLigne(page)).toBeHidden();
  });

  // D5 (essai du 24/12) : la fin des accords d'une partie de 8 mesures était coupée au téléphone.
  test('les accords d\'une partie longue passent à la ligne entre deux mesures : tout se lit, rien ne défile de côté @critique', async ({ ouvrirAppli }) => {
    const longs = Array.from({ length: 24 }, (_, i) => ({ root: ['A', 'F', 'C', 'G'][i % 4], quality: ['min7', 'maj7', 'maj7', 'dom7'][i % 4] }));
    const page = await ouvrirAppli(morceauTroisParties([{ titre: 'Couplet', accords: longs }]));
    await ouvrirStructure(page);
    const accords = ligne(page, 0).locator('.struct-chords');
    const attendu = `| ${Array.from({ length: 6 }, () => 'Am7 | Fmaj7 | Cmaj7 | G7').join(' | ')} |`;
    await expect(accords).toHaveText(attendu);
    const m = await accords.evaluate((e) => {
      const r = e.getBoundingClientRect();
      const mesures = [...e.children].map(x => x.getBoundingClientRect());
      return { deborde: e.scrollWidth - e.clientWidth, dehors: mesures.filter(x => x.right > r.right + 1 || x.left < r.left - 1).length, rangs: new Set(mesures.map(x => Math.round(x.top))).size, hauteurs: new Set(mesures.map(x => Math.round(x.height))).size, n: mesures.length };
    });
    expect(m.n).toBe(24);
    expect(m.deborde).toBeLessThanOrEqual(0);
    expect(m.dehors).toBe(0);
    expect(m.rangs).toBeGreaterThan(1);
    expect(m.hauteurs).toBe(1);   // aucune mesure n'est elle-même coupée en deux
  });
});
