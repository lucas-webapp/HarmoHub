// MODULE « repetition » — L'ÉCRAN DE RÉPÉTITION (28/12, lot 7 de la revue « musicien professionnel ») : « hors ligne, gros caractères, écran qui reste allumé, liste de concert ».
// Un écran en lecture seule, ouvert par le menu du morceau, à l'ordinateur comme au téléphone. Ici : ce qu'on y lit, comment on y tourne les pages, la liste, et que rien ne bouge derrière.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { estMobile } from '../grille/aide-grille';
import { choisirDansMenuMorceau, etat, titre, toast } from '../fichiers/aide-fichiers';
import { ouvrirDans, connecter, emailDe, documentCloud, nouvelAppareil, attendreNomsLocaux, attendreSynchronise, ouvrirMorceauDeLaListe } from '../synchro/aide-synchro';

type Ac = { root: string; quality: string; beats: number; bass?: string };
const ac = (root: string, quality: string, beats = 4, bass?: string): Ac => ({ root, quality, beats, inversion: 0, drop: 'none', octave: 3, ...(bass ? { bass } : {}) } as Ac);
const DEMO = {
  id: 'r-demo', name: 'Démo', root: 'D', mode: 'maj', bpm: 120, timeSig: '4/4', groove: 'straight', savedAt: 1000,
  sections: [
    { sid: 's1', title: 'Couplet', chords: [ac('B', 'min'), ac('G', 'maj'), ac('D', 'maj', 6), ac('A', 'dom7', 2)] },
    { sid: 's2', title: 'Refrain', chords: [ac('G', 'maj', 2), ac('A', 'maj', 2), ac('D', 'maj', 8)] },
    { sid: 's3', title: 'Pont', timeSig: '3/4', bpm: 90, chords: [ac('G', 'maj', 3), ac('A', 'maj', 3)] },
  ],
  structure: [
    { id: 'i1', sid: 's1', rep: 1, notes: [{ texte: 'Guitare seule' }] }, { id: 'i2', sid: 's2', rep: 2, notes: [] },
    { id: 'i3', sid: 's1', rep: 1, notes: [] }, { id: 'i4', sid: 's3', rep: 1, notes: [] }, { id: 'i5', sid: 's2', rep: 1, label: 'Refrain final', notes: [] },
  ],
};
const LONG = { id: 'r-long', name: 'Longue route', root: 'C', mode: 'min', bpm: 140, timeSig: '4/4', groove: 'straight', savedAt: 900,
  sections: Array.from({ length: 8 }, (_, k) => ({ title: `Tour ${k + 1}`, chords: ['C', 'F', 'G', 'C', 'C', 'F', 'G', 'C'].map(r => ac(r, 'min7')) })) };
const VALSE = { id: 'r-valse', name: 'Valse', root: 'F', mode: 'maj', bpm: 96, timeSig: '3/4', groove: 'straight', savedAt: 800, sections: [{ title: '', chords: [ac('F', 'maj', 3), ac('A#', 'maj', 3)] }] };
const PAROLES = { songId: 'r-demo', songName: 'Démo', savedAt: 1, sections: [{ sid: 's1', title: 'Couplet', lyricsHtml: 'Le soir descend<br>Encore un peu', chordSymbols: ['Bm', 'G', 'D', 'A7'],
  placements: [{ type: 'char', charIndex: 3, chordIndex: 0 }, { type: 'char', charIndex: 10, chordIndex: 1 }] }] };

