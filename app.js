import { bewaar, kopie, laad, leeg, sleutel, zetSleutel, testSleutel, SITE, EIGENAAR, REPO } from './opslag.js';
import { maakIndex, plat, zoek } from './zoek.js';
import { FORMATEN, maakStroken, qrSvg } from './labels.js';

// [sleutel, naam, soort, uitleg, gewicht bij zoeken]
const VELDEN = [
  ['naam', 'Naam', 'verplicht', '', 3],
  ['type', 'Type of waarde', 'tekst', 'Bijvoorbeeld 10 kΩ, BC547 of M3 × 10', 2.5],
  ['categorie', 'Categorie', 'lijst', 'Bijvoorbeeld weerstand of sensor', 1.5],
  ['doos', 'Doos', 'doos', '', 0],
  ['plek', 'Plek', 'lijst', 'Vakje in de doos, of een losse plek zoals kast 2', 1.5],
  ['aantal', 'Aantal', 'getal', 'Leeg laten als je dit niet bijhoudt', 0],
  ['minimum', 'Bijbestellen bij', 'getal', 'Vanaf dit aantal staat het bij Bijna op', 0],
  ['leverancier', 'Leverancier', 'lijst', '', 1.5],
  ['bestelnummer', 'Bestelnummer', 'tekst', '', 1.5],
  ['fabrikant', 'Fabrikant', 'lijst', '', 1.2],
  ['prijs', 'Prijs per stuk', 'tekst', '', 0.8],
  ['link', 'Link', 'url', 'Productpagina of datasheet', 0.8],
  ['omschrijving', 'Omschrijving', 'lang', '', 1],
  ['notitie', 'Notitie', 'lang', '', 1],
];
const $ = s => document.querySelector(s), inhoud = $('#inhoud'), zoekveld = $('#zoek');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const opNaam = (a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true }) || a.id - b.id;

let data = kopie() ?? leeg(), geladen = false, laadfout = '';
let route = { naam: '' }, formulier = null, bezig = false;
let weergave = localStorage.getItem(`${REPO}:weergave`) || 'naam', alleenOp = false;
const kies = new Map(); let formaat = localStorage.getItem(`${REPO}:formaat`) || 'middel', labelfilter = '', stroken = [];
if (!FORMATEN[formaat]) formaat = 'middel';

const comp = id => data.componenten.find(c => c.id === id), doos = id => data.dozen.find(d => d.id === id);
const doosNaam = d => d.naam ? `Doos ${d.id}: ${d.naam}` : `Doos ${d.id}`;
const plekVan = c => {
  const d = doos(c.doos);
  return [d && `Doos ${d.id}`, c.plek, d?.locatie].filter(Boolean).join(', ') || 'Nog geen plek';
};
const heeftAantal = c => c.aantal !== '' && c.aantal != null;
const bijnaOp = c => heeftAantal(c) && c.minimum !== '' && c.minimum != null && c.aantal <= c.minimum;
const inDoos = id => data.componenten.filter(c => c.doos === id).sort(opNaam);

let meldTimer;
function meld(t, lang) { clearTimeout(meldTimer); $('#melding').textContent = t; meldTimer = setTimeout(() => $('#melding').textContent = '', lang ? 8000 : 3000); }

// ---------- onderdelen ----------
const rijC = c => `<li><a href="#c${c.id}"><span><span class="naam">${esc(c.naam)}</span><span class="sub">${esc([c.type, c.leverancier].filter(Boolean).join(', '))}</span></span>
<span class="plek">${esc(plekVan(c))}</span><span class="aantal">${bijnaOp(c) ? '<span class="geel">Bijna op</span> ' : ''}${heeftAantal(c) ? `${c.aantal}×` : ''}</span></a></li>`;
const rijD = d => { const n = inDoos(d.id).length; return `<li><a href="#d${d.id}"><span><span class="naam">Doos ${d.id}</span><span class="sub">${esc(d.naam)}</span></span>
<span class="plek">${esc(d.locatie || 'Nog geen locatie')}</span><span class="aantal">${n} ${n === 1 ? 'soort' : 'soorten'}</span></a></li>`; };
const lijst = r => `<ul class="lijst">${r.join('')}</ul>`;
const status = () => laadfout ? `<p class="fout">${esc(laadfout)}${data.componenten.length || data.dozen.length ? ' Je ziet de laatst geladen gegevens.' : ''} <button data-doe="opnieuw">Opnieuw laden</button></p>` : '';
const sleutelTip = () => sleutel() ? '' : `<p class="stil">Op dit apparaat kun je alleen kijken en zoeken. <a href="#instellingen">Stel de sleutel in</a> om ook op te slaan.</p>`;

