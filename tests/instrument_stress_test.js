// UN ACCORD DENSE NE SATURE PAS : six notes jouées à la force maximale, avec chaque instrument de synthèse, dans la même chaîne que l'appli (légère réverbe, puis limiteur ; retour
// d'origine : « sons stridents »).
// RÉÉCRIT LE 27/12 (lot h) : il imprimait les crêtes sans les juger (« sans verdict »). Un contrôle par instrument : on l'entend, et il ne sature pas.
// CE QUE LE BANC NE DIT PAS : que le limiteur protège. Mesuré ce jour-là, il ne retient presque rien (un son 6 dB trop fort n'est baissé que de 0,35 dB : `Tone.Limiter` a un coude de 30 dB). Ce
// sont les volumes des instruments qui tiennent sous le plein volume, à un instrument par morceau ; c'est donc eux qu'on garde ici. Voir le journal du 27/12, lot h.
const { chromium } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('accord dense sans saturation');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

plan(5);

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(300);
    const cretes = await page.evaluate(async () => {
        // Le piano est écarté : c'est le seul à échantillons, et ses fichiers viennent d'un site que les bancs ne joignent pas. Pour la même raison, PAS de `Tone.loaded()` : il attendrait
        // ces fichiers-là. Les autres sont des synthés, prêts dès leur construction.
        const out = {}, notes = ['C3', 'E3', 'G3', 'B3', 'D4', 'F4'];
        const crete = async (cle) => {
            const buf = await Tone.Offline(async () => {
                const bus = new Tone.Freeverb({ roomSize: 0.55, dampening: 3000, wet: 0.15 }).connect(new Tone.Limiter(-2).toDestination());
                INSTRUMENT_BANKS[cle].build(bus).triggerAttackRelease(notes, 1.2, 0.05, 1.0);
            }, 2.0, 2, 44100);
            let max = 0;
            for (const v of buf.get().getChannelData(0)) max = Math.max(max, Math.abs(v));
            return Math.round(200 * Math.log10(max || 1e-9)) / 10;
        };
        for (const cle of Object.keys(INSTRUMENT_BANKS).filter(k => k !== 'piano')) out[cle] = await crete(cle);
        return out;
    });
    const noms = Object.keys(cretes);
    exiger(noms.length >= 4, `les instruments de synthèse sont là (${noms.join(', ')})`);
    for (const n of noms) check(cretes[n] > -20 && cretes[n] < -0.5, `${n} : on l'entend et il ne sature pas (crête à ${cretes[n]} dB)`);
    await browser.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
