// MODULE « fichiers » — les boutons des fenêtres toujours au même endroit (proposition 11, validée le 25/12). « Modèle : export PDF, Annuler puis
// l'action, côte à côte à droite ; MIDI et Nouveau morceau les empilent ». On mesure les boutons tels qu'ils sont affichés, fenêtre par fenêtre.
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import { choisirDansMenuFichiers, choisirDansMenuMorceau, modifierLeMorceau } from './aide-fichiers';
import { reglagesMorceau } from '../grille/aide-grille';
import { ouvrirStructure, choisirAction, dialogueRenommer, dialogueCommentaire, commenter, ligne, morceauTroisParties, appuyer } from '../structure/aide-structure';

const deuxParties = () => reglagesMorceau([{ titre: 'Couplet', accords: [{ root: 'C', quality: '' }] }, { titre: 'Refrain', accords: [{ root: 'F', quality: '' }] }], 'Demo');
const fenetre = (page: Page, id: string) => page.locator(`#${id} .settings-modal`);

// Les boutons du bas, dans l'ordre d'affichage : texte, bord droit et ligne. Le dernier touche la marge droite de la fenêtre.
async function verifier(f: Locator, attendus: string[], uneLigne: boolean) {
  await expect(f).toBeVisible();
  const m = await f.evaluate((el) => {
    const cadre = el.getBoundingClientRect();
    const rangee = [...el.querySelectorAll<HTMLElement>('.unsaved-modal-actions, .apercu-pied')].find(r => r.offsetParent)!;
    return { cadre: { d: cadre.right, b: cadre.bottom, l: cadre.width }, b: [...rangee.querySelectorAll('button')].filter(b => b.offsetParent).map(b => {
      const r = b.getBoundingClientRect(); return { t: b.textContent!.trim(), g: r.left, d: r.right, h: r.top, bas: r.bottom, l: r.width };
    }) };
  });
  expect(m.b.map(b => b.t)).toEqual(attendus);
  const dernier = m.b[m.b.length - 1];
  expect(m.cadre.d - dernier.d, 'l\'action est calée à droite').toBeLessThanOrEqual(26);
  expect(m.cadre.b - dernier.bas, 'et en bas').toBeLessThanOrEqual(30);
  for (const b of m.b) expect(b.l, `« ${b.t} » n'est pas étiré sur toute la largeur`).toBeLessThan(m.cadre.l * 0.7);
  if (uneLigne) for (const b of m.b) expect(Math.abs(b.h - dernier.h), `« ${b.t} » est sur la même ligne`).toBeLessThanOrEqual(1);
  if (uneLigne) for (let i = 1; i < m.b.length; i++) expect(m.b[i].g).toBeGreaterThan(m.b[i - 1].d);
}

test.describe('Boutons des fenêtres @fichiers', () => {
  test('MIDI, export PDF et export intégral : Annuler, puis l\'action, à droite @critique', async ({ ouvrirAppli }, info) => {
    const page = await ouvrirAppli({ reglages: deuxParties() });
    const large = info.project.use.viewport!.width >= 900;
    await choisirDansMenuFichiers(page, /Exporter en MIDI/);
    await verifier(fenetre(page, 'midi-export-modal'), ['Annuler', 'Un fichier par partie', 'Un seul fichier'], large);
    await appuyer(page, fenetre(page, 'midi-export-modal').getByRole('button', { name: 'Annuler' }));
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await verifier(fenetre(page, 'pdf-export-modal'), ['Annuler', 'Exporter'], true);
    // Une police plus large (celle de la machine de la CI, un réglage du téléphone) : l'état se replie, les deux boutons restent côte à côte.
    await expect(page.locator('#pdf-apercu-etat')).not.toBeEmpty();
    await page.addStyleTag({ content: '#pdf-apercu-etat { letter-spacing: .25em; }' });
    await verifier(fenetre(page, 'pdf-export-modal'), ['Annuler', 'Exporter'], true);
  });

  test('Nouveau morceau, puis « Modifications non enregistrées » : même place @critique', async ({ ouvrirAppli }, info) => {
    const page = await ouvrirAppli({ reglages: deuxParties() });
    const large = info.project.use.viewport!.width >= 900;
    await choisirDansMenuMorceau(page, /Nouveau morceau/);
    await verifier(fenetre(page, 'new-song-modal'), ['Annuler', 'Créer'], true);
    await page.locator('#new-song-name-input').fill('Alpha');
    await appuyer(page, page.locator('#new-song-create'));
    await modifierLeMorceau(page, 'Pont');
    await choisirDansMenuMorceau(page, /Nouveau morceau/);
    await verifier(fenetre(page, 'unsaved-modal'), ['Annuler', 'Ne pas enregistrer', 'Sauvegarde', 'Enregistrer'], large);
  });

  test('Structure : « Supprimer » se tient à gauche, loin de « Valider »', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    await choisirAction(page, 0, /^Renommer/);
    await verifier(fenetre(page, 'struct-edit-modal'), ['Annuler', 'Valider'], true);
    await appuyer(page, dialogueRenommer(page).getByRole('button', { name: 'Annuler' }));
    await commenter(page, 0, 'batterie');
    await appuyer(page, ligne(page, 0).locator('.struct-note').first());
    await verifier(fenetre(page, 'struct-edit-modal'), ['Supprimer', 'Annuler', 'Valider'], true);
    const ecart = await dialogueCommentaire(page).evaluate((el) => {
      const g = (t: string) => [...el.querySelectorAll('button')].find(b => b.textContent!.trim() === t)!.getBoundingClientRect();
      return g('Annuler').left - g('Supprimer').right;
    });
    expect(ecart).toBeGreaterThan(30);
  });
});
