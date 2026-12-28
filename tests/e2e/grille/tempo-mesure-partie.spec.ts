// MODULE « grille » — TEMPO ET MESURE D'UNE PARTIE (28/12, lot 6 de la revue « musicien professionnel ») : un pont à 3/4 ou un couplet plus lent ne s'écrivaient pas. Deux rangées dans le menu ⋯ de la
// partie, à côté de « Répéter » ; l'en-tête ne le dit que si la partie s'écarte du morceau. Tout ce qui compte des mesures ou des secondes suit : grille, saisie, lecture, structure, PDF, MIDI, Paroles.
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import type { Accord } from '../support/appli';
import { caseN, cases, cliquerPlusAvant, estMobile, noms, ouvrirMenuPartie, reglagesMorceau, saisirAjoutRapide } from './aide-grille';
import { boutonLecture, boutonStop, mesuresVues, observerMesures, caseEnLecture, enLecture, espionnerClics, nombreDeClics, attendreFinDeLecture, ouvrirTempo, fermerTempo, valeurTempo } from '../lecture/aide-lecture';
import { choisirDansMenuFichiers, fabriquerMidi, fichierMidi, lireMidi, preparerImport, telecharger, toast } from '../fichiers/aide-fichiers';
import { ouvrirStructure } from '../structure/aide-structure';
import { ouvrirSequenceur } from '../sequenceur/aide-sequenceur';

const A = (root: string, quality: string, beats = 4): Accord => ({ root, quality, beats });
type Propre = { bpm?: number; timeSig?: string };
// Un morceau dont certaines parties ont leur tempo ou leur mesure ; `plus` : les réglages du morceau lui-même.
function morceau(parties: ({ titre: string; accords: Accord[] } & Propre)[], plus: Record<string, unknown> = {}): Record<string, string> {
  const r = reglagesMorceau(parties), chansons = JSON.parse(r.harmohubSongs), prog = JSON.parse(r.myProgression);
  [chansons[0], prog].forEach(o => o.sections.forEach((s: any, i: number) => { const { bpm, timeSig } = parties[i]; Object.assign(s, bpm ? { bpm } : {}, timeSig ? { timeSig } : {}); }));
  Object.assign(chansons[0], plus);
  return { ...r, harmohubSongs: JSON.stringify(chansons), myProgression: JSON.stringify(prog) };
}
const COUPLET = { titre: 'Couplet', accords: [A('A', 'min'), A('F', ''), A('C', ''), A('G', '')] };
const PONT = { titre: 'Pont', accords: [A('D', 'min'), A('G', ''), A('C', '')] };
const appuyer = (page: Page, l: Locator) => (estMobile(page) ? l.tap() : l.click());
const parties = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('myProgression')!).sections.map((s: any) => `${s.title} ${s.timeSig ?? '-'} ${s.bpm ?? '-'} ${s.chords.map((c: any) => c.beats).join(',')}`));
const ecarts = (page: Page) => page.locator('#progression-sections .prog-section').evaluateAll(l => l.map(e => (e.querySelector('.prog-section-ecart') as HTMLElement | null)?.innerText ?? ''));
const menu = (page: Page) => page.locator('#partie-menu');
const champTempo = (page: Page) => menu(page).getByRole('textbox', { name: 'Tempo de la partie, en BPM' });
const champMesure = (page: Page) => menu(page).getByRole('combobox', { name: 'Mesure de la partie' });
const annuler = (page: Page) => page.locator('#global-undo-btn');

