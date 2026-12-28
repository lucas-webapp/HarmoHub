// MODULE « fichiers » — fenêtre « Exporter en PDF » refondue le 22/12 (sept retours de l'utilisateur) : réglages rangés par RUBRIQUE (onglets qui apparaissent quand on coche ce qu'on
// imprime), APERÇU EN DIRECT de la feuille, plusieurs accords d'une mesure rangés dans UN rectangle, listes de même largeur, choix des instruments des diagrammes (« accords guitare
// par défaut » dit comme tel), export plus rapide (pages déjà rastérisées gardées). Les gestes sont ceux de l'utilisateur ; `window.app` ne sert qu'à relire l'état.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { choisirDansMenuFichiers, telecharger, ouvrirOngletPdf, Telechargement } from './aide-fichiers';
import { reglagesMorceau } from '../grille/aide-grille';

const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const accordsN = (n: number, beats = 4) => Array.from({ length: n }, (_, i) => ({ root: ROOTS[i % 7], quality: '', beats }));
const fenetre = (page: Page) => page.getByRole('dialog', { name: 'Exporter en PDF' });
const interrupteur = (page: Page, nom: string) => fenetre(page).getByRole('switch', { name: nom });
const onglet = (page: Page, nom: string) => fenetre(page).getByRole('tab', { name: nom, exact: true });
const feuilles = (page: Page) => page.locator('#pdf-apercu-feuilles .pdf-feuille');
const etat = (page: Page) => page.locator('#pdf-apercu-etat');
const liste = (page: Page, nom: string) => fenetre(page).getByRole('combobox', { name: nom, exact: true });
const STRUCTURE = 'Structure du morceau sur le PDF', GRILLE = 'Grille des accords sur le PDF', DIAG = 'Diagrammes des accords sur le PDF', PAROLES = 'Paroles sur le PDF';

const troisParties = () => reglagesMorceau([
  { titre: 'Couplet', accords: accordsN(4) }, { titre: 'Refrain', accords: accordsN(4) }, { titre: 'Pont', accords: accordsN(4) },
], 'Trois');
const parolesDe = (lignes: string[]) => ({
  'harmohub_lyrics_v1_id-e2e-1': JSON.stringify({
    songName: 'Chanson', savedAt: Date.now(),
    sections: [{ sid: null, lyricsHtml: lignes.join('<br>'), placements: [{ type: 'char', charIndex: 0, chordIndex: 0 }], repeatCount: 1, chordSymbols: ['C'] }],
    reserve: [],
  }),
});
const ouvrir = (page: Page) => choisirDansMenuFichiers(page, /Exporter en PDF/);

