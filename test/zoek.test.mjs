import test from 'node:test';
import assert from 'node:assert/strict';
import { maakIndex, zoek } from '../zoek.js';

const rij = (id, ...velden) => maakIndex(id, velden.map(v => [v, 1]));
const index = [
  rij('r', 'Weerstand', '10 kΩ', 'Conrad', 'Doos 3, zolder'),
  rij('c', 'Condensator', '4,7 µF', 'Mouser'),
  rij('s', 'Temperatuursensor', 'DS18B20', 'TinyTronics'),
  rij('e', 'ESP32-C3 SuperMini', '', 'TinyTronics'),
];
const goed = q => zoek(index, q).goed;

test('vindt op elk gegeven', () => {
  assert.deepEqual(goed('conrad'), ['r']);
  assert.deepEqual(goed('zolder'), ['r']);
  assert.deepEqual(goed('ds18'), ['s']);
  assert.deepEqual(goed('sensor'), ['s']);
});
test('spaties, streepjes en eenheden maken niet uit', () => {
  assert.deepEqual(goed('10k'), ['r']);
  assert.deepEqual(goed('esp32c3'), ['e']);
  assert.deepEqual(goed('4.7uF'), ['c']);
});
test('typefouten en andere woorden', () => {
  assert.deepEqual(goed('weerstant'), ['r']);
  assert.deepEqual(goed('elco'), ['c']);
  assert.deepEqual(goed('tinytronic temperatur'), ['s']);
});
test('een deel van de woorden komt onder Lijkt erop', () => {
  const u = zoek(index, 'tinytronics ds18b20');
  assert.deepEqual(u.goed, ['s']);
  assert.deepEqual(u.ook, ['e']);
});
test('onzin geeft niets', () => assert.deepEqual(zoek(index, 'xqzwv'), { goed: [], ook: [] }));