let index = [], indexVan;
function zoekIndex() {
  if (indexVan === data) return index;
  indexVan = data;
  index = [
    ...data.componenten.map(c => {
      const d = doos(c.doos);
      return maakIndex({ c }, [...VELDEN.filter(v => v[4]).map(([k, , , , g]) => [c[k], g]),
        [`c${c.id}`, 1], [d && `doos ${d.id} d${d.id} ${d.naam} ${d.locatie}`, 1.2], [d?.notitie, 0.7]]);
    }),
    ...data.dozen.map(d => maakIndex({ d }, [[`doos ${d.id} d${d.id}`, 2.5], [d.naam, 2.5], [d.locatie, 1.5], [d.notitie, 1]])),
  ];
  return index;
}

// ---------- pagina's ----------
function overzicht() {
  const q = zoekveld.value.trim();
  document.body.classList.toggle('zoekt', !!q);
  if (!geladen && !data.componenten.length && !data.dozen.length) return status() || '<p class="stil">Voorraad laden…</p>';
  if (q) {
    const { goed, ook } = zoek(zoekIndex(), q), rij = x => x.c ? rijC(x.c) : rijD(x.d);
    if (!goed.length && !ook.length) return `${status()}<h2>Niets gevonden</h2><p>Er is geen component of doos die lijkt op “${esc(q)}”.</p><p class="knoppen"><a class="knop hoofd" href="#nieuw">Component toevoegen</a></p>`;
    return `${status()}${goed.length ? `<h2>${goed.length} gevonden</h2>${lijst(goed.map(rij))}` : '<h2>Geen exacte treffer</h2>'}
${ook.length ? `<div class="groep"><h3>Lijkt erop</h3>${lijst(ook.map(rij))}</div>` : ''}`;
  }
  const op = data.componenten.filter(bijnaOp).length;
  if (!op) alleenOp = false;
  const lijstje = data.componenten.filter(c => !alleenOp || bijnaOp(c)).sort(opNaam);
  let html;
  if (!data.componenten.length) html = '<p>Er staan nog geen componenten in. Maak eerst je dozen aan, of voeg meteen een component toe.</p>';
  else if (weergave === 'plek') {
    const groepen = new Map();
    for (const c of lijstje) {
      const d = doos(c.doos), k = d ? `d${d.id}` : c.plek ? `p${c.plek}` : '';
      if (!groepen.has(k)) groepen.set(k, { d, titel: d ? doosNaam(d) : c.plek || 'Nog geen plek', rang: d ? 0 : c.plek ? 1 : 2, rijen: [] });
      groepen.get(k).rijen.push(c);
    }
    html = [...groepen.values()].sort((a, b) => a.rang - b.rang || (a.d && b.d ? a.d.id - b.d.id : a.titel.localeCompare(b.titel, 'nl', { numeric: true })))
      .map(g => `<div class="groep"><h3>${g.d ? `<a href="#d${g.d.id}">${esc(g.titel)}</a>` : esc(g.titel)}</h3>${g.d ? `<span class="sub">${esc(g.d.locatie || 'Nog geen locatie')}</span>` : ''}${lijst(g.rijen.map(rijC))}</div>`).join('');
  } else html = lijst(lijstje.map(rijC));
  return `${status()}<div class="balk"><h2>${data.componenten.length} ${data.componenten.length === 1 ? 'component' : 'componenten'}</h2><a class="knop hoofd" href="#nieuw">Component toevoegen</a></div>${sleutelTip()}
${data.componenten.length ? `<div class="keuze" style="margin-top:12px"><button data-doe="weergave" data-w="naam" aria-pressed="${weergave === 'naam'}">Op naam</button><button data-doe="weergave" data-w="plek" aria-pressed="${weergave === 'plek'}">Op plek</button>${op ? `<button data-doe="alleenop" aria-pressed="${alleenOp}">Bijna op (${op})</button>` : ''}</div>` : ''}${html}`;
}

function weg(soort, id) {
  if (!geladen) return status() || '<p class="stil">Voorraad laden…</p>';
  return `<h2>${soort} ${id} staat er niet in</h2><p>Hij is verwijderd, of het nummer klopt niet.</p><p class="knoppen"><a class="knop" href="#">Naar het overzicht</a></p>`;
}

