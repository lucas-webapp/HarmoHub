// UNE HAUTEUR DONNÉE EN HERTZ : Tone.js joue un nombre comme une fréquence, pas seulement un nom de note.
// RÉÉCRIT LE 27/12 (lot h) : il vérifiait seulement que l'appel ne levait pas d'erreur, et l'imprimait sans PASS ni FAIL. Celui qui s'en sert dans l'appli, c'est le « Clic classique » du
// métronome (1 500 Hz au premier temps, 1 000 aux autres, 1 250 aux croches) : on mesure donc la hauteur qui SORT, et on vérifie que chaque son du métronome s'entend et marque le premier temps.
const { chromium } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('hauteurs en hertz et sons du métronome');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

plan(10);

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    const erreurs = [];
    page.on('pageerror', e => erreurs.push(e.message));
    await page.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(300);
    const r = await page.evaluate(async () => {
        const F = 44100;
        const rendre = async (jouer) => (await Tone.Offline(jouer, 0.4, 1, F)).get().getChannelData(0);
        const crete = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        const energie = (d) => d.reduce((s, v) => s + v * v, 0);
        // La hauteur : la fréquence dont le signal contient le plus, cherchée hertz par hertz (Goertzel).
        const hauteur = (d, bas, haut) => {
            const x = d.slice(0, 8192); let meilleur = 0, fmax = 0;
            for (let f = bas; f <= haut; f += 1) {
                const c = 2 * Math.cos(2 * Math.PI * f / F); let a = 0, b = 0;
                for (const v of x) { const t = v + c * a - b; b = a; a = t; }
                const p = a * a + b * b - c * a * b;
                if (p > meilleur) { meilleur = p; fmax = f; }
            }
            return fmax;
        };
        const synth = await rendre(() => { new Tone.Synth({ oscillator: { type: 'sine' } }).toDestination().triggerAttackRelease(444.5, 0.3, 0.01); });
        const sons = {};
        for (const [cle, s] of Object.entries(METRONOME_SOUNDS)) {
            const un = (accent, sub) => rendre(() => { const i = s.build(); i.toDestination(); s.trigger(i, accent, 0.01, sub); });
            const fort = await un(true, false), temps = await un(false, false), croche = await un(false, true);
            sons[cle] = { crete: crete(fort), diff: Math.abs(energie(fort) - energie(temps)) / energie(temps), croche: crete(croche), hz: cle === 'click' ? [fort, temps, croche].map(d => hauteur(d, 800, 1700)) : null };
        }
        return { synth: hauteur(synth, 380, 520), sons };
    });
    check(Math.abs(r.synth - 444.5) <= 3, `une note demandée à 444,5 Hz sort à cette hauteur (${r.synth} Hz)`);
    const [fort, temps, croche] = r.sons.click.hz;
    check([[fort, 1500], [temps, 1000], [croche, 1250]].every(([lu, voulu]) => Math.abs(lu - voulu) <= 25), `le clic du métronome : ${fort} Hz au premier temps, ${temps} aux autres, ${croche} aux croches`);
    const noms = Object.keys(r.sons);
    exiger(noms.length >= 5, `les sons du métronome sont là (${noms.join(', ')})`);
    for (const n of noms) check(r.sons[n].crete > 0.02 && r.sons[n].croche > 0.005, `« ${n} » s'entend, au temps comme à la croche (crêtes ${r.sons[n].crete.toFixed(2)} et ${r.sons[n].croche.toFixed(2)})`);
    check(noms.filter(n => n !== 'click').every(n => r.sons[n].diff > 0.1), `et le premier temps sonne autrement que les autres (écart d'énergie : ${noms.map(n => n + ' ' + Math.round(100 * r.sons[n].diff) + ' %').join(', ')})`);
    check(erreurs.length === 0, `aucune erreur JavaScript (${erreurs.join(' | ') || 'rien'})`);
    await browser.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