function reglages(plus: Record<string, string> = {}, demo: object = DEMO): Record<string, string> {
  return {
    harmohubSongs: JSON.stringify([demo, LONG, VALSE]), harmohubCurrentSongId: 'r-demo',
    myProgression: JSON.stringify({ sections: (demo as typeof DEMO).sections, structure: (demo as typeof DEMO).structure }), ...plus,
  };
}
const CONCERT = (...ids: string[]) => ({ harmohubConcerts: JSON.stringify([{ id: 'c1', nom: 'Samedi', morceaux: ids }]) });
const ecran = (page: Page) => page.getByRole('dialog', { name: 'Répétition' });
const nom = (page: Page) => page.locator('#rep-nom');
const corps = (page: Page) => page.locator('#rep-corps');
const agir = (page: Page, l: ReturnType<Page['locator']>) => (estMobile(page) ? l.tap() : l.click());
const suivant = (page: Page) => page.locator('#rep-suivant');
const precedent = (page: Page) => page.locator('#rep-precedent');
const rang = (page: Page) => page.locator('#rep-rang');
const liste = (page: Page) => ecran(page).getByRole('region', { name: 'Liste de concert' });
const rangees = (page: Page) => liste(page).locator('.rep-l-rangee .rep-l-titre');
async function ouvrir(page: Page) { await choisirDansMenuMorceau(page, 'Répétition'); await expect(ecran(page)).toBeVisible(); }
// Ce qu'on lit : une ligne par partie, « Titre [×n] [écart] : mesure | mesure ».
const lire = (page: Page) => corps(page).locator('.rep-partie').evaluateAll(l => l.map(s => {
  const t = [...s.querySelectorAll('h3 span')].map(e => e.textContent).join(' ');
  return `${t} : ${[...s.querySelectorAll('.rep-mesure')].map(m => [...m.querySelectorAll('.rep-accord')].map(a => a.querySelector('b')?.textContent ?? a.textContent).join(' ').trim()).join(' | ')}`;
}));
const px = (page: Page) => corps(page).evaluate(e => parseFloat(getComputedStyle(e).fontSize));
const colonnes = (page: Page) => corps(page).locator('.rep-mesures').first().evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length);