test.describe('Fenêtre d\'export PDF : onglets et aperçu en direct @fichiers', () => {
  test('un onglet par rubrique cochée : il apparaît et disparaît avec l\'interrupteur, l\'onglet actif retombe sur celui qui reste @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...troisParties(), ...parolesDe(['Une ligne']) } });
    await ouvrir(page);
    await expect(fenetre(page).getByRole('tab')).toHaveText(['Grille', 'Diagrammes', 'Page']);   // « Paroles » est décoché par défaut : pas d'onglet
    await interrupteur(page, PAROLES).click();
    await expect(fenetre(page).getByRole('tab')).toHaveText(['Grille', 'Diagrammes', 'Paroles', 'Page']);
    await expect(onglet(page, 'Grille')).toHaveAttribute('aria-selected', 'true');
    await interrupteur(page, DIAG).click();                       // décoché : son onglet disparaît
    await expect(onglet(page, 'Diagrammes')).toBeHidden();
    await expect(fenetre(page).getByRole('tab')).toHaveText(['Grille', 'Paroles', 'Page']);
    await interrupteur(page, DIAG).click();                       // recoché : il revient
    await expect(onglet(page, 'Diagrammes')).toBeVisible();
    await interrupteur(page, PAROLES).click();                    // décoché : plus d'onglet Paroles
    await expect(onglet(page, 'Paroles')).toBeHidden();
    await interrupteur(page, PAROLES).click();
    await onglet(page, 'Paroles').click();
    await expect(liste(page, 'Taille du texte')).toBeVisible();
    await interrupteur(page, PAROLES).click();                    // l'onglet ouvert disparaît : on retombe sur Grille
    await expect(onglet(page, 'Grille')).toHaveAttribute('aria-selected', 'true');
    await expect(liste(page, 'Largeur des cases')).toBeVisible();
  });

  test('la dernière rubrique cochée ne se décoche pas : il y a toujours quelque chose à imprimer @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, DIAG).click();                       // la grille reste seule
    await expect(interrupteur(page, GRILLE)).toBeDisabled();
    await expect(interrupteur(page, GRILLE)).toHaveAttribute('aria-checked', 'true');
    await interrupteur(page, DIAG).click();
    await expect(interrupteur(page, GRILLE)).toBeEnabled();
  });

  test('l\'aperçu suit chaque réglage : une page par partie, paysage, grille décochée @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    await expect(feuilles(page)).toHaveCount(1);
    await expect(etat(page)).toHaveText('1 page A4 · portrait');
    await ouvrirOngletPdf(page, 'Page');
    await ouvrirOngletPdf(page, 'Une page par partie sur le PDF');
    await interrupteur(page, 'Une page par partie sur le PDF').click();
    await expect(feuilles(page)).toHaveCount(3);
    await expect(etat(page)).toHaveText('3 pages A4 · portrait');
    await expect(page.locator('#pdf-apercu-feuilles .pdf-feuille-pied')).toHaveText(['1 / 3', '2 / 3', '3 / 3']);
    const portrait = (await feuilles(page).first().boundingBox())!;
    await liste(page, 'Page').selectOption('paysage');
    await expect(etat(page)).toHaveText('3 pages A4 · paysage');
    const paysage = (await feuilles(page).first().boundingBox())!;
    expect(paysage.width / paysage.height).toBeGreaterThan(1);
    expect(portrait.width / portrait.height).toBeLessThan(1);
    await interrupteur(page, DIAG).click();                       // les diagrammes seuls : la grille disparaît de l'aperçu
    await interrupteur(page, GRILLE).click();
    await expect(page.locator('#pdf-apercu-feuilles .print-chord-row')).toHaveCount(0);
    await expect(page.locator('#pdf-apercu-feuilles .print-piano-item').first()).toBeVisible();
  });

  test('plusieurs accords dans une mesure : UN rectangle, un trait entre eux, et plus de numéro de mesure dans les cases @critique @ordinateur', async ({ ouvrirAppli }) => {
    // des accords de 2 temps en 4/4 : deux par mesure
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(8, 2) }], 'Deux') });
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    const groupes = page.locator('#pdf-apercu-feuilles .print-chord-groupe');
    await expect(groupes).toHaveCount(4);
    await expect(groupes.first().locator('.print-chord-part')).toHaveCount(2);
    await expect(groupes.first().locator('.print-chord-sym')).toHaveText(['C', 'D']);
    await expect(page.locator('#pdf-apercu-feuilles .print-chord-measure')).toHaveCount(0);
    // Le trait « rideau » entre les deux accords, pas avant le premier. L'aperçu se redessine juste après le clic : un élément remplacé entre-temps n'a plus de style, d'où l'attente.
    await expect.poll(() => groupes.first().locator('.print-chord-part').evaluateAll(els => els.map(e => getComputedStyle(e).borderLeftWidth))).toEqual(['0px', '1px']);
  });

  test('toutes les listes de la fenêtre ont la même largeur, dans chaque onglet @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...troisParties(), ...parolesDe(['Une ligne']) } });
    await ouvrir(page);
    await interrupteur(page, PAROLES).click();
    const largeurs: number[] = [];
    for (const nom of ['Grille', 'Diagrammes', 'Paroles', 'Page']) {
      await onglet(page, nom).click();
      for (const l of await fenetre(page).getByRole('combobox').all()) if (await l.isVisible()) largeurs.push(Math.round((await l.boundingBox())!.width));
    }
    expect(largeurs.length).toBeGreaterThanOrEqual(10);
    expect(new Set(largeurs).size).toBe(1);
    await onglet(page, 'Grille').click();
    await expect(liste(page, 'Largeur des cases').locator('option').first()).toHaveText('Adapter');
  });

  test('Annuler remet les réglages comme avant (l\'aperçu les changeait en mémoire) ; seul Exporter les retient @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await liste(page, 'Mesures par ligne').selectOption('2');
    await expect.poll(() => page.evaluate(() => (window as any).app.pdfMeasuresPerLine)).toBe(2);   // appliqué en mémoire, pour l'aperçu
    await fenetre(page).getByRole('button', { name: 'Annuler' }).click();
    expect(await page.evaluate(() => (window as any).app.pdfMeasuresPerLine)).toBe(4);
    expect(await page.evaluate(() => localStorage.getItem('harmohubPdfMeasuresPerLine'))).toBeNull();
    await ouvrir(page);
    await expect(liste(page, 'Mesures par ligne')).toHaveValue('4');
    await page.keyboard.press('Escape');                          // Échap = Annuler
    await expect(fenetre(page)).toBeHidden();
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    await liste(page, 'Mesures par ligne').selectOption('2');
    await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    expect(await page.evaluate(() => localStorage.getItem('harmohubPdfMeasuresPerLine'))).toBe('2');
    expect(await page.evaluate(() => localStorage.getItem('harmohubPdfDiagrams'))).toBe('0');
  });

  test('un second export sans rien changer ne rastérise plus rien : les pages déjà faites sont reprises @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    const stats = () => page.evaluate(() => ({ ...(window as any).app.statsPdf }));
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    await ouvrirOngletPdf(page, 'Page');
    await ouvrirOngletPdf(page, 'Une page par partie sur le PDF');
    await interrupteur(page, 'Une page par partie sur le PDF').click();
    await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    const premier = await stats();
    expect(premier.rastres).toBeGreaterThanOrEqual(3);
    await ouvrir(page);
    const debut = Date.now();
    await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    const second = await stats();
    expect(second.rastres).toBe(premier.rastres);                 // aucune page de plus rastérisée
    expect(second.cache).toBeGreaterThanOrEqual(premier.cache + 3);
    expect(Date.now() - debut).toBeLessThan(5000);
  });

  test('l\'aperçu garde l\'avance : après une pause, les pages sont déjà rastérisées quand on clique Exporter @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    // Les pages se rastérisent d'elles-mêmes quand l'aperçu ne bouge plus : on attend que le compteur ait monté puis se soit stabilisé (un moteur lent a pu commencer sur l'état d'avant le clic).
    let dernier = -1;
    await expect.poll(async () => { const r = await page.evaluate(() => (window as any).app.statsPdf?.rastres ?? 0); const stable = r >= 1 && r === dernier; dernier = r; return stable; }, { timeout: 40_000, intervals: [2500] }).toBe(true);
    const avant = dernier;
    await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    expect(await page.evaluate(() => (window as any).app.statsPdf.rastres)).toBe(avant);
  });
});

