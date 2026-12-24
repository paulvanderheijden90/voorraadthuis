// Zoeken: ruim, over alle gegevens van een component, met de beste treffers bovenaan.

export const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[Ωω]/g, 'ohm').replace(/[µμ]/g, 'u').replace(/(\d),(\d)/g, '$1.$2');
const dicht = s => s.replace(/[^a-z0-9]/g, '');
const woorden = s => s.split(/[^a-z0-9.]+/).filter(Boolean);

// Woorden die in de praktijk hetzelfde betekenen.
const GELIJK = [
  ['weerstand', 'resistor'], ['condensator', 'capacitor', 'elco'], ['spoel', 'inductor'], ['zekering', 'fuse'],
  ['schakelaar', 'switch'], ['knop', 'drukknop', 'button'], ['stekker', 'connector', 'plug'], ['draad', 'kabel', 'wire', 'cable'],
  ['voeding', 'adapter', 'psu'], ['scherm', 'display', 'lcd', 'oled'], ['schroef', 'bout', 'screw'], ['moer', 'nut'],
  ['accu', 'batterij', 'battery'], ['relais', 'relay'], ['luidspreker', 'speaker'], ['spanningsregelaar', 'regulator'],
  ['krimpkous', 'heatshrink'], ['potmeter', 'potentiometer'], ['lamp', 'led'], ['voeler', 'sensor'],
];

// Aantal typefouten tussen a en b; stopt zodra het er meer dan max zijn.
function fouten(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vorig = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const rij = [i];
    for (let j = 1; j <= b.length; j++)
      rij[j] = Math.min(vorig[j] + 1, rij[j - 1] + 1, vorig[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...rij) > max) return max + 1;
    vorig = rij;
  }
  return vorig[b.length];
}

function scoreWoord(w, veld) {
  if (veld.woorden.includes(w)) return 10;
  if (veld.woorden.some(x => x.startsWith(w))) return 7;
  if (veld.tekst.includes(w)) return 5;
  const d = dicht(w);
  if (d.length > 1 && veld.dicht.includes(d)) return 4;
  // Typefouten alleen bij gewone woorden: bij typenummers is één teken anders echt iets anders.
  if (w.length >= 4 && !/\d/.test(w)) {
    const max = w.length >= 7 ? 2 : 1;
    if (veld.woorden.some(x => !/\d/.test(x) && x.length >= 3 &&
      (fouten(w, x, max) <= max || (x.length > w.length && fouten(w, x.slice(0, w.length), max) <= max)))) return 2;
  }
  return 0;
}

// velden: [[tekst, gewicht], ...]
export function maakIndex(item, velden) {
  return { item, velden: velden.filter(([t]) => t !== '' && t != null).map(([t, gewicht]) => {
    const tekst = plat(t);
    return { tekst, dicht: dicht(tekst), woorden: woorden(tekst), gewicht };
  }) };
}

// Geeft { goed, ook }: 'goed' bevat alle zoekwoorden, 'ook' een deel ervan.
export function zoek(index, vraag) {
  const termen = plat(vraag).split(/\s+/).filter(t => dicht(t));
  if (!termen.length) return { goed: index.map(x => x.item), ook: [] };
  const goed = [], ook = [];
  for (const rij of index) {
    let som = 0, geraakt = 0;
    for (const term of termen) {
      const groep = GELIJK.find(g => g.includes(term)) ?? [term];
      let beste = 0;
      for (const veld of rij.velden) for (const w of groep)
        beste = Math.max(beste, scoreWoord(w, veld) * veld.gewicht * (w === term ? 1 : 0.6));
      if (beste) { geraakt++; som += beste; }
    }
    if (geraakt === termen.length) goed.push([som, rij.item]);
    else if (geraakt) ook.push([geraakt * 1000 + som, rij.item]);
  }
  const orden = l => l.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  return { goed: orden(goed), ook: orden(ook) };
}
