// MODULE « fichiers » — RECEVOIR UN FICHIER DU GROUPE (27/12, lot 3 de la revue « musicien professionnel »). Avant : « 1 importé(s) », et l'écran restait sur le morceau d'avant ; en conflit,
// les deux versions affichaient le même résumé. Maintenant le morceau reçu s'ouvre, et la fenêtre montre les accords qui diffèrent.
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import {
  morceauxStockes, titre, toast, reprendreUneSauvegarde, fenetreMorceaux, ouvrirMesMorceaux, alerteNonEnregistre, modifierLeMorceau,
  fichierJson, preparerImport, noms, ligne,
} from './aide-fichiers';

const ac = (texte: string, plus: Record<string, unknown> = {}) => texte.split(' ').map(t => {
  const [, root, suffixe, temps] = t.match(/^([A-G]#?)(m7|m|7|)(?::(\d))?$/)!;
  return { root, quality: ({ '': 'maj', m: 'min', m7: 'min7', 7: 'dom7' } as Record<string, string>)[suffixe], beats: Number(temps || 4), inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held', ...plus };
});
const HIER = Date.now() - 86_400_000;
const ballade = (plus: Record<string, unknown> = {}) => ({
  id: 'bal', name: 'Ballade', savedAt: HIER, folder: null, root: 'C', mode: 'maj', bpm: 120, timeSig: '4/4', groove: 'straight',
  sections: [{ title: 'Couplet', chords: ac('C Am F G') }, { title: 'Refrain', chords: ac('F G C Am') }], ...plus,
});
const autre = { id: 'aut', name: 'Autre', savedAt: HIER, folder: null, root: 'C', mode: 'maj', bpm: 100, timeSig: '4/4', groove: 'straight', sections: [{ title: '', chords: ac('F C') }] };
const bib = (songs: any[], courant: string | null) => ({
  harmohubSongs: JSON.stringify(songs),
  ...(courant ? { harmohubCurrentSongId: courant, myProgression: JSON.stringify({ sections: songs.find(s => s.id === courant).sections }) } : {}),
});
const enveloppe = (songs: any[], plus: Record<string, unknown> = {}) => fichierJson('recu.json', { app: 'HarmoHub', kind: 'library-backup', version: 1, songs, ...plus });
const recevoir = async (page: Page, songs: any[], plus = {}) => { await preparerImport(page, enveloppe(songs, plus)); await reprendreUneSauvegarde(page); };
const conflit = (page: Page) => page.getByRole('dialog', { name: 'Ce morceau existe déjà' });
// « C [Am7] F » : une ligne de la comparaison, ce qui ressort entre crochets.
const lignes = (d: Locator) => d.locator('.ic-accords').evaluateAll(l => l.map(e => [...e.children].map(x => x.classList.contains('ic-change') ? `[${x.textContent}]` : x.textContent).join(' ')));

test.describe('Le morceau reçu s\'ouvre @fichiers', () => {
  test('un seul morceau dans le fichier : il s\'ouvre, prêt à jouer @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre], 'aut') });
    await recevoir(page, [ballade()]);
    await expect(toast(page)).toHaveText('« Ballade » importé');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('harmohubCurrentSongId'))).toBe('bal');
    expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G', 'F', 'G', 'C', 'Am']);
    expect((await morceauxStockes(page)).map(m => m.name)).toEqual(['Autre', 'Ballade']);
  });

  test('des modifications non enregistrées : la question habituelle ; « Annuler » laisse tout à l\'écran, le morceau reçu attend dans « Mes morceaux » @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre], 'aut') });
    await modifierLeMorceau(page, 'Intro');
    await recevoir(page, [ballade()]);
    const a = alerteNonEnregistre(page);
    await expect(a).toBeVisible();
    await a.getByRole('button', { name: 'Annuler' }).click();
    await expect(titre(page)).toHaveText('Autre');
    await expect(toast(page)).toHaveText('« Ballade » importé dans « Mes morceaux »');
    await expect(page.getByRole('textbox', { name: 'Partie', exact: true }).first()).toHaveValue('Intro');
    expect((await morceauxStockes(page)).map(m => m.name)).toEqual(['Autre', 'Ballade']);
  });

  test('plusieurs morceaux : l\'écran ne change pas, « Voir » ouvre « Mes morceaux » @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre], 'aut') });
    await recevoir(page, [ballade(), ballade({ id: 'b2', name: 'Bossa' })]);
    await expect(toast(page)).toContainText('2 importé(s)');
    await expect(titre(page)).toHaveText('Autre');
    await toast(page).getByRole('button', { name: 'Voir' }).click();
    await expect(fenetreMorceaux(page)).toBeVisible();
    await expect(ligne(page, 'Bossa')).toBeVisible();
  });

  test('reçu depuis « Mes morceaux » : la fenêtre se ferme sur le morceau ouvert @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre], 'aut') });
    await ouvrirMesMorceaux(page);
    await preparerImport(page, enveloppe([ballade()]));
    await fenetreMorceaux(page).getByRole('button', { name: 'Reprendre une sauvegarde' }).click();
    await expect(titre(page)).toHaveText('Ballade');
    await expect(fenetreMorceaux(page)).toBeHidden();
  });
});