test.describe('Répétition @repetition', () => {
  test('le morceau s\'affiche en gros, dans l\'ordre de sa structure ; Fermer rend la grille telle quelle @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages() });
    const avant = await page.evaluate(() => localStorage.getItem('myProgression'));
    await ouvrir(page);
    await expect(nom(page)).toHaveText('Démo');
    await expect(page.locator('#rep-infos')).toHaveText('D majeur · 120 BPM · 4/4');
    expect(await lire(page)).toEqual([
      'Couplet : Bm | G | D | – A7',
      'Refrain ×2 : G A | D | %',
      'Couplet : Bm | G | D | – A7',
      'Pont 3/4 · 90 BPM : G | A',
      'Refrain final : G A | D | %',
    ]);
    await expect(corps(page).locator('.rep-note')).toHaveText(['Guitare seule']);
    expect(await px(page)).toBe(estMobile(page) ? 27 : 40);
    expect(await colonnes(page)).toBe(estMobile(page) ? 2 : 4);
    expect(await corps(page).evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
    await agir(page, ecran(page).getByRole('button', { name: 'Quitter la répétition' }));
    await expect(ecran(page)).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('myProgression'))).toBe(avant);
    await expect(etat(page)).toContainText('Enregistré');
  });

  test('« Paroles » : chaque accord au-dessus de sa syllabe, une partie sans texte garde ses accords ; grisé si le morceau n\'en a pas', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages({ 'harmohub_lyrics_v1_id-r-demo': JSON.stringify(PAROLES), ...CONCERT('r-demo', 'r-valse') }) });
    await ouvrir(page);
    const bouton = ecran(page).getByRole('button', { name: 'Paroles', exact: true });
    await agir(page, bouton);
    await expect(bouton).toHaveAttribute('aria-pressed', 'true');
    const premiere = corps(page).locator('.rep-partie').first();
    expect(await premiere.locator('.rep-ligne').evaluateAll(l => l.map(p => [...p.querySelectorAll('.rep-bout')].map(b => { const a = b.querySelector('b')?.textContent?.trim(); return (a ? `[${a}]` : '') + b.lastElementChild!.textContent; }).join('')))).toEqual(['Le [Bm]soir de[G]scend', 'Encore un peu']);
    // à l'écran : « Bm » commence au même endroit que « soir », et au-dessus
    const bout = premiere.locator('.rep-bout').filter({ hasText: 'soir' });
    const a = (await bout.locator('b').boundingBox())!, m = (await bout.locator('span').boundingBox())!;
    expect(Math.abs(a.x - m.x)).toBeLessThan(1); expect(a.y + a.height).toBeLessThanOrEqual(m.y + 1);
    await expect(corps(page).locator('.rep-partie').nth(1).locator('.rep-mesure')).toHaveCount(3);      // le refrain n'a pas de texte
    await agir(page, suivant(page));
    await expect(nom(page)).toHaveText('Valse');
    await expect(bouton).toBeDisabled();
    await expect(corps(page).locator('.rep-mesure')).toHaveCount(2);
    await agir(page, precedent(page));
    await expect(bouton).toHaveAttribute('aria-pressed', 'true');                                       // le choix reste d'un morceau à l'autre
  });

  test('A− et A+ : le texte change de taille, les mesures passent par quatre, deux ou une, et la taille est retenue', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages() });
    await ouvrir(page);
    const plus = ecran(page).getByRole('button', { name: 'Texte plus grand' }), moins = ecran(page).getByRole('button', { name: 'Texte plus petit' });
    const depart = await px(page), vues = new Set<number>();
    for (let k = 0; k < 7 && await plus.isEnabled(); k++) { await agir(page, plus); vues.add(await colonnes(page)); expect(await corps(page).evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); }
    expect(await px(page)).toBe(58);
    await expect(plus).toBeDisabled();
    for (let k = 0; k < 7 && await moins.isEnabled(); k++) { await agir(page, moins); vues.add(await colonnes(page)); }
    expect(await px(page)).toBe(18);
    expect([...vues].every(n => [1, 2, 4].includes(n))).toBe(true);
    expect(vues.size).toBeGreaterThanOrEqual(estMobile(page) ? 2 : 1);
    await agir(page, plus);
    expect(await px(page)).toBe(22);
    expect(depart).not.toBe(22);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    await ouvrir(page);
    expect(await px(page)).toBe(22);
  });

  test('la liste de concert : cocher des morceaux, les ranger, en retirer un, passer au suivant ; elle est là au rechargement @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages() });
    await ouvrir(page);
    await expect(page.locator('#rep-pied')).toBeHidden();                                               // sans liste, rien à parcourir
    await agir(page, ecran(page).getByRole('button', { name: 'Liste de concert' }));
    for (const n of ['Valse', 'Démo', 'Longue route']) await agir(page, liste(page).getByRole('checkbox', { name: n }));
    await expect(liste(page).getByRole('checkbox', { name: 'Valse' })).toBeChecked();
    await agir(page, liste(page).getByRole('button', { name: 'Terminé' }));
    await expect(rangees(page)).toHaveText(['Valse', 'Démo', 'Longue route']);                          // dans l'ordre où on les a cochés
    await agir(page, liste(page).getByRole('button', { name: 'Monter Longue route' }));
    await agir(page, liste(page).getByRole('button', { name: 'Descendre Valse' }));
    await expect(rangees(page)).toHaveText(['Longue route', 'Valse', 'Démo']);
    await agir(page, liste(page).getByRole('button', { name: 'Retirer Valse de la liste' }));
    await expect(rangees(page)).toHaveText(['Longue route', 'Démo']);
    await expect(rang(page)).toHaveText('2 / 2');
    await agir(page, liste(page).getByRole('button', { name: /^1\s*Longue route/ }));
    await expect(nom(page)).toHaveText('Longue route');
    if (estMobile(page)) await expect(liste(page)).toBeHidden();                                        // au téléphone, la liste couvrait le morceau
    await expect(precedent(page)).toBeDisabled();
    await expect(suivant(page)).toContainText('Démo');
    await agir(page, suivant(page));
    await expect(nom(page)).toHaveText('Démo');
    await expect(suivant(page)).toBeDisabled();
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    await ouvrir(page);
    await expect(rang(page)).toHaveText('2 / 2');
    await expect(precedent(page)).toContainText('Longue route');
  });

  test('plusieurs listes : en créer une, la nommer, passer de l\'une à l\'autre, en supprimer une et l\'annuler', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages(CONCERT('r-valse', 'r-demo')) });
    await ouvrir(page);
    await agir(page, ecran(page).getByRole('button', { name: 'Liste de concert' }));
    const champ = liste(page).getByRole('textbox', { name: 'Nom de la liste' }), choix = liste(page).getByRole('combobox', { name: 'Choisir une liste' });
    await expect(champ).toHaveValue('Samedi');
    await expect(choix).toBeHidden();
    await agir(page, liste(page).getByRole('button', { name: 'Nouvelle liste' }));
    await expect(champ).toBeFocused();
    await champ.fill('Dimanche'); await champ.press('Enter');
    await agir(page, liste(page).getByRole('checkbox', { name: 'Longue route' }));
    await expect(champ).toHaveValue('Dimanche');
    await expect(rang(page)).toHaveText('1 morceau');                                                   // le morceau affiché n'est pas dans cette liste : « suivant » mène au premier
    await expect(suivant(page)).toContainText('Longue route');
    await choix.selectOption({ label: 'Samedi' });
    await expect(rangees(page)).toHaveText(['Valse', 'Démo']);
    await agir(page, liste(page).getByRole('button', { name: 'Supprimer cette liste' }));
    await expect(champ).toHaveValue('Dimanche');
    await agir(page, toast(page).getByRole('button', { name: 'Annuler' }));
    await expect(champ).toHaveValue('Samedi');
    await expect(rangees(page)).toHaveText(['Valse', 'Démo']);
  });

  test('une pédale ou le clavier : Page suivante descend, puis passe au morceau suivant ; les raccourcis de la grille se taisent @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages(CONCERT('r-long', 'r-demo')) });
    await page.locator('#progression-sections .grid-cell[data-section="0"][data-index="0"]').click();
    const avant = await page.evaluate(() => localStorage.getItem('myProgression'));
    await ouvrir(page);
    await page.keyboard.press('Delete');
    await page.keyboard.press('ArrowLeft');                                                             // tout en haut : le morceau d'avant, par sa fin
    await expect(nom(page)).toHaveText('Longue route');
    const haut = () => corps(page).evaluate(e => Math.round(e.scrollTop)), max = await corps(page).evaluate(e => e.scrollHeight - e.clientHeight);
    expect(max).toBeGreaterThan(400);
    expect(await haut()).toBeGreaterThanOrEqual(max - 1);
    await page.keyboard.press('PageDown');
    await expect(nom(page)).toHaveText('Démo');
    expect(await haut()).toBe(0);
    await page.keyboard.press('PageUp');
    await page.keyboard.press('PageUp');                                                                // une page plus haut, sans changer de morceau
    await expect.poll(haut).toBeLessThan(max - 200);
    await expect(nom(page)).toHaveText('Longue route');
    await page.keyboard.press('Space');
    await expect.poll(haut).toBeGreaterThanOrEqual(max - 1);
    expect(await page.evaluate(() => (window as any).Tone.Transport.state)).toBe('stopped');            // Espace tourne la page, il ne lance pas la lecture
    await page.keyboard.press('Escape');
    await expect(ecran(page)).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('myProgression'))).toBe(avant);               // Suppr n'a rien effacé derrière
  });

  test('l\'écran est tenu allumé tant qu\'on répète, repris quand on revient sur la page, rendu à la fermeture', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages() });
    await page.evaluate(() => {
      const w = window as any; w.__verrous = [];
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async (t: string) => { const v = { type: t, released: false, release: async () => { v.released = true; } }; w.__verrous.push(v); return v; } } });
    });
    const tenus = () => page.evaluate(() => (window as any).__verrous.map((v: any) => `${v.type}${v.released ? ' rendu' : ''}`));
    await ouvrir(page);
    await expect.poll(tenus).toEqual(['screen']);
    await page.evaluate(() => { (window as any).__verrous[0].released = true; document.dispatchEvent(new Event('visibilitychange')); });   // le navigateur le reprend quand on quitte la page
    await expect.poll(tenus).toEqual(['screen rendu', 'screen']);
    await agir(page, ecran(page).getByRole('button', { name: 'Quitter la répétition' }));
    await expect.poll(tenus).toEqual(['screen rendu', 'screen rendu']);
  });

  test('lire un autre morceau ne l\'ouvre pas : le morceau en cours et ses modifications non enregistrées restent là', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages(CONCERT('r-demo', 'r-valse')) });
    const champ = page.getByRole('textbox', { name: 'Partie', exact: true }).first();
    await champ.fill('Intro'); await champ.press('Enter');
    await expect(etat(page)).toContainText('Non enregistré');
    await ouvrir(page);
    await expect(corps(page).locator('h3').first()).toContainText('Intro');                             // ce qui est à l'écran, enregistré ou non
    await agir(page, suivant(page));
    await expect(nom(page)).toHaveText('Valse');
    await expect(corps(page).locator('.rep-accord b')).toHaveText(['F', 'B♭']);
    await agir(page, ecran(page).getByRole('button', { name: 'Quitter la répétition' }));
    await expect(titre(page)).toContainText('Démo');
    await expect(champ).toHaveValue('Intro');
    await expect(etat(page)).toContainText('Non enregistré');
  });

  test('capo : la forme à jouer sous l\'accord, guitare affichée ; sans la guitare, le nom seul', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages({ harmohubShowGuitar: '1' }, { ...DEMO, capo: 2 }) });
    await ouvrir(page);
    await expect(page.locator('#rep-infos')).toHaveText('D majeur · 120 BPM · 4/4 · Capo 2');
    await expect(corps(page).locator('.rep-partie').first().locator('small')).toHaveText(['Am', 'F', 'C', 'G7']);
    await agir(page, ecran(page).getByRole('button', { name: 'Quitter la répétition' }));
    await agir(page, page.locator('#toggle-viz-guitar'));
    await ouvrir(page);
    await expect(corps(page).locator('.rep-accord small')).toHaveCount(0);
  });

  test('les commandes se touchent : 44 px au téléphone, et la liste couvre l\'écran @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglages(CONCERT('r-demo', 'r-valse')) });
    await ouvrir(page);
    await ecran(page).getByRole('button', { name: 'Liste de concert' }).tap();
    const petits = await ecran(page).locator('button:visible, input:visible').evaluateAll(l => l.map(e => [e.id || e.getAttribute('aria-label') || e.textContent, e.getBoundingClientRect().height] as const).filter(x => x[1] < 42));
    expect(petits).toEqual([]);
    const l = (await liste(page).boundingBox())!;
    expect(l.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1);
  });

  test('la liste faite sur un appareil arrive sur l\'autre @critique', async ({ browser, garde }, testInfo) => {
    test.setTimeout(120_000);                                                                           // deux appareils et deux connexions
    const email = emailDe(testInfo, 'concert');
    const A = await nouvelAppareil(browser, testInfo, garde.bloquees), B = await nouvelAppareil(browser, testInfo, garde.bloquees);
    try {
      const a = await ouvrirDans(A, { bibliotheque: reglages() });
      const uid = await connecter(a, email);
      await attendreSynchronise(a);
      await ouvrir(a);
      await agir(a, ecran(a).getByRole('button', { name: 'Liste de concert' }));
      for (const n of ['Valse', 'Démo']) await agir(a, liste(a).getByRole('checkbox', { name: n }));
      await expect.poll(async () => JSON.stringify(await documentCloud(uid, 'harmohub')), { timeout: 20_000 }).toContain('harmohubConcerts');
      const b = await ouvrirDans(B, {});
      await b.evaluate(() => { (window as any).memePage = true; });
      await connecter(b, email);
      await attendreSynchronise(b);
      await attendreNomsLocaux(b, ['Démo', 'Longue route', 'Valse']);
      await ouvrirMorceauDeLaListe(b, 'Valse');
      await ouvrir(b);
      await expect(rang(b)).toHaveText('1 / 2');
      await expect(suivant(b)).toContainText('Démo');
      await agir(a, liste(a).getByRole('checkbox', { name: 'Longue route' }));       // ajouté d'un côté, il apparaît de l'autre, écran déjà ouvert
      await expect(rang(b)).toHaveText('1 / 3', { timeout: 20_000 });
      expect(await b.evaluate(() => (window as any).memePage)).toBe(true);          // une liste reçue ne recharge pas la page
    } finally { await A.close(); await B.close(); }
  });
});