function paginaC(id) {
  const c = comp(id);
  if (!c) return weg('Component', id);
  const d = doos(c.doos), rijen = VELDEN.filter(([k]) => !['naam', 'type', 'doos', 'plek', 'aantal'].includes(k) && c[k] !== '' && c[k] != null)
    .map(([k, n]) => `<div><dt>${n}</dt><dd>${k === 'link' && /^https?:\/\//i.test(c[k]) ? `<a href="${esc(c[k])}" target="_blank" rel="noopener noreferrer">${esc(c[k])}</a>` : esc(c[k])}</dd></div>`);
  return `${status()}<h2>${esc(c.naam)}</h2>${c.type ? `<p class="stil" style="font-size:21px;margin-top:4px">${esc(c.type)}</p>` : ''}
<div class="waar">${d ? `<b><a href="#d${d.id}">${esc(doosNaam(d))}</a></b><p>${esc([c.plek, d.locatie].filter(Boolean).join(', ') || 'Deze doos heeft nog geen locatie')}</p>` : `<b>${esc(c.plek || 'Nog geen plek')}</b>`}</div>
<div class="teller"><button data-doe="tel" data-n="-1" aria-label="Eén minder"${heeftAantal(c) && c.aantal > 0 ? '' : ' disabled'}>−</button><b>${heeftAantal(c) ? c.aantal : '?'}</b><button data-doe="tel" data-n="1" aria-label="Eén meer">+</button><span>${heeftAantal(c) ? 'op voorraad' : 'aantal niet ingevuld'}</span>${bijnaOp(c) ? '<span class="geel">Bijna op</span>' : ''}</div>
<div class="kolommen"><div><dl>${rijen.join('')}</dl><div class="knoppen" style="margin-top:22px"><a class="knop hoofd" href="#c${id}/wijzig">Wijzigen</a><a class="knop" href="#labels/c${id}">Label printen</a><a class="knop" href="#nieuw/c${id}">Kopie maken</a><button class="weg" data-doe="verwijder">Verwijderen</button></div></div>
<div class="qr">${qrSvg(`${SITE}#c${id}`)}<p>C${id}</p></div></div>`;
}

function paginaD(id) {
  const d = doos(id);
  if (!d) return weg('Doos', id);
  const cs = inDoos(id);
  return `${status()}<h2>${esc(doosNaam(d))}</h2><div class="waar"><b>${esc(d.locatie || 'Nog geen locatie')}</b></div>${d.notitie ? `<p style="white-space:pre-line">${esc(d.notitie)}</p>` : ''}
<div class="knoppen" style="margin-top:20px"><a class="knop hoofd" href="#nieuw/d${id}">Component toevoegen</a><a class="knop" href="#d${id}/wijzig">Doos wijzigen</a><a class="knop" href="#labels/d${id}">Label printen</a></div>
<div class="groep"><h3>In deze doos</h3>${cs.length ? lijst(cs.map(rijC)) : '<p class="stil">Deze doos is nog leeg.</p>'}</div>
<div class="kolommen"><div><button class="weg" data-doe="verwijder">Doos verwijderen</button></div><div class="qr">${qrSvg(`${SITE}#d${id}`)}<p>Doos ${id}</p></div></div>`;
}

const paginaDozen = () => `${status()}<div class="balk"><h2>${data.dozen.length} ${data.dozen.length === 1 ? 'doos' : 'dozen'}</h2><a class="knop hoofd" href="#nieuwe-doos">Dozen toevoegen</a></div>${sleutelTip()}
${data.dozen.length ? lijst([...data.dozen].sort((a, b) => a.id - b.id).map(rijD)) : '<p>Er zijn nog geen dozen. Elke doos die je toevoegt krijgt vanzelf een nummer.</p>'}`;

