// Opslag: alle gegevens staan in voorraad.json op de branch 'data' van deze repo.
// Lezen kan iedereen. Opslaan gaat via de GitHub-API met de sleutel die op dit apparaat is ingesteld.

const pages = location.hostname.match(/^(.+)\.github\.io$/);
export const EIGENAAR = pages ? pages[1] : 'paulvanderheijden90';
export const REPO = (pages && location.pathname.split('/')[1]) || 'voorraadthuis';
export const SITE = `https://${EIGENAAR}.github.io/${REPO}/`;
const TAK = 'data', BESTAND = 'voorraad.json';
const API = `https://api.github.com/repos/${EIGENAAR}/${REPO}`;
const SLEUTEL = `${REPO}:sleutel`, KOPIE = `${REPO}:kopie`;

export const leeg = () => ({ versie: 1, volgendeC: 1, volgendeD: 1, componenten: [], dozen: [], projecten: [] });
export const sleutel = () => localStorage.getItem(SLEUTEL) || '';
export const zetSleutel = s => s ? localStorage.setItem(SLEUTEL, s) : localStorage.removeItem(SLEUTEL);
export function kopie() { try { return JSON.parse(localStorage.getItem(KOPIE)); } catch { return null; } }
function onthoud(d) { try { localStorage.setItem(KOPIE, JSON.stringify(d)); } catch { /* vol: dan zonder kopie */ } return d; }

export class Fout extends Error { constructor(tekst, status) { super(tekst); this.status = status; } }

async function vraag(pad, opties = {}) {
  const s = sleutel();
  let r;
  try {
    r = await fetch(API + pad, { cache: 'no-store', ...opties,
      headers: { Accept: 'application/vnd.github+json', ...(s && { Authorization: `Bearer ${s}` }) } });
  } catch { throw new Fout('Geen verbinding. Controleer je internet en probeer het opnieuw.', 0); }
  if (r.ok) return r.json();
  if (r.status === 401) throw new Fout('GitHub accepteert de sleutel niet. Hij is waarschijnlijk verlopen. Maak een nieuwe bij Instellingen.', 401);
  if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0'))
    throw new Fout('GitHub laat even geen verzoeken meer toe. Probeer het over een uur opnieuw.', 429);
  if (r.status === 403) throw new Fout('Deze sleutel mag niet opslaan. Geef hem bij "Contents" het recht "Read and write".', 403);
  if (r.status === 404) throw new Fout('De voorraad is niet gevonden. Controleer of de sleutel voor deze repo geldt.', 404);
  throw new Fout(`GitHub gaf een fout (${r.status}). Probeer het opnieuw.`, r.status);
}

const naarTekst = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
function naarB64(t) {
  let s = '';
  for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b);
  return btoa(s);
}

async function haalMetSha() {
  let r = await vraag(`/contents/${BESTAND}?ref=${TAK}`);
  const sha = r.sha;
  if (!r.content) r = await vraag(`/git/blobs/${sha}`); // boven 1 MB geeft GitHub de inhoud apart
  return { sha, data: { ...leeg(), ...JSON.parse(naarTekst(r.content)) } };
}

export async function laad() {
  try { return onthoud((await haalMetSha()).data); }
  catch (e) {
    // De raw-server loopt tot 5 minuten achter, maar heeft een ruimere limiet.
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${EIGENAAR}/${REPO}/${TAK}/${BESTAND}`, { cache: 'no-store' });
      if (r.ok) return onthoud({ ...leeg(), ...await r.json() });
    } catch { /* geef hieronder de eerste fout */ }
    throw e;
  }
}

// Voert 'wijzig' uit op de nieuwste versie en slaat die op. Heeft een ander apparaat net opgeslagen,
// dan wordt de wijziging opnieuw op díe versie toegepast, zodat er niets verloren gaat.
let rij = Promise.resolve();
export function bewaar(bericht, wijzig) {
  const taak = rij.then(async () => {
    if (!sleutel()) throw new Fout('Dit apparaat kan nog niet opslaan. Stel eerst de sleutel in.', 401);
    for (let poging = 0; ; poging++) {
      const { sha, data } = await haalMetSha();
      const uitkomst = wijzig(data);
      try {
        await vraag(`/contents/${BESTAND}`, { method: 'PUT', body: JSON.stringify({
          message: bericht, branch: TAK, sha, content: naarB64(JSON.stringify(data, null, 1)) }) });
        return { data: onthoud(data), uitkomst };
      } catch (e) {
        if (e.status !== 409 || poging === 5) throw e;
        await new Promise(k => setTimeout(k, 300 * 2 ** poging));
      }
    }
  });
  rij = taak.catch(() => {});
  return taak;
}

export const testSleutel = async () => {
  const r = await vraag('');
  if (!r.permissions?.push) throw new Fout('Deze sleutel mag niet opslaan in deze repo. Geef hem bij "Contents" het recht "Read and write".', 403);
};
