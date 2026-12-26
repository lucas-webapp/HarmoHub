// MODULE « fichiers » — nouvelles options du PDF de la grille (retour de l'utilisateur du 09/12) : LARGEUR des cases (en plus de leur hauteur), diagrammes (taille et nombre par
// ligne, en plus de « afficher ou non »), UNE PAGE PAR PARTIE, et les PAROLES sur des pages à part, accords au-dessus des mots.
// On compte les pages du vrai PDF téléchargé ; pour la taille des diagrammes et le texte des paroles, on relit ce que la page a construit (`buildPrintExportHtml`).
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { choisirDansMenuFichiers, telecharger, Telechargement, ouvrirOngletPdf } from './aide-fichiers';
import { reglagesMorceau } from '../grille/aide-grille';

const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const accordsN = (n: number) => Array.from({ length: n }, (_, i) => ({ root: ROOTS[i % 7], quality: i >= 7 ? 'min' : '' }));
const pagesPdf = (t: Telechargement) => (t.contenu.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
const fenetre = (page: Page) => page.getByRole('dialog', { name: 'Exporter en PDF' });
const liste = (page: Page, nom: string) => fenetre(page).getByRole('combobox', { name: nom, exact: true });
const interrupteur = (page: Page, nom: string) => fenetre(page).getByRole('switch', { name: nom });

type Reglages = { largeur?: string; mesures?: string; diagrammes?: boolean; diagTaille?: string; diagLigne?: string; saut?: boolean; paroles?: boolean; page?: string };
async function regler(page: Page, o: Reglages) {
  const f = fenetre(page);
  const poser = async (nom: string, voulu: boolean) => { if (nom.startsWith('Une page')) await ouvrirOngletPdf(page, nom); const s = interrupteur(page, nom); if ((await s.getAttribute('aria-checked')) !== String(voulu)) await s.click(); };
  await poser('Diagrammes des accords sur le PDF', o.diagrammes ?? false);
  await poser('Une page par partie sur le PDF', o.saut ?? false);
  if (o.paroles !== undefined) await poser('Paroles sur le PDF', o.paroles);
  if (o.page) { await ouvrirOngletPdf(page, 'Page'); await liste(page, 'Page').selectOption(o.page); }
  if (o.largeur) { await ouvrirOngletPdf(page, 'Largeur des cases'); await liste(page, 'Largeur des cases').selectOption(o.largeur); }
  if (o.mesures) { await ouvrirOngletPdf(page, 'Mesures par ligne'); await liste(page, 'Mesures par ligne').selectOption(o.mesures); }
  if (o.diagTaille) { await ouvrirOngletPdf(page, 'Taille des diagrammes'); await liste(page, 'Taille des diagrammes').selectOption(o.diagTaille); }
  if (o.diagLigne) { await ouvrirOngletPdf(page, 'Diagrammes par ligne'); await liste(page, 'Diagrammes par ligne').selectOption(o.diagLigne); }
  return f;
}
async function exporter(page: Page, o: Reglages = {}) {
  await choisirDansMenuFichiers(page, /Exporter en PDF/);
  const f = await regler(page, o);
  return telecharger(page, () => f.getByRole('button', { name: 'Exporter', exact: true }).click());
}
const construit = (page: Page) => page.evaluate(() => (window as any).app.buildPrintExportHtml() as { gridInner: string; voicingsInner: string; parolesInner: string });

const longMorceau = () => reglagesMorceau([
  { titre: 'Couplet', accords: accordsN(24) }, { titre: 'Refrain', accords: accordsN(24) }, { titre: 'Pont', accords: accordsN(24) },
], 'Long');
const troisParties = () => reglagesMorceau([
  { titre: 'Couplet', accords: accordsN(4) }, { titre: 'Refrain', accords: accordsN(4) }, { titre: 'Pont', accords: accordsN(4) },
], 'Trois');

// Les paroles d'un morceau enregistré : la session que la page Paroles écrit, rangée par l'identifiant du morceau (« e2e-1 »). Deux lignes ; C posé sur la première lettre,
// Am sur la 9e (« Bonjour tout le monde » : le « t » de tout).
const parolesDe = (lignes: string[], placements: object[] = []) => ({
  'harmohub_lyrics_v1_id-e2e-1': JSON.stringify({
    songName: 'Chanson', savedAt: Date.now(),
    sections: [{ sid: null, lyricsHtml: lignes.join('<br>'), placements, repeatCount: 1, chordSymbols: ['C', 'Am'] }],
    reserve: [],
  }),
});
const AVEC_ACCORDS = [{ type: 'char', charIndex: 0, chordIndex: 0 }, { type: 'char', charIndex: 8, chordIndex: 1 }];

test.describe('Options du PDF de la grille @fichiers', () => {
  // Presque chaque test fabrique un ou plusieurs vrais PDF : 10 à 13 s pièce sur WebKit au calme, le double machine chargée. Les 45 s communes n'y laissaient aucune marge (CI du 26/12).
  test.describe.configure({ timeout: 90_000 });
  test('la boîte propose la largeur des cases, la taille et le nombre des diagrammes, une page par partie et les paroles @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await expect(liste(page, 'Largeur des cases')).toHaveValue('auto');
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await expect(liste(page, 'Largeur des cases').locator('option')).toHaveText(['Adapter', 'Étroite (25 mm)', 'Moyenne (35 mm)', 'Large (50 mm)', 'Très large (70 mm)']);
    await ouvrirOngletPdf(page, 'Taille des diagrammes');
    await expect(liste(page, 'Taille des diagrammes')).toHaveValue('normaux');
    await ouvrirOngletPdf(page, 'Taille des diagrammes');
    await expect(liste(page, 'Taille des diagrammes').locator('option')).toHaveText(['Petits', 'Normaux', 'Grands']);
    await ouvrirOngletPdf(page, 'Diagrammes par ligne');
    await expect(liste(page, 'Diagrammes par ligne')).toHaveValue('3');
    await ouvrirOngletPdf(page, 'Diagrammes par ligne');
    await expect(liste(page, 'Diagrammes par ligne').locator('option')).toHaveText(['2', '3', '4', '5', '6']);
    await ouvrirOngletPdf(page, 'Une page par partie sur le PDF');
    await expect(interrupteur(page, 'Une page par partie sur le PDF')).toHaveAttribute('aria-checked', 'false');
    await expect(interrupteur(page, 'Paroles sur le PDF')).toBeDisabled();   // ce morceau n'a pas de paroles
  });

  test('largeur des cases : « Mesures par ligne » se grise et affiche ce qui en découle (page portrait : 3 à 50 mm, 5 à 35 mm ; paysage : 5 et 7) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toBeEnabled();
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await liste(page, 'Largeur des cases').selectOption('large');
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toBeDisabled();
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toHaveValue('3');
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await liste(page, 'Largeur des cases').selectOption('moyenne');
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toHaveValue('5');
    await ouvrirOngletPdf(page, 'Page');
    await liste(page, 'Page').selectOption('paysage');
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toHaveValue('7');
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await liste(page, 'Largeur des cases').selectOption('auto');
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toBeEnabled();
  });

  test('des cases plus larges tiennent moins par ligne : un long morceau prend plus de pages en « très large » qu\'en « étroite » @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: longMorceau() });
    const etroite = await exporter(page, { largeur: 'etroite' });
    const large = await exporter(page, { largeur: 'tres-large' });
    expect(pagesPdf(large)).toBeGreaterThan(pagesPdf(etroite));
  });

  test('« Mesures par ligne » garde la main tant qu\'aucune largeur n\'est choisie, et le choix d\'une largeur ne le retient pas @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: longMorceau() });
    await exporter(page, { mesures: '2' });
    await exporter(page, { largeur: 'etroite' });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await expect(liste(page, 'Largeur des cases')).toHaveValue('etroite');
    await ouvrirOngletPdf(page, 'Largeur des cases');
    await liste(page, 'Largeur des cases').selectOption('auto');
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(liste(page, 'Mesures par ligne')).toHaveValue('2');   // le choix de « 2 » n'a pas été écrasé par la valeur qui découlait de « étroite »
  });

  test('une page par partie : trois parties font trois pages, et sans l\'option une seule @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    expect(pagesPdf(await exporter(page, { saut: false }))).toBe(1);
    expect(pagesPdf(await exporter(page, { saut: true }))).toBe(3);
  });

  test('une page par partie : une partie trop longue pour une page se coupe quand même, et celle qui tient reste sur la sienne @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Court', accords: accordsN(4) }, { titre: 'Long', accords: accordsN(120) }], 'Mixte') });
    expect(pagesPdf(await exporter(page, { saut: true, mesures: '2' }))).toBeGreaterThanOrEqual(3);   // Court (1) + Long coupé (au moins 2)
  });

  // UN SEUL TEST JUSQU'AU 26/12, coupé en deux : sur WebKit il durait 40 à 45 s pour une limite de 45 (14 s de réglages, puis 10 à 13 s par vrai PDF), et la CI a fini par le voir
  // rouge trois fois de suite. Moins d'accords n'aurait rien donné : à huit, « grands » tient aussi sur une page et la comparaison ne prouve plus rien.
  test('diagrammes : sans eux, taille et nombre par ligne sont grisés ; rallumés, ils se règlent @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(14) }], 'Diag') });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await interrupteur(page, 'Diagrammes des accords sur le PDF').click();   // éteint (il était allumé) : l'onglet disparaît et ses réglages sont grisés
    await expect(fenetre(page).getByRole('tab', { name: 'Diagrammes', exact: true })).toBeHidden();
    await expect(page.locator('#pdf-opt-diag-taille')).toBeDisabled();
    await expect(page.locator('#pdf-opt-diag-ligne')).toBeDisabled();
    await interrupteur(page, 'Diagrammes des accords sur le PDF').click();   // rallumé
    await ouvrirOngletPdf(page, 'Taille des diagrammes');
    await expect(liste(page, 'Taille des diagrammes')).toBeEnabled();
    await expect(liste(page, 'Diagrammes par ligne')).toBeEnabled();
    await fenetre(page).getByRole('button', { name: 'Annuler' }).click();
  });

  test('diagrammes : plus grands et moins par ligne = plus de pages @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(14) }], 'Diag') });
    const serre = await exporter(page, { diagrammes: true, diagTaille: 'petits', diagLigne: '6' });
    const large = await exporter(page, { diagrammes: true, diagTaille: 'grands', diagLigne: '2' });
    expect(pagesPdf(large)).toBeGreaterThan(pagesPdf(serre));
  });

  test('taille des diagrammes : petits < normaux < grands (largeur du dessin) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(4) }], 'Taille') });
    const largeur = async (taille: string) => {
      await exporter(page, { diagrammes: true, diagTaille: taille });
      const { voicingsInner } = await construit(page);
      return Number((voicingsInner.match(/<svg[^>]*\swidth="([\d.]+)"/) || [])[1]);
    };
    const [p, n, g] = [await largeur('petits'), await largeur('normaux'), await largeur('grands')];
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(n);
    expect(n).toBeLessThan(g);
  });

  test('paroles : une page à part, les accords sur une ligne AU-DESSUS du texte, au bon endroit @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...reglagesMorceau([{ titre: 'Couplet', accords: [{ root: 'C', quality: '' }, { root: 'A', quality: 'min' }] }], 'Chanson'), ...parolesDe(['Bonjour tout le monde', 'deuxieme ligne'], AVEC_ACCORDS) } });
    const sans = await exporter(page, { paroles: false });
    const avec = await exporter(page, { paroles: true });
    expect(pagesPdf(avec)).toBe(pagesPdf(sans) + 1);
    const { parolesInner, gridInner } = await construit(page);
    expect(gridInner).not.toContain('Bonjour');
    // « C » sur la première lettre, « Am » sur la 9e : la ligne d'accords précède la ligne de texte
    expect(parolesInner).toContain('<div class="print-lyric-accords">C       Am</div><div class="print-lyric-texte">Bonjour tout le monde</div>');
    expect(parolesInner).toContain('<div class="print-lyric-texte">deuxieme ligne</div>');
    expect(parolesInner.indexOf('print-lyric-accords')).toBeLessThan(parolesInner.indexOf('Bonjour'));
  });

  test('paroles : le choix est retenu d\'un export au suivant @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...reglagesMorceau([{ titre: 'Couplet', accords: accordsN(2) }], 'Chanson'), ...parolesDe(['Une ligne']) } });
    await exporter(page, { paroles: true });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await expect(interrupteur(page, 'Paroles sur le PDF')).toHaveAttribute('aria-checked', 'true');
    await fenetre(page).getByRole('button', { name: 'Annuler' }).click();
  });

  test('sans paroles dans le morceau, l\'option « Paroles » est grisée avec la raison @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(2) }], 'Muet') });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await expect(interrupteur(page, 'Paroles sur le PDF')).toBeDisabled();
    await expect(interrupteur(page, 'Paroles sur le PDF')).toHaveAttribute('title', 'Ce morceau n\'a pas de paroles');
  });

  test('paroles : un long texte se coupe en plusieurs pages, et une ligne trop longue est coupée entre deux mots sans perdre ses accords @critique @ordinateur', async ({ ouvrirAppli }) => {
    const lignes = Array.from({ length: 70 }, (_, i) => `Ligne numero ${i + 1} de la chanson`);
    const longue = 'mot '.repeat(40).trim();   // 159 caractères : plus que la largeur d'une page portrait
    const page = await ouvrirAppli({ reglages: { ...reglagesMorceau([{ titre: 'Couplet', accords: accordsN(2) }], 'Chanson'), ...parolesDe([...lignes, longue], [{ type: 'char', charIndex: 0, chordIndex: 0 }, { type: 'char', charIndex: lignes.join('').length + 100, chordIndex: 1 }]) } });
    const t = await exporter(page, { paroles: true });
    expect(pagesPdf(t)).toBeGreaterThanOrEqual(3);   // la grille (1) + au moins deux pages de paroles
    const { parolesInner } = await construit(page);
    const blocs = parolesInner.match(/print-lyric-texte">[^<]*<\/div>/g)!;
    expect(blocs.some(b => /mot mot/.test(b))).toBe(true);
    expect(blocs.length).toBeGreaterThan(70 + 1);                                   // la ligne trop longue est devenue au moins deux lignes
    expect(parolesInner.match(/print-lyric-accords">[^<]*Am/g)).not.toBeNull();     // l'accord de la fin de la ligne longue a suivi son mot
  });

  test('le PDF ne suit PAS le zoom de l\'écran : la même grille donne la même mise en page, zoom avant ou après (EX-17, décidé le 09/12) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: longMorceau() });
    const avant = await exporter(page, { mesures: '4' });
    const gridAvant = (await construit(page)).gridInner;
    // le réglage de l'écran : le nombre de mesures par ligne de la grille affichée (ce que fait le zoom horizontal)
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Une mesure de plus par ligne' }).click();
    const apres = await exporter(page);
    expect((await construit(page)).gridInner).toBe(gridAvant);
    expect(pagesPdf(apres)).toBe(pagesPdf(avant));
  });

  test('téléphone : la boîte a les mêmes choix, atteignables au doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: troisParties() });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    for (const nom of ['Largeur des cases', 'Taille des diagrammes', 'Diagrammes par ligne']) { await ouvrirOngletPdf(page, nom); await expect(liste(page, nom)).toBeVisible(); }
    await ouvrirOngletPdf(page, 'Une page par partie sur le PDF');
    await expect(interrupteur(page, 'Une page par partie sur le PDF')).toBeVisible();
    await expect(interrupteur(page, 'Paroles sur le PDF')).toBeVisible();
  });
});