test.describe('Tempo et mesure d\'une partie @grille', () => {
  test('le menu ⋯ règle la mesure et le tempo d\'une seule partie ; l\'en-tête le dit ; chaque réglage s\'annule d\'un coup @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, PONT]) });
    expect(await ecarts(page)).toEqual(['', '']);
    await ouvrirMenuPartie(page, 1);
    await expect(champTempo(page)).toHaveValue('120');                     // la valeur du morceau, qu'elle suit
    await expect(champMesure(page)).toHaveValue('4/4');
    await expect(menu(page).getByRole('menuitem', { name: 'Comme le morceau' })).toHaveCount(0);
    await champMesure(page).selectOption('3/4');
    // Trois mesures à 4/4 deviennent trois mesures à 3/4 ; le couplet ne bouge pas.
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont 3/4 - 3,3,3']);
    await champTempo(page).fill('90');
    await champTempo(page).press('Enter');
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont 3/4 90 3,3,3']);
    expect(await ecarts(page)).toEqual(['', '3/4 · 90 BPM']);
    await expect(menu(page)).toBeVisible();                                // on règle les deux d'affilée sans rouvrir le menu
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('.prog-section-measures').nth(1)).toContainText('3 mes');
    await appuyer(page, annuler(page));
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont 3/4 - 3,3,3']);
    await appuyer(page, annuler(page));
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont - - 4,4,4']);
    expect(await ecarts(page)).toEqual(['', '']);
  });

  test('au clavier : les flèches parcourent le menu jusqu\'à la liste des mesures ; dans le champ du tempo, elles changent le nombre sans en sortir @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, PONT]) });
    await ouvrirMenuPartie(page, 1);
    await menu(page).getByRole('button', { name: 'Plus rapide' }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont - 121 4,4,4']);
    await expect(menu(page).getByRole('button', { name: 'Plus rapide' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(champMesure(page)).toBeFocused();
    await expect(champMesure(page)).toHaveValue('4/4');                    // la flèche a changé d'article, pas la mesure
    await page.keyboard.press('ArrowDown');
    await expect(menu(page).getByRole('menuitem', { name: 'Comme le morceau' })).toBeFocused();
    await champTempo(page).focus();
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont - 122 4,4,4']);
    await expect(champTempo(page)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont - 121 4,4,4']);
    await expect(champTempo(page)).toBeFocused();
  });

  test('« Comme le morceau », ou la valeur du morceau, remet la partie à le suivre ; dupliquée, elle garde ses réglages', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { ...PONT, accords: PONT.accords.map(a => ({ ...a, beats: 3 })), bpm: 90, timeSig: '3/4' }]) });
    expect(await ecarts(page)).toEqual(['', '3/4 · 90 BPM']);
    await ouvrirMenuPartie(page, 1);
    await appuyer(page, menu(page).getByRole('menuitem', { name: 'Dupliquer' }));
    await expect.poll(() => ecarts(page)).toEqual(['', '3/4 · 90 BPM', '3/4 · 90 BPM']);
    await ouvrirMenuPartie(page, 1);
    await appuyer(page, menu(page).getByRole('menuitem', { name: 'Comme le morceau' }));
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont - - 4,4,4', 'Pont (copie) 3/4 90 3,3,3']);
    await expect(champTempo(page)).toHaveValue('120');
    await page.keyboard.press('Escape');
    await ouvrirMenuPartie(page, 2);
    await champTempo(page).fill('120');
    await champTempo(page).press('Enter');
    await expect.poll(() => ecarts(page)).toEqual(['', '', '3/4']);
    expect((await parties(page))[2]).toBe('Pont (copie) 3/4 - 3,3,3');      // 120, celui du morceau : rien n'est retenu, la partie suivra ses changements
    await champTempo(page).fill('999');                                    // hors des bornes du morceau (60 à 240)
    await champTempo(page).press('Enter');
    await expect(champTempo(page)).toHaveValue('240');
    await champTempo(page).fill('');
    await champTempo(page).press('Enter');
    await expect(champTempo(page)).toHaveValue('120');
  });

  test('« − » et « + » du tempo : un appui = un BPM, maintenu il défile ; le tout compte pour une annulation', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, PONT]) });
    test.skip(estMobile(page), 'maintenir un bouton : geste de la souris (le téléphone est éprouvé plus bas)');
    await ouvrirMenuPartie(page, 1);
    const plus = menu(page).getByRole('button', { name: 'Plus rapide' }), moins = menu(page).getByRole('button', { name: 'Plus lent' });
    await plus.click();
    await expect.poll(() => ecarts(page)).toEqual(['', '121 BPM']);
    await moins.click();
    await expect.poll(() => ecarts(page)).toEqual(['', '']);
    const b = (await moins.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await expect.poll(async () => Number(await champTempo(page).inputValue()), { timeout: 10_000 }).toBeLessThan(110);
    expect(await ecarts(page)).toEqual(['', '']);                          // rien ne s'écrit avant le relâchement
    await page.mouse.up();
    await expect.poll(async () => (await ecarts(page))[1]).toMatch(/^\d+ BPM$/);
    await page.keyboard.press('Escape');
    await annuler(page).click();
    await expect.poll(() => ecarts(page)).toEqual(['', '']);
    await expect.poll(() => parties(page)).toEqual(['Couplet - - 4,4,4,4', 'Pont - - 4,4,4']);
  });

  test('des accords qui ne remplissent pas des mesures entières gardent leur durée', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([{ titre: 'Pont', accords: [A('D', 'min', 4), A('G', '', 2), A('C', '', 2)] }]) });
    await ouvrirMenuPartie(page, 0);
    await champMesure(page).selectOption('3/4');
    await expect.poll(() => parties(page)).toEqual(['Pont 3/4 - 4,2,2']);
    await champMesure(page).selectOption('4/4');
    await expect.poll(() => parties(page)).toEqual(['Pont - - 4,2,2']);
  });

  test('la grille garde quatre mesures par ligne d\'une partie à l\'autre ; à 12/8, deux, pour que les accords restent lisibles', async ({ ouvrirAppli }) => {
    const huit = (beats: number) => Array.from({ length: 5 }, () => A('C', '', beats));
    const page = await ouvrirAppli({ reglages: morceau([{ titre: 'A', accords: huit(4) }, { titre: 'B', accords: huit(3), timeSig: '3/4' }, { titre: 'C', accords: huit(6), timeSig: '6/8' }, { titre: 'D', accords: huit(12), timeSig: '12/8' }]) });
    const parLigne = async (partie: number) => {
      const hauts = await page.locator(`#progression-sections .chord-grid[data-section="${partie}"] .grid-cell[data-index]`).evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().top)));
      return hauts.filter(h => h === hauts[0]).length;
    };
    expect([await parLigne(0), await parLigne(1), await parLigne(2), await parLigne(3)]).toEqual([4, 4, 4, 2]);
    // Les numéros de mesure suivent la mesure de la partie : cinq accords d'une mesure, cinq numéros et celui de la suite.
    await expect(page.locator('#progression-sections .chord-grid[data-section="1"] .row-measure')).toHaveText(['1', '2', '3', '4', '5', '6']);
  });

  test('écrire des accords dans une partie à 3/4 : « | C | G | » et « C//G » y font des mesures de trois temps @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 3)], timeSig: '3/4' }]) });
    test.skip(estMobile(page), 'le « + » du bout de partie est celui de l\'ordinateur');
    const plus = page.locator('#progression-sections .chord-grid[data-section="1"] .cell-add-input');
    for (const [texte, attendu] of [['| C | G F |', '3,3,2,1'], ['Am//Em', '3,3,2,1,3,3']]) {
      await plus.click();
      await plus.fill(texte);
      await plus.press('Enter');
      if (texte.startsWith('|')) await expect(cases(page)).toHaveCount(8);
      await expect.poll(async () => (await parties(page))[1].split(' ')[3].split(',').length).toBe(attendu.split(',').length);
    }
    const durees = (await parties(page))[1].split(' ')[3].split(',').map(Number);
    expect([durees[0], durees[1], durees[2] + durees[3], durees[4], durees[5]]).toEqual([3, 3, 3, 3, 3]);
  });

  test('l\'ajout rapide, ouvert depuis le pont, lit les barres à la mesure du pont', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 3), A('E', 'min', 3)], timeSig: '3/4' }]) });
    if (estMobile(page)) await page.locator('.prog-section-ajout[data-section="1"]').tap(); else await cliquerPlusAvant(page, 1, 1);   // téléphone : « + Accord », à la fin de la partie
    await saisirAjoutRapide(page, '| C | G |');
    await expect.poll(async () => (await parties(page))[1]).toBe('Pont 3/4 - 3,3,3,3');
    expect(await noms(page, 1)).toEqual(estMobile(page) ? ['Dm', 'Em', 'C', 'G'] : ['Dm', 'C', 'G', 'Em']);
  });

  test('la lecture joue chaque partie à son tempo et à sa mesure ; la barre dit le tempo qu\'on entend, puis celui du morceau à l\'arrêt @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([{ titre: 'Couplet', accords: [A('C', '', 2)] }, { titre: 'Pont', accords: [A('D', 'min', 3), A('G', '', 3)], bpm: 90, timeSig: '3/4' }, { titre: 'Fin', accords: [A('C', '', 4)] }]) });
    await appuyer(page, boutonLecture(page));
    await expect.poll(() => enLecture(page)).toBe(true);
    // Ce que l'appli a programmé : 2 temps à 120, puis 6 temps à 90, puis 4 temps à 120. Le pont commence sur une mesure neuve (temps 0), et « Fin » aussi.
    const plan = await page.evaluate(() => { const l = [...(window as any).app._progChordSlots.entries()], t0 = l[0][1].timeOffset; return l.map(([cle, x]: any) => `${cle} ${(x.timeOffset - t0).toFixed(2)} s, ${x.beatsPerBar} temps, au temps ${x.songBeatAtStart}`); });
    expect(plan).toEqual(['0:0 0.00 s, 4 temps, au temps 0', '1:0 1.00 s, 3 temps, au temps 0', '1:1 3.00 s, 3 temps, au temps 3', '2:0 5.00 s, 4 temps, au temps 0']);
    if (!estMobile(page)) {
      await expect(page.locator('#bl-tempo-val')).toHaveText('90', { timeout: 15_000 });
      await expect(caseEnLecture(page).first()).toHaveAttribute('data-section', '1');
      await boutonStop(page).click();
      await expect(page.locator('#bl-tempo-val')).toHaveText('120');
      await ouvrirTempo(page);
      await expect(valeurTempo(page)).toHaveText('120 BPM');
      await fermerTempo(page);
    } else await appuyer(page, boutonStop(page));
  });

  test('partir d\'un pont à 3/4 : trois clics de décompte, à son tempo ; le compteur compte ses mesures à lui', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 3), A('G', '', 3)], timeSig: '3/4', bpm: 200 }]) });
    test.skip(estMobile(page), 'au téléphone, le compteur ne donne pas le total');
    await caseN(page, 1, 1).click();
    await espionnerClics(page);
    await observerMesures(page);
    await boutonLecture(page).click();
    await expect(caseEnLecture(page).first()).toHaveAttribute('data-section', '1', { timeout: 15_000 });
    await attendreFinDeLecture(page);
    await expect(page.locator('#bl-mesure')).toHaveAttribute('title', /sur 6$/);
    expect(await mesuresVues(page)).toEqual([6]);                            // 4 mesures à 4/4, puis la 2e du pont : du début à la fin, la sixième
    expect(await nombreDeClics(page)).toBe(3);
  });

  test('écouter un seul accord du pont se fait à son tempo', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { ...PONT, bpm: 60 }]) });
    await page.evaluate(() => { const a = (window as any).app, o = a.schedulePlayback.bind(a); a.__temps = []; a.schedulePlayback = (...x: any[]) => { a.__temps.push(x[4]); return o(...x); }; });
    await appuyer(page, caseN(page, 1, 0));
    await expect.poll(() => page.evaluate(() => (window as any).app.__temps.at(-1))).toBe(1);
    await appuyer(page, caseN(page, 0, 0));
    await expect.poll(() => page.evaluate(() => (window as any).app.__temps.at(-1))).toBe(0.5);
  });

  test('le séquenceur compte « 1 2 3 » dans une partie à 3/4, « 1 2 3 4 » dans les autres', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 6)], timeSig: '3/4' }]) });
    test.skip(estMobile(page), 'la fenêtre du téléphone montre la même grille, dans un autre cadre');
    const temps = () => page.locator('#sq-grille .sq-temps').evaluateAll(l => l.map(e => (e as HTMLElement).innerText.trim()).filter(Boolean).join(''));
    await caseN(page, 1, 0).click();
    await ouvrirSequenceur(page);
    await expect.poll(temps).toBe('123123');
    await caseN(page, 0, 0).click();
    await expect.poll(async () => (await temps()).slice(0, 8)).toBe('12341234');
  });

  test('la structure compte les mesures et la durée de chaque partie, à l\'écran comme sur la feuille @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 3), A('G', '', 3)], timeSig: '3/4', bpm: 60 }, { ...COUPLET, titre: 'Fin' }]) });
    const f = await ouvrirStructure(page);
    await expect(f).toContainText('10 mesures');
    await expect(f).toContainText('0 min 22 s de 60 à 120 BPM');            // 8 s + 6 s + 8 s
    await expect(f.locator('.struct-ecart')).toHaveText(['3/4 · 60 BPM']);
    await expect(f.locator('.struct-pos')).toHaveText(['mes. 1–4', 'mes. 5–6', 'mes. 7–10']);
    await expect(f.locator('.struct-chords').nth(1)).toHaveText('| Dm | G |');
    const feuille = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = (window as any).app.construireFeuilleStructure(); return [...d.querySelectorAll('.sf-etendue')].map(e => e.textContent); });
    expect(feuille).toEqual(['à 0:00 · mes. 1–4 · 4 mes.', 'à 0:08 · mes. 5–6 · 2 mes. · 3/4 · 60 BPM', 'à 0:14 · mes. 7–10 · 4 mes.']);
  });

  test('le PDF de la grille écrit la mesure et le tempo de la partie, et découpe ses mesures en trois temps @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 3), A('G', '', 3)], timeSig: '3/4', bpm: 90 }]) });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    const feuilles = page.locator('#pdf-apercu-feuilles');
    await expect(feuilles.locator('.print-section-title')).toHaveText(['Couplet — 4 mesures', 'Pont — 2 mesures · 3/4 · 90 BPM']);
  });

  test('le MIDI change de tempo et de mesure là où la partie commence @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET, { titre: 'Pont', accords: [A('D', 'min', 3), A('G', '', 3)], timeSig: '3/4', bpm: 90 }, { titre: 'Fin', accords: [A('C', '', 6)], timeSig: '6/8' }]) });
    const m = lireMidi((await telecharger(page, async () => { await choisirDansMenuFichiers(page, /Exporter en MIDI/); await page.locator('#midi-export-single').click(); })).contenu);
    // 480 ticks à la noire. Le 6/8 compte en croches : 120 croches par minute = 60 noires, et ses six temps tiennent en 1 440 ticks.
    expect(m.reglages).toEqual(['0 tempo 120', '0 mesure 4/4', '7680 tempo 90', '7680 mesure 3/4', '10560 tempo 60', '10560 mesure 6/8']);
    expect([...new Set(m.notes.map(n => n.tick))]).toEqual([0, 1920, 3840, 5760, 7680, 9120, 10560]);
  });

  test('importer un MIDI dans un morceau commencé : la partie ajoutée garde le tempo du fichier, le reste ne bouge pas @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([COUPLET], { bpm: 100 }) });
    await preparerImport(page, fichierMidi('pont.mid', fabriquerMidi([[60, 64, 67], [67, 71, 74]])));   // 4/4 à 120
    await choisirDansMenuFichiers(page, /Importer un MIDI/);
    await expect(toast(page)).toContainText('2 mesures importées');
    await expect(toast(page)).toContainText('Partie en 120 BPM, comme le fichier');
    await expect.poll(() => ecarts(page)).toEqual(['', '120 BPM']);
    expect(await noms(page)).toEqual(['Am', 'F', 'C', 'G', 'C', 'G']);
    expect(await page.evaluate(() => (window as any).app.tempoCourant())).toBe(100);
  });

  test('au téléphone, le menu tient à l\'écran, se règle au doigt, et l\'en-tête d\'une partie au nom long ne déborde pas', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([{ ...COUPLET, titre: 'Pré-refrain instrumental' }, PONT]) });
    test.skip(!estMobile(page), 'mise en page du téléphone');
    await ouvrirMenuPartie(page, 0);
    const plus = menu(page).getByRole('button', { name: 'Plus rapide' });
    await plus.tap();
    await expect.poll(() => ecarts(page)).toEqual(['121 BPM', '']);
    await champMesure(page).selectOption('12/8');
    await expect.poll(() => ecarts(page)).toEqual(['12/8 · 121 BPM', '']);
    const { width, height } = page.viewportSize()!;
    const m = (await menu(page).boundingBox())!;
    expect(m.x).toBeGreaterThanOrEqual(0); expect(m.y).toBeGreaterThanOrEqual(0);
    expect(m.x + m.width).toBeLessThanOrEqual(width); expect(m.y + m.height).toBeLessThanOrEqual(height);
    for (const l of [plus, champTempo(page), champMesure(page)]) expect((await l.boundingBox())!.height).toBeGreaterThanOrEqual(36);
    await page.keyboard.press('Escape');
    // Nom, mesures, écart, ⋯ et « + Accord » : rien ne se chevauche, rien ne sort de l'écran.
    const boites = await page.locator('.prog-section-head').first().evaluate(t => [...t.querySelectorAll('.prog-title, .prog-section-measures, .prog-section-ecart, .prog-section-menu, .prog-section-ajout')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)]));
    boites.forEach(([g, d]) => { expect(g).toBeGreaterThanOrEqual(0); expect(d).toBeLessThanOrEqual(width); });
    boites.forEach((a, i) => boites.slice(i + 1).forEach(b => expect(a[1] <= b[0] + 1 || b[1] <= a[0] + 1 || a[3] <= b[2] + 1 || b[3] <= a[2] + 1, `${a} / ${b}`).toBe(true)));
  });
});
