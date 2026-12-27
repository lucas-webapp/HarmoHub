// MODULE « sequenceur » — gestes plus fluides et plus pratiques (essai neutre du 23/12 : tests/reports/2026-12-23-essai-sequenceur-fluidite.md, EF-01 à EF-17 ; EF-07, EF-08 et EF-13 selon l'usage de Logic et de FL Studio).
// « Je veux surtout que ça soit pratique à utiliser, sans que je m'en lasse » (l'utilisateur). De vrais gestes ; l'état est relu dans le DOM.
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import { C_AM_F_G, ouvrirSurAccord, choisirAccord, grille, celluleNote, cellule, vuePiano, vueAccord, notesAllumees, boutonEffacer, boutonNiveau, regler, etirerVers, poigneeDroite, boutonCopier, boutonColler, nombreAllume, glisser, attendreNiveau } from './aide-sequenceur';

const nom = (page: Page, c: number): Locator => grille(page).locator(`.sq-nom[data-c="${c}"]`);
const milieu = async (l: Locator) => { const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
// Vue Piano, accord `c` (Am = 1) vidé : une page blanche pour poser des notes à la main.
async function piano(page: Page, vider: number[] = [1], c = 1) {
  await ouvrirSurAccord(page, c);
  await vuePiano(page).click();
  for (const v of vider) { await choisirAccord(page, v); await boutonEffacer(page).click(); await expect.poll(() => nombreAllume(page, v)).toBe(0); }
  await choisirAccord(page, c);
}
// Trace `note` de la croche `de` à la croche `a` (1 à 8) dans l'accord c.
async function tracer(page: Page, note: string, de: number, a: number, c = 1) {
  const p = await milieu(celluleNote(page, c, note, de)), q = await milieu(celluleNote(page, c, note, a));
  await glisser(page, p, { x: q.x + 4, y: p.y }, 10);
  await expect(celluleNote(page, c, note, a)).toHaveAttribute('aria-label', /: normal$/);
}
// Les croches allumées d'une note, « 3-5 » pour une note tenue, « 3,4 » pour deux notes séparées.
async function dessin(page: Page, note: string, c = 1): Promise<string> {
  const etats = await grille(page).locator(`.sq-case.on[data-c="${c}"][aria-label*=", ${note}, croche "]`).evaluateAll(l => l.map(e => ({ k: Number((e as HTMLElement).dataset.k) + 1, s: e.classList.contains('soude-g') })));
  const out: number[][] = [];
  etats.sort((x, y) => x.k - y.k).forEach(e => { if (e.s && out.length) out[out.length - 1][1] = e.k; else out.push([e.k, e.k]); });
  return out.map(([d, f]) => (d === f ? `${d}` : `${d}-${f}`)).join(',');
}

test.describe('Séquenceur — gestes pratiques @sequenceur @ordinateur', () => {
  test('EF-01 : une note tombe où on la voit : quelques pixels ne la décalent pas, passé la moitié d\'une croche elle avance @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 3, 5);
    const { b, y } = await milieu(celluleNote(page, 1, 'D4', 3));
    // Saisie à 3 px d'un trait de croche : 5 px de côté passent dans la case voisine, la note n'a presque pas bougé.
    const x = b.x + b.width - 3 + b.width;
    await glisser(page, { x, y }, { x: x + 6, y }, 6);
    expect(await dessin(page, 'D4')).toBe('3-5');
    await glisser(page, { x: b.x + b.width + 4, y }, { x: b.x + b.width + 4 + b.width * 0.7, y }, 6);
    await expect.poll(() => dessin(page, 'D4')).toBe('4-6');
  });

  test('EF-02 : une note tenue sur tout l\'accord monte d\'une ligne même un peu de travers ; elle bute contre le bord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 1, 8);
    const p = await milieu(celluleNote(page, 1, 'D4', 4)), h = await milieu(celluleNote(page, 1, 'D#4', 4));
    await glisser(page, p, { x: p.x + 22, y: h.y }, 8);
    await expect.poll(() => dessin(page, 'D#4')).toBe('1-8');
    expect(await dessin(page, 'D4')).toBe('');
  });

  test('EF-03 : la dernière note écrite gagne, au tracé comme au déplacement ; Ctrl+Z rend tout @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 4, 5);
    await tracer(page, 'D4', 2, 6);   // par-dessus : UNE note, pas trois morceaux
    expect(await dessin(page, 'D4')).toBe('2-6');
    await page.keyboard.press('Control+z');
    await expect.poll(() => dessin(page, 'D4')).toBe('4-5');
    await tracer(page, 'C4', 1, 4);
    const p = await milieu(celluleNote(page, 1, 'D4', 4)), q = await milieu(celluleNote(page, 1, 'C4', 3));
    await glisser(page, p, q, 10);   // D4 (4-5) lâchée sur C4 en 3-4 : C4 (1-4) est raccourcie à 1-2
    await expect.poll(() => dessin(page, 'C4')).toBe('1-2,3-4');
    await page.keyboard.press('Control+z');
    await expect.poll(() => dessin(page, 'C4')).toBe('1-4');
    expect(await dessin(page, 'D4')).toBe('4-5');
  });

  test('EF-03 : aux flèches, une note en travers du chemin arrête le déplacement (rien n\'est effacé)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 1, 2);
    await tracer(page, 'C#4', 1, 2);
    await celluleNote(page, 1, 'C#4', 1).click();
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#toast')).toContainText(/occupe déjà cette place/);
    expect(await dessin(page, 'D4')).toBe('1-2');
    expect(await dessin(page, 'C#4')).toBe('1-2');
  });

  test('EF-04 : plusieurs accords par leurs noms (glisser, Maj + clic, Ctrl + clic) ; Coller les vise tous @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 0);
    await page.locator('#sq-motif-pompe').click();
    const source = await notesAllumees(page, 0);
    await boutonCopier(page).click();
    const a = await milieu(nom(page, 1)), z = await milieu(nom(page, 3));
    await glisser(page, a, z, 10);
    await expect(grille(page).locator('.sq-nom.groupe')).toHaveCount(3);
    await boutonColler(page).click();
    for (const c of [1, 2, 3]) await expect.poll(() => notesAllumees(page, c)).toEqual(source);
    await nom(page, 0).click();                                        // un clic simple revient à un seul accord
    await expect(grille(page).locator('.sq-nom.groupe')).toHaveCount(0);
    await nom(page, 2).click({ modifiers: ['Shift'] });
    await expect(grille(page).locator('.sq-nom.groupe')).toHaveCount(3);
    await nom(page, 1).click();
    await nom(page, 3).click({ modifiers: ['Control'] });
    await expect(grille(page).locator('.sq-nom.groupe')).toHaveCount(2);
  });

  test('EF-05 : des notes copiées se collent au MÊME TEMPS dans l\'accord suivant, puis d\'accord en accord, ou dans l\'accord choisi @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page, [0, 1, 2, 3], 0);
    await tracer(page, 'D4', 3, 4, 0);
    await celluleNote(page, 0, 'D4', 3).click();
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect.poll(() => dessin(page, 'D4', 1)).toBe('3-4');
    expect(await dessin(page, 'D4', 0)).toBe('3-4');
    await nom(page, 3).click();                                        // l'accord choisi prime
    await page.keyboard.press('Control+v');
    await expect.poll(() => dessin(page, 'D4', 3)).toBe('3-4');
    expect(await dessin(page, 'D4', 2)).toBe('');
    await page.keyboard.press('Control+z');
    await expect.poll(() => dessin(page, 'D4', 3)).toBe('');
  });

  test('EF-05 : en vue Accord, la note collée garde sa voix (la voix aiguë de Do devient celle de La mineur)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await vueAccord(page).click();
    await boutonEffacer(page).click();
    await choisirAccord(page, 0);
    await page.locator('#sq-motif-plaque').click();
    await cellule(page, 0, 2, 0).click();
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect.poll(() => notesAllumees(page, 1).then(l => l.length)).toBe(8);
    expect((await notesAllumees(page, 1)).every(x => x.startsWith('2.'))).toBe(true);
  });

  test('EF-06 : le vrai bout d\'une note l\'étire, jusqu\'à 3 px au-delà ; une note voisine garde son propre bout', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 3, 4);
    const bord = async (k: number) => { const { b, y } = await milieu(celluleNote(page, 1, 'D4', k)); return { droite: b.x + b.width, gauche: b.x, w: b.width, y }; };
    let q = await bord(4);
    await glisser(page, { x: q.droite - 0.5, y: q.y }, { x: q.droite + q.w - 2, y: q.y }, 8);
    await expect.poll(() => dessin(page, 'D4')).toBe('3-5');
    q = await bord(5);
    await glisser(page, { x: q.droite + 2.5, y: q.y }, { x: q.droite + q.w - 2, y: q.y }, 8);
    await expect.poll(() => dessin(page, 'D4')).toBe('3-6');
    q = await bord(3);
    await glisser(page, { x: q.gauche - 2.5, y: q.y }, { x: q.gauche - q.w + 2, y: q.y }, 8);
    await expect.poll(() => dessin(page, 'D4')).toBe('2-6');
    await celluleNote(page, 1, 'D4', 7).click();                       // une voisine collée : tirer juste après le trait tient SON bout gauche, pas le nôtre
    q = await bord(7);
    await glisser(page, { x: q.gauche + 2, y: q.y }, { x: q.gauche - q.w, y: q.y }, 6);
    expect(await dessin(page, 'D4')).toBe('2-6,7-8');                 // (le clic a repris la longueur, coupée à la fin de l'accord : EF-07)
  });

  test('EF-07 : le clic reprend la longueur de la dernière note tracée, coupée par la note suivante et par la fin de l\'accord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await celluleNote(page, 1, 'C#4', 1).click();
    expect(await dessin(page, 'C#4')).toBe('1');                       // au départ : une croche
    await tracer(page, 'D4', 1, 3);
    await celluleNote(page, 1, 'C4', 2).click();
    await expect.poll(() => dessin(page, 'C4')).toBe('2-4');
    await celluleNote(page, 1, 'D4', 7).click();                       // la fin de l'accord
    await expect.poll(() => dessin(page, 'D4')).toBe('1-3,7-8');
    await celluleNote(page, 1, 'D4', 5).click();                       // la note suivante
    await expect.poll(() => dessin(page, 'D4')).toBe('1-3,5-6,7-8');
    await page.keyboard.press('Control+z');                            // la note entière, en un pas
    await expect.poll(() => dessin(page, 'D4')).toBe('1-3,7-8');
    await celluleNote(page, 1, 'B3', 1).click();                       // une note coupée ne change pas la longueur retenue
    await expect.poll(() => dessin(page, 'B3')).toBe('1-3');
  });

  test('EF-07 : une note étirée donne aussi sa longueur ; tirer un court trait dans une case revient à une croche', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await celluleNote(page, 1, 'D4', 1).click();
    await etirerVers(page, poigneeDroite(celluleNote(page, 1, 'D4', 1)), celluleNote(page, 1, 'D4', 2));
    await expect.poll(() => dessin(page, 'D4')).toBe('1-2');
    await celluleNote(page, 1, 'C4', 5).click();
    await expect.poll(() => dessin(page, 'C4')).toBe('5-6');
    // Une main qui tremble de 5 px reste un clic : la note garde sa longueur.
    const t = await milieu(celluleNote(page, 1, 'B3', 5));
    await glisser(page, t, { x: t.x + 5, y: t.y }, 3);
    await expect.poll(() => dessin(page, 'B3')).toBe('5-6');
    const q = await milieu(celluleNote(page, 1, 'C#4', 3));
    await glisser(page, { x: q.b.x + 4, y: q.y }, { x: q.b.x + q.b.width - 4, y: q.y }, 6);
    await expect.poll(() => dessin(page, 'C#4')).toBe('3');
    await celluleNote(page, 1, 'C#4', 6).click();
    await expect.poll(() => dessin(page, 'C#4')).toBe('3,6');
  });

  test('EF-07 : la longueur du clic se voit au survol, et le contour s\'arrête où la note s\'arrêtera', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    test.skip(!(await page.evaluate(() => matchMedia('(hover: hover)').matches)), 'un écran tactile n\'a pas de survol');
    await piano(page);
    await tracer(page, 'D4', 5, 7);
    const apercu = grille(page).locator('.sq-case.sq-apercu');
    await celluleNote(page, 1, 'C4', 2).hover();
    await expect(apercu).toHaveCount(3);
    await celluleNote(page, 1, 'D4', 3).hover();
    await expect(apercu).toHaveCount(2);                               // D4 commence en 5
    await celluleNote(page, 1, 'D4', 6).hover();
    await expect(apercu).toHaveCount(0);                               // sur une note : rien à poser
  });

  test('EF-08 : choisir une note puis « p » : deux clics, sans mode à allumer ; Maj + clic en règle plusieurs @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 1, 2); await tracer(page, 'C4', 3, 4);
    await regler(page, celluleNote(page, 1, 'D4', 1), 'doux');
    await attendreNiveau(celluleNote(page, 1, 'D4', 1), 'doux');
    await celluleNote(page, 1, 'C4', 3).click({ modifiers: ['Shift'] });
    await boutonNiveau(page, 'fort').click();
    await attendreNiveau(celluleNote(page, 1, 'D4', 1), 'fort');
    await attendreNiveau(celluleNote(page, 1, 'C4', 3), 'fort');
  });

  test('EF-13 : la vue Piano s\'ouvre sur toutes les notes de la partie, et poser une note ne change pas la hauteur des lignes @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const doigt = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    if (!doigt) await page.setViewportSize({ width: 1440, height: 900 });
    await ouvrirSurAccord(page, 1);
    await vuePiano(page).click();
    const vues = () => grille(page).evaluate(g => {
      const b = g.getBoundingClientRect(), haut = g.querySelector('.sq-case[data-r]') as HTMLElement, y0 = b.top + haut.offsetTop - g.offsetTop;
      const jouees = [...g.querySelectorAll('.sq-etiq.utilisee')].map(e => e.getBoundingClientRect());
      return { jouees: jouees.length, visibles: jouees.filter(r => r.top >= y0 - 1 && r.bottom <= b.bottom + 1).length, ligne: haut.getBoundingClientRect().height };
    });
    const v = await vues();
    expect(v.jouees).toBeGreaterThan(6);
    if (doigt) { expect(v.ligne).toBe(29); return; }                    // tablette : des lignes resserrées seraient trop fines pour le doigt (26 px, et la case en déborde de 3 depuis le lot B)
    expect(v.visibles).toBe(v.jouees);                                 // C3, E3 et F3 étaient sous la douzième ligne
    expect(v.ligne).toBeGreaterThanOrEqual(17);                        // 14 px + 3 d'écart (18 + 3 avant le 27/12) : les noms y restent lisibles, voir lignes-fines.spec.ts
    await expect(grille(page).locator('.sq-nom').first()).toBeVisible();
    // Une fenêtre plus haute donne des lignes plus hautes ; une note posée AU-DESSUS de tout le reste ne les resserre pas sous la souris.
    await page.setViewportSize({ width: 1440, height: 1080 });
    await expect.poll(async () => (await vues()).ligne).toBeGreaterThan(v.ligne);
    const grande = (await vues()).ligne;
    await celluleNote(page, 1, 'F4', 2).click();
    await expect(celluleNote(page, 1, 'F4', 2)).toHaveAttribute('aria-label', /: normal$/);
    expect((await vues()).ligne).toBe(grande);
  });

  test('EF-09 : une note tracée sur huit croches ne redessine le séquenceur qu\'UNE fois, et ne recrée que ce qui change @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await grille(page).evaluate(g => {
      const w = window as unknown as { __ajouts: number; __lots: number }; w.__ajouts = 0; w.__lots = 0;
      new MutationObserver(l => { w.__lots += 1; l.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) w.__ajouts += 1; })); }).observe(g, { childList: true });
    });
    await tracer(page, 'C4', 1, 8);
    const { ajouts, total } = await grille(page).evaluate(g => ({ ajouts: (window as unknown as { __ajouts: number }).__ajouts, total: g.children.length }));
    expect(ajouts).toBeGreaterThan(0);
    expect(ajouts).toBeLessThan(total / 4);   // avant : la grille entière, huit fois de suite
  });

  test('EF-10 : on voit où la note va tomber : au survol, pendant le tracé et pendant le déplacement @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    const vide = celluleNote(page, 1, 'D4', 2), cible = grille(page).locator('.sq-case.sq-cible');
    const p = await milieu(vide), q = await milieu(celluleNote(page, 1, 'D4', 5));
    await page.mouse.move(p.x, p.y);
    // Une tablette n'a pas de survol : le contour d'avant le clic n'y existe pas, celui du tracé si.
    const survol = await page.evaluate(() => matchMedia('(hover: hover)').matches);
    expect(await vide.evaluate(e => getComputedStyle(e, '::after').borderTopWidth)).toBe(survol ? '1px' : '0px');
    await page.mouse.down();
    await page.mouse.move(q.x + 4, p.y, { steps: 8 });
    await expect(cible).toHaveCount(4);                                // croches 2 à 5
    await page.mouse.up();
    await expect(cible).toHaveCount(0);
    expect(await dessin(page, 'D4')).toBe('2-5');
    const h = await milieu(celluleNote(page, 1, 'C#4', 3));
    await page.mouse.move(q.x, p.y); await page.mouse.down();
    await page.mouse.move(q.x + q.b.width, h.y, { steps: 8 });
    await expect(cible).toHaveCount(4);
    await expect(cible.first()).toHaveAttribute('aria-label', /, C#4, croche 3 :/);
    await page.mouse.up();
    await expect(cible).toHaveCount(0);
    await expect.poll(() => dessin(page, 'C#4')).toBe('3-6');
  });

  test('EF-11 : double-clic sur une note l\'efface ; dans le vide il la pose et la laisse  @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await celluleNote(page, 1, 'D4', 6).dblclick();
    expect(await dessin(page, 'D4')).toBe('6');
    await tracer(page, 'D4', 2, 4);
    await page.waitForTimeout(750);                                    // passé le délai qui protège une note tout juste posée
    await celluleNote(page, 1, 'D4', 3).dblclick();
    await expect.poll(() => dessin(page, 'D4')).toBe('6');
    await expect(page.locator('#sq-menu-note')).toBeHidden();
    await page.keyboard.press('Control+z');
    await expect.poll(() => dessin(page, 'D4')).toBe('2-4,6');
  });

  test('EF-12 : en déplaçant plusieurs notes, toutes suivent la souris ; Échap abandonne et range tout', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page, [0, 1, 2, 3]);
    await tracer(page, 'D4', 1, 2); await tracer(page, 'C4', 3, 4); await tracer(page, 'E4', 5, 6);
    await page.keyboard.press('Control+a');
    const p = await milieu(celluleNote(page, 1, 'C4', 3));
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.mouse.move(p.x + p.b.width, p.y, { steps: 8 });
    const copies = page.locator('#sq-fantome .sq-note');
    await expect(copies).toHaveCount(3);
    const e4 = (await copies.nth(0).boundingBox())!;
    expect(e4.width).toBeGreaterThan(p.b.width * 1.5);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(copies).toHaveCount(0);
    await expect(grille(page).locator('.sq-fantome, .sq-cible')).toHaveCount(0);
    expect(await dessin(page, 'D4')).toBe('1-2');
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.mouse.move(p.x + p.b.width, p.y, { steps: 8 }); await page.mouse.up();
    await expect.poll(async () => [await dessin(page, 'D4'), await dessin(page, 'C4'), await dessin(page, 'E4')].join(' ')).toBe('2-3 4-5 6-7');
  });

  test('EF-14 : une note tenue contre le bas des lignes fait défiler la grille ; monter d\'une ligne la note du haut ne la fait pas défiler', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    const defile = () => grille(page).evaluate(g => g.scrollTop);
    await tracer(page, 'D4', 2, 3);
    const p = await milieu(celluleNote(page, 1, 'D4', 2)), g = (await grille(page).boundingBox())!, depart = await defile();
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.mouse.move(p.x, g.y + g.height + 6, { steps: 10 });
    await expect.poll(defile).toBeGreaterThan(depart + 40);
    await page.keyboard.press('Escape'); await page.mouse.up();
    const arret = await defile();
    await page.waitForTimeout(250);
    expect(await defile()).toBe(arret);                                // plus rien ne défile une fois le geste fini
  });

  test('EF-15 : choisir un accord par son nom quitte les notes choisies : Suppr n\'efface pas une note d\'un autre accord', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 1, 2);
    await celluleNote(page, 1, 'D4', 1).click();
    await expect(grille(page).locator('.sq-sel')).toHaveCount(2);
    await nom(page, 2).click();
    await expect(grille(page).locator('.sq-sel')).toHaveCount(0);
    expect(await dessin(page, 'D4')).toBe('1-2');
  });

  test('EF-16 : le lasso éclaire les notes pendant le tracé ; la note entière s\'éclaire au survol, et le reste après un redessin', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await piano(page);
    await tracer(page, 'D4', 2, 4);
    const a = await milieu(celluleNote(page, 1, 'E4', 1)), z = await milieu(celluleNote(page, 1, 'C4', 5));
    await page.keyboard.down('Shift');
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(z.x, z.y, { steps: 8 });
    await expect(grille(page).locator('.sq-sel')).toHaveCount(3);      // avant le relâchement
    await page.keyboard.press('Escape');
    await page.mouse.up(); await page.keyboard.up('Shift');
    await expect(grille(page).locator('.sq-sel')).toHaveCount(0);
    const n = await milieu(celluleNote(page, 1, 'D4', 3));
    await page.mouse.move(n.x, n.y);
    await expect(grille(page).locator('.sq-survol-note')).toHaveCount(3);
    await celluleNote(page, 1, 'D4', 6).click();
    await expect(celluleNote(page, 1, 'D4', 1)).toHaveClass(/sq-survol/);   // la ligne reste éclairée alors que la note vient d'être posée
  });
});