test.describe('Ce qui diffère entre deux versions @fichiers', () => {
  test('la fenêtre montre les accords changés de chaque partie, et dit le reste @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre, ballade()], 'aut') });
    const recu = ballade({ savedAt: Date.now(), bpm: 96 });
    recu.sections = [{ title: 'Couplet', chords: ac('C Am7 F G:2 E7:2') }, { title: 'Refrain', chords: ac('F G C Am') }];
    await recevoir(page, [recu]);
    const d = conflit(page);
    await expect(d).toBeVisible();
    await expect(d.locator('.ic-partie-nom')).toHaveText(['Couplet']);
    expect(await lignes(d)).toEqual(['| C | [Am] | F | [G] |', '| C | [Am7] | F | [G] [E7] |']);
    await expect(d.locator('.ic-reste')).toHaveText('Change aussi : tempo 120 → 96. Pareil : Refrain.');
    // tout tient dans la fenêtre, sans défilement de côté
    expect(await d.locator('.import-conflict-song').evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
    await d.getByRole('radio', { name: 'Écraser' }).check();
    await d.getByRole('button', { name: 'Appliquer' }).click();
    await expect(toast(page)).toHaveText('« Ballade » remplacé par le fichier');
    expect(await noms(page)).toEqual(['C', 'Am7', 'F', 'G', 'E7', 'F', 'G', 'C', 'Am']);
  });

  test('une partie ajoutée, une retirée, une renommée ; un accord ajouté au milieu ne fait pas ressortir la suite', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([ballade({ sections: [{ title: 'Couplet', chords: ac('C Am F G') }, { title: 'Refrain', chords: ac('F G') }] })], 'bal') });
    const recu = ballade({ savedAt: Date.now() });
    recu.sections = [{ title: 'Intro', chords: ac('C') }, { title: 'Couplet', chords: ac('C Am Dm F G') }, { title: 'Pont', chords: ac('F G') }];
    await recevoir(page, [recu]);
    const d = conflit(page);
    await expect(d.locator('.ic-partie-nom')).toHaveText(['Intro', 'Couplet', 'Pont', 'Refrain']);
    expect(await lignes(d)).toEqual(['pas de partie de ce nom', '| [C] |', '| C | Am | F | G |', '| C | Am | [Dm] | F | G |', 'pas de partie de ce nom', '| [F] | [G] |', '| [F] | [G] |', 'pas de partie de ce nom']);
  });

  test('mêmes accords : la fenêtre dit ce qui change (voicing, tonalité), sans grille', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([ballade()], 'bal') });
    const recu = ballade({ savedAt: Date.now(), root: 'A', mode: 'min' });
    recu.sections[0].chords[1].inversion = 1;
    await recevoir(page, [recu]);
    await expect(conflit(page).locator('.ic-partie')).toHaveCount(0);
    await expect(conflit(page).locator('.ic-reste')).toHaveText('Mêmes accords. Change : tonalité C → Am, voicing ou rythme de 1 accord.');
  });

  test('une partie qui a pris sa mesure et son tempo : c\'est dit, et ses mesures se lisent en trois temps', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([ballade()], 'bal') });
    const recu: any = ballade({ savedAt: Date.now() });
    recu.sections[1] = { title: 'Refrain', chords: ac('F:3 G:3 C:3 Am:3'), timeSig: '3/4', bpm: 90 };
    await recevoir(page, [recu]);
    await expect(conflit(page).locator('.ic-reste')).toContainText('« Refrain » comme le morceau → 3/4 · 90 BPM');
    await conflit(page).getByRole('radio', { name: 'Écraser' }).check();
    await conflit(page).getByRole('button', { name: 'Appliquer' }).click();
    await expect(page.locator('#progression-sections .prog-section-ecart')).toHaveText(['3/4 · 90 BPM']);
  });

  test('un morceau seulement renommé n\'est pas « sans différence » : la fenêtre donne les deux noms @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([ballade()], 'bal') });
    await recevoir(page, [ballade({ name: 'Ballade (version concert)', savedAt: Date.now() })]);
    await expect(conflit(page).locator('.ic-reste')).toHaveText('Mêmes accords. Change : nom « Ballade » → « Ballade (version concert) ».');
    await conflit(page).getByRole('radio', { name: 'Écraser' }).check();
    await conflit(page).getByRole('button', { name: 'Appliquer' }).click();
    expect((await morceauxStockes(page)).map(m => m.name)).toEqual(['Ballade (version concert)']);
  });

  test('un long passage pareil se résume à « … »', async ({ ouvrirAppli }) => {
    const long = Array(6).fill('C Am F G').join(' ');
    const page = await ouvrirAppli({ reglages: bib([ballade({ sections: [{ title: 'Couplet', chords: ac(long) }] })], 'bal') });
    const recu = ballade({ savedAt: Date.now(), sections: [{ title: 'Couplet', chords: ac(long) }] });
    recu.sections[0].chords[12] = ac('Em')[0];
    await recevoir(page, [recu]);
    await expect(conflit(page)).toBeVisible();
    expect(await lignes(conflit(page))).toEqual(['| … | Am | F | G | [C] | Am | F | G | … |', '| … | Am | F | G | [Em] | Am | F | G | … |']);
  });

  test('aucune différence : pas de question, le morceau s\'ouvre ; une date plus récente ou un champ absent ne compte pas @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre, ballade()], 'aut') });
    const recu: any = ballade({ savedAt: Date.now() });
    recu.sections.forEach((s: any) => s.chords.forEach((c: any) => { delete c.drop; delete c.octave; delete c.bass; }));
    recu.sections[0].chords[2].enchaine = '0:3';   // les mêmes notes, posées par « Rapprocher » : rien à trancher non plus
    await recevoir(page, [recu]);
    await expect(toast(page)).toHaveText('« Ballade » est déjà dans tes morceaux, sans différence');
    await expect(conflit(page)).toBeHidden();
    expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G', 'F', 'G', 'C', 'Am']);
    expect((await morceauxStockes(page)).map(m => m.name)).toEqual(['Autre', 'Ballade']);
  });

  test('toute la bibliothèque : seule la version retouchée pose une question', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre, ballade()], 'aut') });
    await recevoir(page, [autre, ballade({ savedAt: Date.now(), bpm: 90 })]);
    await expect(conflit(page).locator('.import-conflict-name')).toHaveText(['Ballade']);
    await conflit(page).getByRole('button', { name: 'Appliquer' }).click();
    await expect(toast(page)).toContainText('1 remplacé(s), 1 sans différence');
  });

  test('des paroles différentes comptent comme une différence, et arrivent avec « Écraser »', async ({ ouvrirAppli }) => {
    const paroles = (texte: string, savedAt: number) => JSON.stringify({ savedAt, songName: 'Ballade', sections: [{ title: 'Couplet', lines: [texte] }] });
    const page = await ouvrirAppli({ reglages: { ...bib([ballade()], 'bal'), 'harmohub_lyrics_v1_id-bal': paroles('Sous la pluie', HIER) } });
    await recevoir(page, [ballade({ savedAt: Date.now() })], { paroles: { 'id-bal': paroles('Sous le vent', Date.now()) } });
    await expect(conflit(page).locator('.ic-reste')).toHaveText('Mêmes accords. Change : paroles.');
    await conflit(page).getByRole('button', { name: 'Appliquer' }).click();
    await expect(conflit(page)).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('harmohub_lyrics_v1_id-bal'))).toContain('Sous le vent');
  });

  test('« Ignorer » ne touche à rien, l\'écran non plus @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: bib([autre, ballade()], 'aut') });
    await recevoir(page, [ballade({ bpm: 90, savedAt: Date.now() })]);
    await conflit(page).getByRole('radio', { name: 'Ignorer' }).check();
    await conflit(page).getByRole('button', { name: 'Appliquer' }).click();
    await expect(toast(page)).toContainText('versions en place conservées');
    await expect(titre(page)).toHaveText('Autre');
  });
});