const opties = k => [...new Set([...data.componenten.map(c => c[k]), ...(k === 'locatie' ? data.dozen.map(d => d.locatie) : [])].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }));
const datalijst = k => `<datalist id="l-${k}">${opties(k).map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
const formulierSlot = (terug, knop) => `<p class="fout breed" id="formfout" role="alert" hidden></p><div class="knoppen breed"><button class="hoofd" type="submit">${knop}</button><a class="knop" href="${terug}">Annuleren</a></div></form>`;

function formC(id, van) {
  if (id && !comp(id)) return weg('Component', id);
  if (van && !geladen) return status() || '<p class="stil">Voorraad laden…</p>';
  const bron = id ? comp(id) : van?.[0] === 'c' ? { ...comp(+van.slice(1)), aantal: '' } : { doos: van ? +van.slice(1) : '' };
  formulier = { soort: 'c', id, oud: Object.fromEntries(VELDEN.map(([k]) => [k, id ? bron[k] ?? '' : ''])), k: crypto.randomUUID() };
  return `<h2>${id ? `${esc(bron.naam)} wijzigen` : 'Component toevoegen'}</h2>${sleutelTip()}<form class="formulier" data-form>${VELDEN.map(([k, n, soort, uitleg]) => {
    const w = esc(bron[k]), kop = `${n}${uitleg ? `<small>${uitleg}</small>` : ''}`;
    if (soort === 'doos') return `<label>${kop}<small>Elke doos heeft een eigen nummer en locatie</small><select name="doos"><option value="">Niet in een doos</option>${[...data.dozen].sort((a, b) => a.id - b.id).map(d => `<option value="${d.id}"${d.id === bron.doos ? ' selected' : ''}>${esc([doosNaam(d), d.locatie].filter(Boolean).join(', '))}</option>`).join('')}</select></label>`;
    if (soort === 'lang') return `<label class="breed">${kop}<textarea name="${k}">${w}</textarea></label>`;
    const extra = { verplicht: 'required', getal: 'type="number" inputmode="numeric" min="0" step="1"', url: 'type="url" placeholder="https://"', lijst: `list="l-${k}"` }[soort] ?? '';
    return `<label${k === 'naam' ? ' class="breed"' : ''}>${kop}<input name="${k}" value="${w}" autocomplete="off" ${extra}></label>${soort === 'lijst' ? datalijst(k) : ''}`;
  }).join('')}${formulierSlot(id ? `#c${id}` : van ? `#${van}` : '#', 'Opslaan')}`;
}

function formD(id) {
  const d = id ? doos(id) : { naam: '', locatie: '', notitie: '' };
  if (!d) return weg('Doos', id);
  formulier = { soort: 'd', id, oud: { naam: d.naam ?? '', locatie: d.locatie ?? '', notitie: d.notitie ?? '' }, k: crypto.randomUUID() };
  return `<h2>${id ? `Doos ${id} wijzigen` : 'Dozen toevoegen'}</h2>${id ? '' : '<p>Elke doos krijgt vanzelf het volgende nummer. De naam en locatie kun je later per doos invullen.</p>'}${sleutelTip()}<form class="formulier" data-form>
${id ? '' : '<label class="breed">Hoeveel dozen?<input name="hoeveel" type="number" inputmode="numeric" min="1" max="100" step="1" value="1" required></label>'}
<label>Naam<small>Bijvoorbeeld sensoren. Mag leeg blijven.</small><input name="naam" value="${esc(d.naam)}" autocomplete="off"></label>
<label>Locatie<small>Bijvoorbeeld zolder, stelling 2, plank 3</small><input name="locatie" list="l-locatie" value="${esc(d.locatie)}" autocomplete="off"></label>${datalijst('locatie')}
<label class="breed">Notitie<textarea name="notitie">${esc(d.notitie)}</textarea></label>${formulierSlot(id ? `#d${id}` : '#dozen', 'Opslaan')}`;
}

// ---------- labels ----------
const labelDoel = k => k[0] === 'd' ? doos(+k.slice(1)) : comp(+k.slice(1));
function labelRijen() {
  const alles = [...[...data.dozen].sort((a, b) => a.id - b.id).map(d => [`d${d.id}`, `Doos ${d.id}`, d.naam]), ...[...data.componenten].sort(opNaam).map(c => [`c${c.id}`, c.naam, c.type])];
  const w = plat(labelfilter).split(/\s+/);
  return alles.filter(r => w.every(x => plat(r.join(' ')).includes(x)));
}
const labelLijst = () => { const r = labelRijen(); return r.length ? r.map(([k, n, s]) => `<li><span><span class="naam">${esc(n)}</span><span class="sub">${esc(s)}</span></span><span class="stap"><button data-doe="label" data-k="${k}" data-n="-1" aria-label="Minder labels voor ${esc(n)}">−</button><output>${kies.get(k) ?? 0}</output><button data-doe="label" data-k="${k}" data-n="1" aria-label="Meer labels voor ${esc(n)}">+</button></span></li>`).join('') : '<li class="stil">Niets gevonden.</li>'; };

function paginaLabels() {
  if (!geladen && !data.dozen.length && !data.componenten.length) return status() || '<p class="stil">Voorraad laden…</p>';
  for (const k of [...kies.keys()]) if (!labelDoel(k)) kies.delete(k);
  return `${status()}<h2>Labels printen</h2><p>Kies wat je wilt printen. De labels komen samen op één strook van 62 mm, met kniplijnen ertussen.</p><div class="labels"><div>
