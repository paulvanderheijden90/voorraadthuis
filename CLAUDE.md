# Voorraad

Statische site op GitHub Pages, zonder bouwstap. Teksten zijn in het Nederlands. De site staat op `main`, de gegevens in `voorraad.json` op de branch `data`. De site schrijft daar zelf ook naar: haal de branch dus altijd eerst op en overschrijf geen wijzigingen.

De repo is openbaar. Zet er geen namen, adressen, ordernummers, wachtwoorden of kanaalnamen in, ook niet uit een privé-repo.

## Nieuw project

Een nieuwe repo met een bestellijst krijgt een eigen tab bij Projecten:

1. Lees in die repo de bestellijst (`BESTELLIJST.md` of `*-onderdelen.csv`) en de README's van de print en de behuizing.
2. Voeg in `voorraad.json` een project toe aan `projecten`:
   - `id` (kleine letters en streepjes), `naam`, `kort`, `uitleg`, `beeldtitel`, eventueel `beeldtip`, `beelden` en `regels`.
   - Een regel: `r` (uniek nummer binnen het project), `naam`, `n` (aantal voor 1 stuk), `plek` (op de print), `c` (id van het component in de voorraad, of `""` als het er niet is), en eventueel `tip`, `winkel`, `prijs`, `link`, `eenheid`.
   - `per`: hoeveel stuks er in 1 zakje zitten, als de voorraad per zakje telt. `set: true`: het zit in een kit. `optie: true`: niet verplicht.
3. Zet de afbeelding van de printplaat (voorkant en achterkant, 1400 px breed) op `main` in `projecten/`, en noem hem bij `beelden` met `naam`, `src`, `b` en `h`. Is er geen print, gebruik dan het aansluitschema.

Alleen elektronica: laat schroeven, tie-wraps, tape, plexiglas en ander klein materiaal weg.

Kits blijven kits: een set is 1 component en wordt niet uitgesplitst.

## Testen

    node --test test/*.mjs
