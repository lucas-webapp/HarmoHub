// MODULE « fichiers » — MIDI des mesures en HUITIÈMES (6/8, 7/8, 9/8, 12/8). Retour de l'utilisateur du 09/12 : « gère au plus logique le x/8 MIDI, je veux que cela
// fonctionne bien ». Dans ces mesures le temps de l'appli est une CROCHE : le fichier l'écrit vrai (un temps = une demi-noire, la mesure s'écrit 6/8, le tempo est celui de
// la noire, moitié du BPM de l'appli : la durée en secondes ne change pas), et l'import fait le chemin inverse. Avant, un temps valait toujours une noire : une mesure de la
// grille tenait sur DEUX mesures de 6/8 dans un logiciel de musique, et un 6/8 exporté se relisait en 3/4.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  bibliotheque, noms, toast, etat, choisirDansMenuFichiers, telecharger, preparerImport, creerMorceau, lireMidi, fichierMidi,
} from './aide-fichiers';

const exporterMidi = (page: Page) => telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/));
const importerMidi = async (page: Page, fichier: ReturnType<typeof fichierMidi>) => {
  await preparerImport(page, fichier);
  await choisirDansMenuFichiers(page, /Importer un MIDI/);
};
const C = { root: 'C', quality: '' }, F = { root: 'F', quality: '' };

// Un morceau de deux accords de `temps` temps chacun, dans la mesure `signature` (réglée au vrai geste : le sélecteur de la mesure) et au tempo `bpm`.
async function ouvrirEn(ouvrirAppli: (o?: any) => Promise<Page>, signature: string, temps: number, bpm = 120) {
  const page = await ouvrirAppli({ reglages: bibliotheque([{ id: 'e2e-1', nom: 'Huit', accords: [{ ...C, beats: temps }, { ...F, beats: temps }], bpm }], 'e2e-1') });
  if (bpm !== 120) {   // le tempo d'un morceau enregistré se relit au rechargement (comme le banc « le tempo du morceau est celui du fichier »)
    await page.evaluate((b) => { const s = JSON.parse(localStorage.getItem('harmohubSongs')!); s[0].bpm = b; localStorage.setItem('harmohubSongs', JSON.stringify(s)); }, bpm);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
  }
  await regler(page, signature);
  return page;
}
// Règle la mesure au vrai geste (la liste « Mesure » de la barre du morceau ; au téléphone, par le résumé du morceau).
async function regler(page: Page, metrique: string) {
  if (page.viewportSize()!.width < 900) {
    await page.locator('#song-summary').tap();
    await page.getByRole('group', { name: 'Réglages du morceau' }).getByRole('button', { name: /^Mesure/ }).tap();
    await page.getByRole('listbox', { name: 'Mesure' }).getByText(metrique, { exact: true }).tap();
    await expect(page.locator('#song-summary')).toContainText(metrique);
  } else {
    await page.getByRole('button', { name: /^Mesure/ }).click();
    await page.getByRole('listbox', { name: 'Mesure' }).getByText(metrique, { exact: true }).click();
    await expect(page.getByRole('button', { name: /^Mesure/ })).toContainText(metrique);
  }
}
const attaques = (m: ReturnType<typeof lireMidi>) => [...new Set(m.notes.map(n => n.tick))].sort((a, b) => a - b);

// Un MIDI fabriqué : `mesures` accords (do majeur) d'une mesure chacun, signature num/2^den, tempo de la NOIRE en BPM, `dureeMesure` ticks par mesure (480 par noire).
function fabriquer({ num, den, bpmNoire, dureeMesure, mesures }: { num: number; den: number; bpmNoire: number; dureeMesure: number; mesures: number }): Buffer {
  const vlq = (n: number) => { const o = [n & 0x7f]; while ((n >>= 7)) o.unshift((n & 0x7f) | 0x80); return o; };
  const us = Math.round(60_000_000 / bpmNoire);
  const ev: number[] = [0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 0xff, 0x58, 4, num, Math.log2(den), 24, 8];
  for (let i = 0; i < mesures; i++) {
    [60, 64, 67].forEach(n => ev.push(0, 0x90, n, 80));
    [60, 64, 67].forEach((n, k) => ev.push(...(k === 0 ? vlq(dureeMesure) : [0]), 0x80, n, 0));
  }
  ev.push(0, 0xff, 0x2f, 0);
  const l = ev.length;
  return Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, 0x4d, 0x54, 0x72, 0x6b, (l >>> 24) & 255, (l >>> 16) & 255, (l >>> 8) & 255, l & 255, ...ev]);
}