<label>Zoek een doos of component<input id="labelfilter" type="search" value="${esc(labelfilter)}" autocomplete="off"></label>
<div class="knoppen" style="margin-top:12px"><button data-doe="kiesalles">Van alles één</button><button data-doe="kiesniets">Leegmaken</button></div><ul class="rijtje" id="labellijst">${labelLijst()}</ul></div>
<div class="voorbeeld"><h3>Formaat</h3><div class="keuze">${Object.entries(FORMATEN).map(([k, f]) => `<button data-doe="formaat" data-f="${k}" aria-pressed="${k === formaat}">${f.naam}</button>`).join('')}</div>
<p class="stil" id="labelinfo"></p><div class="knoppen" style="margin-top:12px"><button class="hoofd" data-doe="print">Printen</button><button data-doe="png">Afbeelding opslaan</button><button data-doe="deel" hidden>Delen</button></div><div class="strook" id="strook"></div></div></div>`;
}

let tekenbeurt = 0;
async function toonStrook() {
  const beurt = ++tekenbeurt, labels = [];
  for (const [k, n] of kies) {
    const x = labelDoel(k);
    if (x) for (let i = 0; i < n; i++) labels.push(k[0] === 'd' ? { url: `${SITE}#${k}`, kop: `Doos ${x.id}`, sub: x.naam, doos: true } : { url: `${SITE}#${k}`, kop: x.naam, sub: [x.type, k.toUpperCase()].filter(Boolean).join(', ') });
  }
  const klaar = labels.length ? await maakStroken(labels, formaat) : [];
  if (beurt !== tekenbeurt || !$('#strook')) return;
  stroken = klaar;
  $('#strook').replaceChildren(...stroken); $('#strook').hidden = !stroken.length;
  const mm = stroken.reduce((s, c) => s + c.height, 0) * 25.4 / 300;
  $('#labelinfo').textContent = labels.length ? `${labels.length} ${labels.length === 1 ? 'label' : 'labels'}, ${FORMATEN[formaat].uitleg}. Samen ${Math.ceil(mm / 10)} cm van de rol.` : `${FORMATEN[formaat].uitleg}. Nog niets gekozen.`;
  for (const b of document.querySelectorAll('[data-doe=print],[data-doe=png],[data-doe=deel]')) b.disabled = !stroken.length;
  $('[data-doe=deel]').hidden = !navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });
}
const pngs = () => Promise.all(stroken.map((c, i) => new Promise(k => c.toBlob(b => k(new File([b], `labels-62mm${stroken.length > 1 ? `-${i + 1}` : ''}.png`, { type: 'image/png' })), 'image/png'))));

async function print() {
  // Elke strook wordt één pagina van 62 mm breed, precies zo lang als de labels.
  const stijl = $('#paginamaat') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'paginamaat' }));
  const hoog = c => Math.ceil(c.height * 25.4 / 300) + 1;
  stijl.textContent = `@media print{@page{margin:0}${stroken.map((c, i) => `@page s${i}{size:62mm ${hoog(c)}mm;margin:0}#afdruk img:nth-child(${i + 1}){page:s${i}}`).join('')}}`;
  const beelden = stroken.map(c => Object.assign(new Image(), { src: c.toDataURL('image/png'), alt: '' }));
  await Promise.all(beelden.map(b => b.decode()));
  $('#afdruk').replaceChildren(...beelden);
  window.print();
}

