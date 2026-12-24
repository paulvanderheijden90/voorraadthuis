// Labels voor een Brother-printer met een doorlopende rol van 62 mm.
// De kop print 696 punten breed (58,9 mm) op 300 dpi; elke QR-module is een heel aantal punten, dus scherp.
import qrcode from './vendor/qrcode.mjs';

export const BREED = 696, PER_MM = 300 / 25.4;
const MAX_HOOG = Math.round(900 * PER_MM); // de printers gaan tot 1 meter per strook
export const FORMATEN = {
  groot: { naam: 'Groot', uitleg: '1 naast elkaar, 59 × 26 mm', kolommen: 1, hoog: 307, qr: 264, correctie: 'M' },
  middel: { naam: 'Middel', uitleg: '2 naast elkaar, 29 × 16 mm', kolommen: 2, hoog: 189, qr: 149, correctie: 'L' },
  klein: { naam: 'Klein', uitleg: '3 naast elkaar, 19 × 24 mm', kolommen: 3, hoog: 284, qr: 170, correctie: 'L' },
};
const letter = (px, dik = 700) => `${dik} ${px}px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif`;

function tekenQr(ctx, tekst, x, y, vak, correctie) {
  const qr = qrcode(0, correctie);
  qr.addData(tekst);
  qr.make();
  const n = qr.getModuleCount(), m = Math.max(1, Math.floor(vak / n)), rand = Math.floor((vak - n * m) / 2);
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++)
    if (qr.isDark(r, k)) ctx.fillRect(x + rand + k * m, y + rand + r * m, m, m);
}

function breek(ctx, tekst, breed) {
  const regels = [];
  let regel = '';
  for (let w of tekst.split(/\s+/)) {
    if (ctx.measureText(regel ? `${regel} ${w}` : w).width <= breed) { regel = regel ? `${regel} ${w}` : w; continue; }
    if (regel) regels.push(regel);
    while (ctx.measureText(w).width > breed) {
      let i = w.length - 1;
      while (i > 1 && ctx.measureText(w.slice(0, i) + '-').width > breed) i--;
      regels.push(w.slice(0, i) + '-');
      w = w.slice(i);
    }
    regel = w;
  }
  if (regel) regels.push(regel);
  return regels;
}

// Kiest de grootste letter waarbij de tekst binnen het vak past.
function pas(ctx, tekst, breed, hoog, max, min, dik) {
  for (let px = max; ; px -= 2) {
    ctx.font = letter(px, dik);
    let regels = breek(ctx, tekst, breed);
    const lijn = Math.round(px * 1.08), aantal = Math.max(1, Math.floor(hoog / lijn));
    const gebroken = regels.some(r => r.endsWith('-') && !tekst.includes(r));
    if ((regels.length <= aantal && !gebroken) || px <= min) {
      if (regels.length > aantal) {
        regels = regels.slice(0, aantal);
        let l = regels[aantal - 1];
        while (l && ctx.measureText(l + '…').width > breed) l = l.slice(0, -1);
        regels[aantal - 1] = l + '…';
      }
      return { regels, lijn, font: ctx.font, hoog: regels.length * lijn };
    }
  }
}
function schrijf(ctx, blok, x, y) {
  ctx.font = blok.font;
  blok.regels.forEach((r, i) => ctx.fillText(r, x, y + i * blok.lijn));
  return y + blok.hoog;
}

function tekenLabel(ctx, l, x, y, b, f) {
  const onder = f.kolommen === 3;
  tekenQr(ctx, l.url, onder ? x + Math.round((b - f.qr) / 2) : x + 16, y + 20, f.qr, f.correctie);
  const tx = onder ? x + 10 : x + f.qr + 32, tb = b - (tx - x) - 6;
  const ty = onder ? y + f.qr + 30 : y + 20, th = onder ? f.hoog - f.qr - 50 : f.hoog - 40;
  const groot = f.kolommen === 1;
  const kop = pas(ctx, l.kop, tb, th, l.doos ? (groot ? 96 : onder ? 36 : 46) : (groot ? 60 : 28), 20);
  const rest = th - kop.hoog;
  const sub = l.sub && rest >= 22 ? pas(ctx, l.sub, tb, rest - 4, groot ? 40 : 24, 18, 600) : null;
  const totaal = kop.hoog + (sub ? sub.hoog + 4 : 0);
  let ny = onder ? ty : ty + Math.round((th - totaal) / 2);
  ctx.textAlign = onder ? 'center' : 'left';
  const mx = onder ? x + b / 2 : tx;
  ny = schrijf(ctx, kop, mx, ny);
  if (sub) schrijf(ctx, sub, mx, ny + 4);
}

// labels: [{url, kop, sub, doos}]. Geeft één canvas per strook.
export async function maakStroken(labels, formaat) {
  const f = FORMATEN[formaat], b = BREED / f.kolommen;
  await Promise.all([document.fonts.load(letter(40)), document.fonts.load(letter(40, 600))]).catch(() => {});
  const perStrook = Math.floor(MAX_HOOG / f.hoog) * f.kolommen, stroken = [];
  for (let s = 0; s < labels.length; s += perStrook) {
    const deel = labels.slice(s, s + perStrook), rijen = Math.ceil(deel.length / f.kolommen);
    const c = document.createElement('canvas');
    c.width = BREED; c.height = rijen * f.hoog;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = ctx.strokeStyle = '#000'; ctx.textBaseline = 'top';
    deel.forEach((l, i) => tekenLabel(ctx, l, (i % f.kolommen) * b, Math.floor(i / f.kolommen) * f.hoog, b, f));
    ctx.lineWidth = 2; ctx.setLineDash([12, 10]); ctx.beginPath();
    for (let r = 1; r < rijen; r++) { ctx.moveTo(0, r * f.hoog); ctx.lineTo(BREED, r * f.hoog); }
    for (let k = 1; k < f.kolommen; k++) { ctx.moveTo(k * b, 0); ctx.lineTo(k * b, c.height); }
    ctx.stroke();
    stroken.push(c);
  }
  return stroken;
}

export function qrSvg(tekst) {
  const qr = qrcode(0, 'M');
  qr.addData(tekst);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
}