const pagesPdf = (t: Telechargement) => (t.contenu.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
const pagesStructure = (page: Page) => page.locator('#pdf-apercu-feuilles .sf-page');

test.describe('Structure du morceau : une rubrique du même PDF @fichiers', () => {
  test('« Structure » est décochée au départ ; la cocher ajoute son onglet EN TÊTE et sa page avant la grille @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    await expect(interrupteur(page, STRUCTURE)).toHaveAttribute('aria-checked', 'false');
    await expect(onglet(page, 'Structure')).toBeHidden();
    await expect(pagesStructure(page)).toHaveCount(0);
    await expect(feuilles(page)).toHaveCount(1);
    await interrupteur(page, STRUCTURE).click();
    await expect(fenetre(page).getByRole('tab')).toHaveText(['Structure', 'Grille', 'Page']);
    await expect(feuilles(page)).toHaveCount(2);
    await expect(etat(page)).toHaveText('2 pages A4 · portrait');
    await expect(pagesStructure(page)).toHaveCount(1);
    // la page de structure vient avant la grille, et dit le nom du morceau et ses parties
    await expect(feuilles(page).first().locator('.sf-page')).toHaveCount(1);
    await expect(feuilles(page).first()).toContainText('Couplet');
    await expect(feuilles(page).first()).toContainText('Trois');
    await expect(feuilles(page).nth(1).locator('.print-chord-row').first()).toBeVisible();
  });

  test('la page de structure suit l\'orientation de l\'onglet Page, sur le même papier A4 @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, STRUCTURE).click();
    await interrupteur(page, DIAG).click();
    await interrupteur(page, GRILLE).click();                     // la structure seule
    await expect(interrupteur(page, STRUCTURE)).toBeDisabled();   // la dernière rubrique cochée reste
    const portrait = (await feuilles(page).first().boundingBox())!;
    await ouvrirOngletPdf(page, 'Page');
    await liste(page, 'Page').selectOption('paysage');
    await expect(etat(page)).toHaveText('1 page A4 · paysage');
    const paysage = (await feuilles(page).first().boundingBox())!;
    expect(portrait.width / portrait.height).toBeLessThan(1);
    expect(paysage.width / paysage.height).toBeGreaterThan(1);
    await expect(pagesStructure(page)).toHaveCount(1);
    const contenu = (await pagesStructure(page).first().boundingBox())!;   // et la page de structure elle-même passe en paysage, pas seulement la feuille
    expect(contenu.width / contenu.height).toBeGreaterThan(1);
  });

  test('les réglages de la structure changent l\'aperçu, et seul Exporter les confie à la feuille de structure @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    const stocke = () => page.evaluate(() => JSON.parse(localStorage.getItem('harmohub_feuille_structure') || '{}'));
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    await interrupteur(page, STRUCTURE).click();
    await onglet(page, 'Structure').click();
    const deroule = page.locator('#pdf-apercu-feuilles .sf-deroule');
    await expect(deroule).toHaveCount(1);
    await fenetre(page).getByRole('switch', { name: 'Déroulé (structure)' }).click();
    await expect(deroule).toHaveCount(0);                         // l'aperçu suit
    await fenetre(page).getByRole('combobox', { name: 'Colonnes', exact: true }).selectOption('2');
    await expect(page.locator('#pdf-apercu-feuilles .sf-col2')).toHaveCount(1);
    await fenetre(page).getByRole('button', { name: 'Annuler' }).click();
    expect((await stocke()).deroule).toBeUndefined();             // rien n'est retenu
    expect(await page.evaluate(() => (window as any).app.pdfStructure)).toBe(false);
    await ouvrir(page);
    await interrupteur(page, STRUCTURE).click();
    await onglet(page, 'Structure').click();
    await expect(fenetre(page).getByRole('switch', { name: 'Déroulé (structure)' })).toHaveAttribute('aria-checked', 'true');
    await fenetre(page).getByRole('switch', { name: 'Déroulé (structure)' }).click();
    await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    expect((await stocke()).deroule).toBe(false);                 // la feuille de structure reprend le réglage
    expect(await page.evaluate(() => localStorage.getItem('harmohubPdfStructure'))).toBe('1');
    await ouvrir(page);
    await expect(interrupteur(page, STRUCTURE)).toHaveAttribute('aria-checked', 'true');   // retenu d'un export au suivant
  });

  test('le vrai PDF compte la page de structure en plus, et sans la rubrique il est celui d\'avant @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, DIAG).click();
    const sans = await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    await ouvrir(page);
    await interrupteur(page, STRUCTURE).click();
    const avec = await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    expect(pagesPdf(avec)).toBe(pagesPdf(sans) + 1);
    // Où chaque image est posée (matrice « cm » de la page) : la structure occupe la feuille ENTIÈRE (marges comprises), la grille garde les marges de 10 mm.
    const images = [...avec.contenu.toString('latin1').matchAll(/([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm/g)].map(m => ({ largeur: parseFloat(m[1]), x: parseFloat(m[3]) }));
    expect(images.length).toBeGreaterThanOrEqual(2);
    expect(images[0].largeur).toBeCloseTo(595.28, 0);
    expect(images[0].x).toBe(0);
    expect(images[1].x).toBeGreaterThan(20);
  });

  test('téléphone : la rubrique Structure s\'atteint et se règle au doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await interrupteur(page, STRUCTURE).click();
    await onglet(page, 'Structure').click();
    await expect(fenetre(page).getByRole('switch', { name: 'Déroulé (structure)' })).toBeVisible();
    await expect(pagesStructure(page)).toHaveCount(1);
  });
});