// ---------- instellingen ----------
const tokenLink = `https://github.com/settings/personal-access-tokens/new?name=Voorraad&description=Opslaan+op+de+voorraadsite&target_name=${EIGENAAR}&expires_in=365&contents=write`;
const paginaInst = () => `<h2>Opslaan op dit apparaat</h2>${sleutel() ? `<p>Dit apparaat kan opslaan.</p><div class="groep"><h3>Je telefoon koppelen</h3><p>Laat de code zien en scan hem met de camera van je telefoon. Deel deze code met niemand: wie hem heeft, kan de voorraad wijzigen.</p><div class="knoppen" style="margin-top:14px"><button class="hoofd" data-doe="koppel">Code laten zien</button></div><div class="qr" id="koppel" style="max-width:300px;margin-top:16px"></div></div>
<div class="groep"><h3>Sleutel verwijderen</h3><p>Dit apparaat kan daarna alleen nog kijken en zoeken.</p><div class="knoppen" style="margin-top:14px"><button class="weg" data-doe="ontkoppel">Sleutel verwijderen</button></div></div>`
  : `<p>Iedereen met het adres kan de voorraad bekijken. Om op te slaan heeft een apparaat één keer een sleutel van GitHub nodig.</p>
<ol style="max-width:62ch;padding-left:1.3em"><li><a href="${tokenLink}" target="_blank" rel="noopener">Maak een sleutel op GitHub</a>.</li><li>Kies bij Repository access voor Only select repositories, en dan <strong>${esc(REPO)}</strong>.</li><li>Controleer bij Permissions of Contents op Read and write staat.</li><li>Klik op Generate token, kopieer de sleutel en plak hem hieronder.</li></ol>
<form class="formulier" data-sleutel><label class="breed">Sleutel<input name="sleutel" type="password" autocomplete="off" required placeholder="github_pat_…"></label><p class="fout breed" id="formfout" role="alert" hidden></p><div class="knoppen breed"><button class="hoofd">Sleutel bewaren</button></div></form>
<p class="stil">Doe dit het makkelijkst op je computer. Daarna koppel je je telefoon door een code te scannen.</p>`}`;

async function neemSleutel(s) {
  const oud = sleutel();
  zetSleutel(s.trim());
  try { await testSleutel(); } catch (e) { zetSleutel(oud); throw e; }
  meld('Dit apparaat kan nu opslaan');
  herlaad();
}