test.describe('MIDI en huitièmes @fichiers', () => {
  test('6/8 : le fichier dit 6/8, la mesure tombe toutes les 6 croches (1 440 ticks) et le tempo est celui de la noire (60 pour 120 BPM de l\'appli) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirEn(ouvrirAppli, '6/8', 6);
    const m = lireMidi((await exporterMidi(page)).contenu);
    expect(m.signature).toBe('6/8');
    expect(m.tempoMicros).toBe(1_000_000);                  // 60 noires par minute = 120 croches par minute : la même vitesse qu'à l'écoute
    expect(attaques(m)).toEqual([0, 1440]);                  // deux accords de six croches : la deuxième mesure commence à 6 × 240 ticks, pas à 6 × 480
  });

  test('12/8 : même règle (12 croches = 2 880 ticks) @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirEn(ouvrirAppli, '12/8', 12);
    const m = lireMidi((await exporterMidi(page)).contenu);
    expect(m.signature).toBe('12/8');
    expect(attaques(m)).toEqual([0, 2880]);
  });

  test('9/8 à 100 temps par minute : le tempo du fichier est celui de la noire (50) et six croches font 1 440 ticks @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirEn(ouvrirAppli, '9/8', 6, 100);
    const m = lireMidi((await exporterMidi(page)).contenu);
    expect(m.signature).toBe('9/8');
    expect(m.tempoMicros).toBe(1_200_000);                  // 100 croches par minute = 50 noires par minute
    expect(attaques(m)).toEqual([0, 1440]);
  });

  test('en /4, rien ne change : 4/4 à 120 BPM, la mesure fait 1 920 ticks @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirEn(ouvrirAppli, '4/4', 4);
    const m = lireMidi((await exporterMidi(page)).contenu);
    expect(m.signature).toBe('4/4');
    expect(m.tempoMicros).toBe(500_000);
    expect(attaques(m)).toEqual([0, 1920]);
  });

  test('aller-retour : un 6/8 exporté se réimporte en 6/8, au même tempo, avec les mêmes accords sur six temps @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirEn(ouvrirAppli, '6/8', 6, 100);
    const t = await exporterMidi(page);
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();   // la mesure vient d'être changée : on enregistre pour pouvoir passer à un nouveau morceau
    await expect(etat(page)).toContainText('Enregistré');
    await creerMorceau(page, 'Retour');
    expect(await noms(page)).toEqual([]);
    await importerMidi(page, fichierMidi(t.nom, t.contenu));
    await expect.poll(() => noms(page)).toEqual(['C', 'F']);
    await expect(page.locator('#time-sig')).toHaveValue('6/8');
    await expect(page.locator('#bpm')).toHaveValue('100');
    // la durée de chaque accord : une mesure de six temps (et non trois : avant, le 6/8 se relisait en 3/4)
    expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('myProgression') || '{}').sections || []).flatMap((s: any) => s.chords.map((c: any) => c.beats)))).toEqual([6, 6]);
  });

  test('un vrai 6/8 d\'ailleurs (noire à 90, mesure de trois noires) devient du 6/8 à 180 temps par minute @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await importerMidi(page, fichierMidi('jig.mid', fabriquer({ num: 6, den: 8, bpmNoire: 90, dureeMesure: 1440, mesures: 2 })));
    await expect(toast(page)).toContainText('2 mesures importées');
    await expect(page.locator('#time-sig')).toHaveValue('6/8');
    await expect(page.locator('#bpm')).toHaveValue('180');
  });

  test('un 6/8 plus rapide que ce que l\'appli sait régler (noire à 150 = 300 temps par minute) est ramené à 240 @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await importerMidi(page, fichierMidi('vite.mid', fabriquer({ num: 6, den: 8, bpmNoire: 150, dureeMesure: 1440, mesures: 2 })));
    await expect(page.locator('#time-sig')).toHaveValue('6/8');
    await expect(page.locator('#bpm')).toHaveValue('240');
  });

  test('une signature que l\'appli ne connaît pas (3/8) garde l\'ancien repli : durée de mesure identique, lue en 2/4 @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await importerMidi(page, fichierMidi('trois.mid', fabriquer({ num: 3, den: 8, bpmNoire: 120, dureeMesure: 720, mesures: 2 })));
    await expect(page.locator('#time-sig')).toHaveValue('2/4');
  });

  test('téléphone : l\'export MIDI en 6/8 donne le même fichier @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirEn(ouvrirAppli, '6/8', 6);
    const m = lireMidi((await exporterMidi(page)).contenu);
    expect(m.signature).toBe('6/8');
    expect(attaques(m)).toEqual([0, 1440]);
  });
});