test.describe('Diagrammes du PDF : piano, guitare ou les deux @fichiers', () => {
  test('le choix des instruments change l\'aperçu, et la guitare dit « Doigté par défaut » tant qu\'on n\'a pas choisi le sien @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(3) }], 'Instruments') });
    await ouvrir(page);
    await ouvrirOngletPdf(page, 'Instruments');
    await expect(liste(page, 'Instruments').locator('option')).toHaveText(['Piano', 'Guitare', 'Piano et guitare']);
    await expect(liste(page, 'Instruments')).toHaveValue('piano');
    const claviers = page.locator('#pdf-apercu-feuilles .print-diagrams svg');
    const origine = page.locator('#pdf-apercu-feuilles .print-guitar-origine');
    await expect(claviers).toHaveCount(3);
    await expect(origine).toHaveCount(0);
    await liste(page, 'Instruments').selectOption('les-deux');
    await expect(claviers).toHaveCount(6);
    await expect(origine).toHaveText(['Doigté par défaut', 'Doigté par défaut', 'Doigté par défaut']);
    await liste(page, 'Instruments').selectOption('guitare');
    await expect(claviers).toHaveCount(3);
    await expect(origine).toHaveCount(3);
    await interrupteur(page, DIAG).click();                       // sans diagrammes, l'onglet disparaît et ses réglages sont grisés
    await expect(onglet(page, 'Diagrammes')).toBeHidden();
    await expect(page.locator('#pdf-opt-diag-instruments')).toBeDisabled();
  });

  test('un doigté que l\'utilisateur a fixé est marqué « Mon doigté », les autres « par défaut » @ordinateur', async ({ ouvrirAppli }) => {
    const base = reglagesMorceau([{ titre: 'Couplet', accords: accordsN(2) }], 'Mien');
    const prog = JSON.parse(base.myProgression);
    prog.sections[0].chords[0].guitarLock = [null, 3, 2, 0, 1, 0];   // le C verrouillé au cadenas
    const reglages = { ...base, myProgression: JSON.stringify(prog) };
    const page = await ouvrirAppli({ reglages });
    await ouvrir(page);
    await ouvrirOngletPdf(page, 'Instruments');
    await liste(page, 'Instruments').selectOption('guitare');
    await expect(page.locator('#pdf-apercu-feuilles .print-guitar-origine')).toHaveText(['Mon doigté', 'Doigté par défaut']);
  });

  test('un accord que « Rapprocher » a renversé pour le piano garde à la guitare sa forme ouverte, dite une seule fois ; un renversement choisi garde la sienne @ordinateur', async ({ ouvrirAppli }) => {
    // Quatre do majeur : fondamental, rapproché (2e renversement, voulu pour le piano), fondamental, 1er renversement choisi à la main ; puis un la mineur rapproché.
    const base = reglagesMorceau([{ titre: 'Couplet', accords: ['C', 'C', 'C', 'C', 'A'].map(root => ({ root, quality: root === 'A' ? 'min' : 'maj' })) }], 'Rapproché');
    const prog = JSON.parse(base.myProgression), [, b, , d, e] = prog.sections[0].chords;
    [b, e].forEach(x => Object.assign(x, { inversion: 2, octave: 2, enchaine: '2:2' })); Object.assign(d, { inversion: 1, octave: 3 });
    const page = await ouvrirAppli({ reglages: { ...base, myProgression: JSON.stringify(prog) } });
    const noms = page.locator('#pdf-apercu-feuilles .print-piano-label');
    await ouvrir(page);
    await ouvrirOngletPdf(page, 'Instruments');
    await expect(noms).toHaveText(['C O3', 'C O2-R2', 'C O3-R1', 'Am O2-R2']);                 // au piano, trois façons de jouer do
    await liste(page, 'Instruments').selectOption('guitare');
    await expect(noms).toHaveText(['C O3', 'C O3-R1', 'Am O3']);
    await liste(page, 'Instruments').selectOption('les-deux');
    await expect(noms).toHaveCount(4);
    const manches = await page.locator('#pdf-apercu-feuilles .print-guitar-bloc svg').evaluateAll(l => l.map(x => x.innerHTML));
    expect(manches[1]).toBe(manches[0]);
    expect(manches[2]).not.toBe(manches[0]);
  });

  test('le choix est retenu d\'un export au suivant @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await ouvrirOngletPdf(page, 'Instruments');
    await liste(page, 'Instruments').selectOption('les-deux');
    await telecharger(page, () => fenetre(page).getByRole('button', { name: 'Exporter', exact: true }).click());
    await ouvrir(page);
    await ouvrirOngletPdf(page, 'Instruments');
    await expect(liste(page, 'Instruments')).toHaveValue('les-deux');
  });
});

test.describe('Fenêtre d\'export PDF au téléphone @fichiers', () => {
  test('les réglages, l\'aperçu et les boutons tiennent à l\'écran, atteignables au doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await ouvrir(page);
    await expect(feuilles(page).first()).toBeVisible();
    await expect(onglet(page, 'Page')).toBeVisible();
    await onglet(page, 'Page').click();
    await expect(liste(page, 'Page')).toBeVisible();
    await expect(fenetre(page).getByRole('button', { name: 'Exporter', exact: true })).toBeInViewport();
    const largeurFeuille = (await feuilles(page).first().boundingBox())!.width;
    expect(largeurFeuille).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});