// ---------- route ----------
function leesRoute() {
  const h = decodeURIComponent(location.hash.slice(1)); let m;
  if ((m = h.match(/^([cd])(\d+)(\/wijzig)?$/i))) return { naam: m[1].toLowerCase() + (m[3] ? '-form' : ''), id: +m[2] };
  if ((m = h.match(/^nieuw(?:\/([cd]\d+))?$/))) return { naam: 'c-form', van: m[1] };
  if (h === 'nieuwe-doos') return { naam: 'd-form' };
  if ((m = h.match(/^labels(?:\/([cd]\d+))?$/))) return { naam: 'labels', van: m[1] };
  return { naam: ['dozen', 'instellingen'].includes(h) ? h : '' };
}
function toon() {
  formulier = null;
  const { naam, id, van } = route;
  document.body.classList.toggle('binnen', naam !== '');
  document.body.classList.remove('zoekt');
  inhoud.innerHTML = { '': overzicht, c: () => paginaC(id), d: () => paginaD(id), 'c-form': () => formC(id, van), 'd-form': () => formD(id), dozen: paginaDozen, labels: paginaLabels, instellingen: paginaInst }[naam]();
  const nav = { '': '', c: '', 'c-form': '', d: 'dozen', 'd-form': 'dozen' }[naam] ?? naam;
  for (const a of document.querySelectorAll('nav a')) a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  const h = inhoud.querySelector('h2')?.textContent;
  document.title = naam && h ? `${h} | Voorraad` : 'Voorraad';
  if (naam === 'labels') toonStrook();
}
function naarRoute() {
  const m = location.hash.match(/^#sleutel=(.+)$/);
  if (m) {
    history.replaceState(null, '', '#instellingen');
    neemSleutel(decodeURIComponent(m[1])).then(() => { if (route.naam === 'instellingen') toon(); }, e => meld(e.message, true));
  }
  route = leesRoute();
  if (route.van && route.naam === 'labels') {
    kies.set(route.van, Math.max(1, kies.get(route.van) ?? 0));
    history.replaceState(null, '', '#labels');
  }
  toon();
  scrollTo(0, 0);
}

async function herlaad() {
  try {
    const nieuw = await laad();
    // Tijdens het opslaan is de eigen versie nieuwer.
    if (!bezig && !telt.size) data = nieuw;
    geladen = true; laadfout = '';
  } catch (e) { laadfout = e.message; }
  if (!formulier && !(route.naam === 'instellingen') && document.activeElement?.id !== 'labelfilter') toon();
}

// ---------- opslaan ----------
async function opslaan(bericht, wijzig) {
  bezig = true;
  try { const r = await bewaar(bericht, wijzig); data = r.data; geladen = true; laadfout = ''; return r.uitkomst; }
  finally { bezig = false; }
}
const nu = () => new Date().toISOString();

async function verstuur(f) {
  const { soort, id, oud, k } = formulier, w = Object.fromEntries(new FormData(f));
  for (const x in w) w[x] = w[x].trim();
  if (soort === 'c') for (const g of ['aantal', 'minimum', 'doos']) w[g] = w[g] === '' ? '' : Number(w[g]);
  const anders = Object.fromEntries(Object.entries(w).filter(([x, v]) => x !== 'hoeveel' && v !== oud[x]));
  if (soort === 'c') {
    const nr = await opslaan(`${w.naam} ${id ? 'gewijzigd' : 'toegevoegd'}`, d => {
      if (id) {
        const c = d.componenten.find(c => c.id === id);
        if (!c) throw new Error('Dit component is intussen op een ander apparaat verwijderd.');
        Object.assign(c, anders, { gewijzigd: nu() });
        return id;
      }
      // k voorkomt een dubbele als de vorige poging wel aankwam maar het antwoord niet.
      const al = d.componenten.find(c => c.k === k);
      if (al) return al.id;
      const c = { id: d.volgendeC++, k, ...w, gewijzigd: nu() };
      d.componenten.push(c);
      return c.id;
    });
    return `#c${nr}`;
  }
  const n = id ? 1 : Number(w.hoeveel); delete w.hoeveel;
  const nr = await opslaan(id ? `Doos ${id} gewijzigd` : `${n} ${n === 1 ? 'doos' : 'dozen'} toegevoegd`, d => {
    if (id) {
      const x = d.dozen.find(x => x.id === id);
      if (!x) throw new Error('Deze doos is intussen op een ander apparaat verwijderd.');
      Object.assign(x, anders);
      return id;
    }
    const al = d.dozen.find(x => x.k === k);
    if (al) return al.id;
    const eerste = d.volgendeD;
    for (let i = 0; i < n; i++) d.dozen.push({ id: d.volgendeD++, k, ...w });
    return eerste;
  });
  return n === 1 ? `#d${nr}` : '#dozen';
}

// Snel achter elkaar tikken op + en − wordt één keer opgeslagen.
const telt = new Map();
function tel(id, n) {
  if (!sleutel()) return meld('Stel eerst de sleutel in bij Instellingen', true);
  const c = comp(id), oud = Number(c.aantal || 0), nieuw = Math.max(0, oud + n);
  c.aantal = nieuw;
  const t = telt.get(id) ?? { n: 0 };
  t.n += nieuw - oud;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => bewaarTelling(id), 900);
  telt.set(id, t);
  toon();
  inhoud.querySelector(`[data-doe=tel][data-n="${n}"]`)?.focus();
}
async function bewaarTelling(id) {
  const t = telt.get(id); telt.delete(id);
  const naam = comp(id)?.naam;
  try {
    await opslaan(`${naam}: aantal ${t.n < 0 ? '' : '+'}${t.n}`, d => {
      const c = d.componenten.find(c => c.id === id);
      if (c) Object.assign(c, { aantal: Math.max(0, Number(c.aantal || 0) + t.n), gewijzigd: nu() });
    });
    // Tikken die tijdens het opslaan kwamen, staan nog niet in de opgeslagen versie.
    for (const [i, x] of telt) if (comp(i)) comp(i).aantal = Math.max(0, Number(comp(i).aantal || 0) + x.n);
    meld('Aantal opgeslagen');
  } catch (e) { const c = comp(id); if (c) c.aantal = Math.max(0, c.aantal - t.n); meld(`Aantal niet opgeslagen. ${e.message}`, true); }
  if (!formulier && route.naam === 'c') toon();
}
addEventListener('beforeunload', e => { if (telt.size || bezig) e.preventDefault(); });

