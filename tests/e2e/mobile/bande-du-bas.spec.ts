// MODULE « mobile » — la bande fixe du bas (Clavier / Guitare à gauche, Fichier à droite, au-dessus de la barre de lecture) et le bloc « Voir » du panneau « Lecture ».
// Le panneau « Lecture » (tempo, vitesse, métronome) et le menu « Fichier » sont éprouvés par les modules lecture et fichiers ; le doigté des diagrammes est le futur module diagrammes.
import { test, expect } from '../support/fixtures';
import {
  DEUX_PARTIES, caseN, bandeClavier, bandeGuitare, bandeFichier, barreLecture, boutonPlus, panneauLecture, voirClavier, voirGuitare, voirSequenceur, boite, fenetre,
  boutonAccord, panneauAjout, ouvrirFenetre, tientDansL_ecran, defiler, resume,
} from './aide-mobile';

const piano = (page: any) => page.locator('#piano-viz');
const guitare = (page: any) => page.locator('#guitar-viz-wrap');
const enTete = (page: any) => page.locator('.chord-header-row');   // nom de l'accord affiché sous la grille, puis ses notes (« Am » / A C E)

test.describe('Bande du bas et bloc « Voir » au téléphone @mobile', () => {
  test('Clavier et Guitare à gauche, Fichier à droite, collés au-dessus de la barre de lecture, sans rien recouvrir @critique', async ({ ouvrirAppli, garde }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    for (const l of [bandeClavier(page), bandeGuitare(page), bandeFichier(page)]) { await expect(l).toBeVisible(); await tientDansL_ecran(page, l); }
    const [k, g, f, b] = [await boite(bandeClavier(page)), await boite(bandeGuitare(page)), await boite(bandeFichier(page)), await boite(barreLecture(page))];
    expect(k.x).toBeLessThan(g.x);
    expect(g.x + g.width).toBeLessThan(f.x);
    expect(k.x).toBeLessThanOrEqual(16);                                     // marge de 12 px à gauche
    expect(page.viewportSize()!.width - (f.x + f.width)).toBeLessThanOrEqual(16);   // et à droite
    for (const x of [k, g, f]) {
      expect(x.y + x.height).toBeLessThanOrEqual(b.y);                       // au-dessus de la barre de lecture
      expect(b.y - (x.y + x.height)).toBeLessThanOrEqual(16);               // et tout contre elle
      expect(Math.abs(x.y - k.y)).toBeLessThanOrEqual(2);                    // sur une même ligne
    }
    await expect(bandeClavier(page)).toHaveAccessibleName('Afficher le piano');
    await expect(bandeGuitare(page)).toHaveAccessibleName('Afficher la guitare');
    await expect(bandeFichier(page)).toHaveAccessibleName('Importer / exporter');
    expect(garde.bloquees).toEqual([]);
  });

  test('la bande reste à sa place quand la page défile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    const avant = await boite(bandeClavier(page)), fichier = await boite(bandeFichier(page));
    await defiler(page, 300);
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThan(100);
    const apres = await boite(bandeClavier(page));
    expect(apres.y).toBeCloseTo(avant.y, 0);
    expect((await boite(bandeFichier(page))).y).toBeCloseTo(fichier.y, 0);
    await expect(bandeFichier(page)).toBeVisible();
  });

  test('Clavier et Guitare montrent ou cachent leur diagramme, et le choix survit à un rechargement @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    // au départ (jamais réglé) : rien n'est ouvert, la grille a toute la place (lot G, 25/12)
    await expect(bandeClavier(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(bandeGuitare(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(piano(page)).toBeHidden();
    await bandeClavier(page).tap();
    await expect(bandeClavier(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(piano(page)).toBeVisible();
    await expect(guitare(page)).toBeHidden();

    await bandeGuitare(page).tap();
    await expect(bandeGuitare(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(guitare(page)).toBeVisible();
    await expect(piano(page)).toBeVisible();

    await bandeClavier(page).tap();
    await expect(bandeClavier(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(piano(page)).toBeHidden();
    await expect(guitare(page)).toBeVisible();

    await page.reload();
    await expect(caseN(page, 0, 0)).toBeVisible();
    await expect(bandeClavier(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(bandeGuitare(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(piano(page)).toBeHidden();
    await expect(guitare(page)).toBeVisible();

    await bandeGuitare(page).tap();
    await expect(guitare(page)).toBeHidden();
    await expect(piano(page)).toBeHidden();   // plus aucun diagramme
  });

  test('le diagramme suit l\'accord touché : nom et notes @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await bandeClavier(page).tap();
    await expect(enTete(page)).toHaveText(/^\s*C\s*C\s*E\s*G\s*$/);
    await caseN(page, 0, 1).tap();
    await expect(enTete(page)).toHaveText(/^\s*Am\s*A\s*C\s*E\s*$/);
    await caseN(page, 0, 2).tap();
    await expect(enTete(page)).toHaveText(/^\s*F\s*F\s*A\s*C\s*$/);
    await caseN(page, 1, 0).tap();
    await expect(enTete(page)).toHaveText(/^\s*F\s*F\s*A\s*C\s*$/);
    await caseN(page, 0, 3).tap();
    await expect(enTete(page)).toHaveText(/^\s*G\s*G\s*B\s*D\s*$/);
  });

  test('la bande se cache sous la feuille d\'accord et sous le panneau d\'ajout, et revient après @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await expect(bandeClavier(page)).toBeVisible();

    await boutonAccord(page, 1).tap();
    await expect(panneauAjout(page)).toBeVisible();
    await expect(bandeClavier(page)).toBeHidden();
    await expect(bandeFichier(page)).toBeHidden();
    await panneauAjout(page).getByRole('button', { name: 'Fermer' }).tap();
    await expect(panneauAjout(page)).toBeHidden();
    await expect(bandeClavier(page)).toBeVisible();
    await expect(bandeFichier(page)).toBeVisible();

    await ouvrirFenetre(page, 0, 1);
    await expect(bandeClavier(page)).toBeHidden();
    await expect(bandeFichier(page)).toBeHidden();
    await fenetre(page).getByRole('button', { name: 'Fermer' }).tap();
    await expect(fenetre(page)).toBeHidden();
    await expect(bandeClavier(page)).toBeVisible();
    await expect(bandeFichier(page)).toBeVisible();
  });

  test('le bloc « Voir » du panneau Lecture reflète et commande les mêmes diagrammes que la bande @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await bandeClavier(page).tap();
    await boutonPlus(page).tap();
    await expect(panneauLecture(page)).toBeVisible();
    await expect(voirClavier(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(voirGuitare(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(voirSequenceur(page)).toBeVisible();
    await tientDansL_ecran(page, voirGuitare(page));

    // choisir un diagramme referme le panneau et l'ouvre dans la bande, à l'écran
    await voirGuitare(page).tap();
    await expect(panneauLecture(page)).toBeHidden();
    await expect(bandeGuitare(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(guitare(page)).toBeVisible();
    await expect(guitare(page)).toBeInViewport();

    await boutonPlus(page).tap();
    await expect(voirGuitare(page)).toHaveAttribute('aria-pressed', 'true');
    await voirClavier(page).tap();
    await expect(panneauLecture(page)).toBeHidden();
    await expect(bandeClavier(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(piano(page)).toBeHidden();

    // et dans l'autre sens : un bouton de la bande se retrouve dans le panneau
    await bandeClavier(page).tap();
    await expect(piano(page)).toBeVisible();
    await boutonPlus(page).tap();
    await expect(voirClavier(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('« Séquenceur » du panneau Lecture referme le panneau et ouvre la feuille d\'accord sur le rythme', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await caseN(page, 0, 2).tap();
    await boutonPlus(page).tap();
    await voirSequenceur(page).tap();
    await expect(fenetre(page)).toBeVisible();
    await expect(fenetre(page)).toHaveAccessibleName('Accord F');
    await expect(fenetre(page).getByRole('button', { name: 'Rythme', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(panneauLecture(page)).toBeHidden();
  });

  test('« Fichier » ouvre le menu d\'import et d\'export, dans l\'écran', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await bandeFichier(page).tap();
    await expect(bandeFichier(page)).toHaveAttribute('aria-expanded', 'true');
    const exportPdf = page.getByRole('button', { name: /Exporter en PDF/ });
    await expect(exportPdf).toBeVisible();
    await tientDansL_ecran(page, exportPdf);
    await expect(page.getByRole('button', { name: /Importer un MIDI/ })).toBeVisible();
  });

  // D2 (essai du 24/12), version téléphone : dans Structure, « Voir » allumait des diagrammes cachés derrière la vue.
  test('dans Structure, Clavier, Guitare et Séquenceur du panneau Lecture sont grisés ; ils reviennent avec la Grille', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await page.locator('#structure-btn').tap();
    await boutonPlus(page).tap();
    for (const b of [voirClavier(page), voirGuitare(page), voirSequenceur(page)]) await expect(b).toBeDisabled();
    await page.locator('#tab-grille').tap();
    if (await panneauLecture(page).isHidden()) await boutonPlus(page).tap();
    for (const b of [voirClavier(page), voirGuitare(page), voirSequenceur(page)]) await expect(b).toBeEnabled();
  });

  // LOT G (25/12) — « dans une vraie bande où le piano s'ouvre » : il s'affichait hors écran (1041 px pour 664), et les boutons cachaient une ligne d'accords.
  test('le piano et la guitare s\'ouvrent à l\'écran, entre la grille et les boutons, sans faire défiler la page @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await caseN(page, 0, 1).tap();
    const yCase = (await boite(caseN(page, 0, 1))).y;
    for (const [bouton, diagramme] of [[bandeClavier(page), piano(page)], [bandeGuitare(page), guitare(page)]] as const) {
      await bouton.tap();
      await expect(diagramme).toBeVisible();
      await tientDansL_ecran(page, diagramme);
      const d = await boite(diagramme);
      expect(d.y + d.height).toBeLessThanOrEqual((await boite(bouton)).y + 1);           // au-dessus des boutons
      expect((await boite(caseN(page, 0, 1))).y).toBeCloseTo(yCase, 0);                    // la grille n'a pas bougé
    }
    await expect(enTete(page)).toHaveText(/^\s*Am\s*A\s*C\s*E\s*$/);                      // le nom et les notes de l'accord, à côté
    await tientDansL_ecran(page, enTete(page));
  });

  test('la page réserve la hauteur de la bande, ouverte ou fermée : arrivé en bas, rien de la grille n\'est caché dessous @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    const partie = page.locator('#add-section');
    const enBas = async () => {
      await defiler(page, 5000);
      await expect.poll(async () => {
        const a = await boite(partie), haut = await page.locator('#viz-bande').evaluate(e => e.getBoundingClientRect().top);
        return Math.round(haut - (a.y + a.height));
      }).toBeGreaterThanOrEqual(8);
    };
    await enBas();
    await bandeClavier(page).tap();
    await bandeGuitare(page).tap();
    await enBas();
    await bandeClavier(page).tap();
    await bandeGuitare(page).tap();
    await enBas();
  });

  test('la bande a un fond, d\'un bord à l\'autre : aucun accord ne se voit ni ne se touche à travers', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    const b = await page.locator('#viz-bande').evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, l: r.width, b: r.bottom, fond: getComputedStyle(e).backgroundColor }; });
    expect(b.x).toBe(0);
    expect(b.l).toBe(page.viewportSize()!.width);
    expect(Math.abs(b.b - (await boite(barreLecture(page))).y)).toBeLessThanOrEqual(1);
    expect(b.fond).toMatch(/^rgb\(/);   // opaque
  });

  test('44 px pour chaque bouton : la bande, les doigtés, « + Accord » et « + Partie »', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await bandeGuitare(page).tap();
    for (const l of [bandeClavier(page), bandeGuitare(page), bandeFichier(page), boutonAccord(page, 0), page.locator('#add-section'),
      page.locator('#guitar-prev'), page.locator('#guitar-next'), page.locator('#guitar-lock-btn'), page.locator('#guitar-edit-btn')]) {
      const x = await boite(l);
      expect(x.height).toBeGreaterThanOrEqual(43.5);
      expect(x.width).toBeGreaterThanOrEqual(43.5);
    }
  });

  test('pendant la lecture, l\'accord joué reste au-dessus de la bande ouverte', async ({ ouvrirAppli }) => {
    const suite = ['C', 'A', 'F', 'G', 'C', 'A', 'F', 'G', 'C', 'A', 'F', 'G', 'C', 'A', 'F', 'G', 'C', 'A', 'F', 'G'].map(root => ({ root, quality: '', beats: 1 }));
    const page = await ouvrirAppli({ reglages: { ...DEUX_PARTIES, myProgression: JSON.stringify({ sections: [{ title: 'Couplet', chords: suite.map(a => ({ ...a, inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held' })) }, { title: 'Refrain', chords: suite.map(a => ({ ...a, beats: 4, inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held' })) }] }) } });
    await bandeClavier(page).tap();
    await caseN(page, 1, 16).scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 0));
    await caseN(page, 1, 16).evaluate(e => e.scrollIntoView({ block: 'nearest' }));       // le geste exact de highlightPlaying
    await expect.poll(async () => {
      const c = await caseN(page, 1, 16).evaluate(e => e.getBoundingClientRect().bottom), h = await page.locator('#viz-bande').evaluate(e => e.getBoundingClientRect().top);
      return h - c;
    }).toBeGreaterThanOrEqual(8);
  });

  test('téléphone couché : la guitare se range sur la ligne des boutons et laisse voir la grille', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await page.setViewportSize({ width: 750, height: 342 });
    await bandeGuitare(page).tap();
    await expect(guitare(page)).toBeVisible();
    const b = await boite(page.locator('#viz-bande')), o = await boite(page.locator('.top-bar'));
    expect(b.height).toBeLessThanOrEqual(100);
    expect(b.y - (o.y + o.height)).toBeGreaterThanOrEqual(60);
    const g = await boite(guitare(page)), f = await boite(bandeFichier(page));
    expect(g.x + g.width).toBeLessThanOrEqual(f.x);
  });

  test('tablette debout : les diagrammes restent au-dessus du panneau d\'accord, sans cacher l\'accord réglé ; panneau agrandi compris', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX_PARTIES });
    await page.setViewportSize({ width: 768, height: 1024 });
    await bandeClavier(page).tap();
    await bandeGuitare(page).tap();
    await ouvrirFenetre(page, 0, 1);
    for (const agrandi of [false, true]) {
      if (agrandi) await fenetre(page).getByRole('button', { name: 'Réglages du son' }).tap();
      await expect(piano(page)).toBeVisible();
      await expect(page.locator('#guitar-lock-btn')).toBeVisible();
      await expect.poll(async () => {
        const c = await boite(caseN(page, 0, 1)), b = await boite(page.locator('#viz-bande')), f = await boite(fenetre(page));
        return c.y + c.height <= b.y + 1 && b.y + b.height <= f.y + 1;
      }).toBe(true);
    }
  });

  test('un substitut à la guitare : son nom et son « × » tiennent dans la bande, rien ne se recouvre, et le « × » le retire', async ({ ouvrirAppli }) => {
    const r = DEUX_PARTIES as Record<string, string>, prog = JSON.parse(r.myProgression);
    prog.sections[0].chords[1].guitarOverride = { root: 'C', quality: 'maj7', bass: 'E' };
    const page = await ouvrirAppli({ reglages: { ...r, myProgression: JSON.stringify(prog) } });
    await bandeClavier(page).tap();
    await bandeGuitare(page).tap();
    await caseN(page, 0, 1).tap();
    const nom = page.locator('#guitar-override-row .chord-title'), croix = page.locator('#guitar-override-clear');
    await expect(nom).toHaveText('Cmaj7/E');
    for (const largeur of [320, page.viewportSize()!.width]) {
      await page.setViewportSize({ width: largeur, height: page.viewportSize()!.height });
      const [n, c, p] = [await boite(nom), await boite(croix), await boite(page.locator('#guitar-prev'))];
      expect(c.x).toBeGreaterThanOrEqual(n.x + n.width);
      expect(c.x + c.width).toBeLessThanOrEqual(p.x);
    }
    await croix.tap();
    await expect(nom).toBeHidden();
    await expect(guitare(page)).toBeVisible();
  });
});