async function verwijder(knop) {
  const { naam: soort, id } = route, n = soort === 'd' ? inDoos(id).length : 0;
  const vraag = soort === 'c' ? `${comp(id).naam} verwijderen?` : `Doos ${id} verwijderen?${n ? ` De ${n} soorten erin blijven bewaard, maar hebben dan geen doos meer.` : ''}`;
  if (!confirm(vraag)) return;
  knop.disabled = true;
  try {
    await opslaan(`${soort === 'c' ? comp(id).naam : `Doos ${id}`} verwijderd`, d => {
      if (soort === 'c') d.componenten = d.componenten.filter(c => c.id !== id);
      else { d.dozen = d.dozen.filter(x => x.id !== id); for (const c of d.componenten) if (c.doos === id) c.doos = ''; }
    });
    meld('Verwijderd');
    location.replace(soort === 'c' ? '#' : '#dozen');
  } catch (e) { knop.disabled = false; meld(e.message, true); }
}

const doe = {
  opnieuw: herlaad,
  weergave: b => { weergave = b.dataset.w; localStorage.setItem(`${REPO}:weergave`, weergave); toon(); },
  alleenop: () => { alleenOp = !alleenOp; toon(); },
  tel: b => tel(route.id, +b.dataset.n),
  verwijder,
  label: b => { const k = b.dataset.k, n = Math.min(99, Math.max(0, (kies.get(k) ?? 0) + +b.dataset.n)); n ? kies.set(k, n) : kies.delete(k); b.parentNode.querySelector('output').textContent = n; toonStrook(); },
  kiesalles: () => { for (const [k] of labelRijen()) if (!kies.has(k)) kies.set(k, 1); $('#labellijst').innerHTML = labelLijst(); toonStrook(); },
  kiesniets: () => { kies.clear(); $('#labellijst').innerHTML = labelLijst(); toonStrook(); },
  formaat: b => { formaat = b.dataset.f; localStorage.setItem(`${REPO}:formaat`, formaat); for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); toonStrook(); },
  print,
  png: async () => { for (const f of await pngs()) { const u = URL.createObjectURL(f), a = Object.assign(document.createElement('a'), { href: u, download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); } },
  deel: async () => { try { await navigator.share({ files: await pngs() }); } catch (e) { if (e.name !== 'AbortError') meld('Delen is niet gelukt. Sla de afbeelding op.', true); } },
  koppel: () => { $('#koppel').innerHTML = qrSvg(`${SITE}#sleutel=${encodeURIComponent(sleutel())}`); },
  ontkoppel: () => { if (confirm('Sleutel van dit apparaat verwijderen?')) { zetSleutel(''); toon(); } },
};

inhoud.addEventListener('click', e => { const b = e.target.closest('[data-doe]'); if (b) doe[b.dataset.doe](b); });
inhoud.addEventListener('input', e => { if (e.target.id === 'labelfilter') { labelfilter = e.target.value; $('#labellijst').innerHTML = labelLijst(); } });
inhoud.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, knop = f.querySelector('.hoofd'), fout = $('#formfout'), tekst = knop.textContent;
  if (knop.disabled) return;
  knop.disabled = true; knop.textContent = 'Bezig…'; fout.hidden = true;
  try {
    if ('sleutel' in f.dataset) { await neemSleutel(f.elements.sleutel.value); toon(); return; }
    const doel = await verstuur(f);
    if (!f.isConnected) return;
    meld('Opgeslagen');
    location.replace(doel);
  } catch (err) { fout.textContent = err.message; fout.hidden = false; }
  finally { knop.disabled = false; knop.textContent = tekst; }
});
$('#zoekform').addEventListener('submit', e => { e.preventDefault(); zoekveld.blur(); });
zoekveld.addEventListener('input', () => { inhoud.innerHTML = overzicht(); });
addEventListener('hashchange', naarRoute);
addEventListener('visibilitychange', () => { if (!document.hidden) herlaad(); });

// De bakjes in de kast in de kop.
$('#bakken').innerHTML = Array.from({ length: 24 }, (_, i) => {
  const x = 112 + (i % 8) * 83, y = 42 + Math.floor(i / 8) * 52, geel = i === 13;
  return `<path d="M${x} ${y}h75v40h-75z" fill="${geel ? '#ffd21f' : i % 5 === 2 ? '#8fb7c4' : '#f3e3d8'}"/><path d="M${x + 22} ${y + 8}h31v12h-31z" fill="#fff"/><path d="M${x + 27} ${y + 27}h21v5h-21z" fill="#5c0a0d"/>`;
}).join('');

naarRoute();
herlaad();
