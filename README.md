# Voorraad

Een website die laat zien welke componenten er zijn en waar ze liggen, met QR-labels voor componenten en dozen.

De site staat op GitHub Pages: `https://paulvanderheijden90.github.io/voorraadthuis/`. Alles zit in deze ene repo:

- Branch `main`: de website.
- Branch `data`: `voorraad.json` met alle componenten, dozen en projecten. De site schrijft hier zelf naar. Elke wijziging is een commit, dus oude versies zijn terug te halen.

Deze repo is openbaar, en de voorraad dus ook. Zet er geen persoonlijke gegevens in.

## Opslaan

Kijken en zoeken kan iedereen. Om op te slaan heeft een apparaat één keer een GitHub-sleutel nodig. De stappen staan op de site bij Instellingen. Daar kun je ook je telefoon koppelen door een code te scannen. De sleutel blijft op het apparaat en komt niet in deze repo.

## Projecten en bestellingen

Bij Projecten heeft elk project een eigen tab: wat er uit de voorraad komt, wat nog besteld moet worden en onderaan de printplaat. Een nieuwe repo met een bestellijst krijgt ook een tab. Hoe dat gaat staat in [CLAUDE.md](CLAUDE.md).

Bij Besteld staat wat onderweg is en wat binnen is.

## Labels

Voor een Brother-labelprinter met een doorlopende rol van 62 mm (bijvoorbeeld DK-22205). Kies bij Labels wat je wilt printen; alles komt op één strook met kniplijnen.

- **Printen**: kies in het printvenster de Brother, papier 62 mm, schaal 100% en geen marges.
- **Afbeelding opslaan** of **Delen**: een afbeelding van 696 punten breed op 300 dpi, voor P-touch Editor of de Brother-app op je telefoon.

De QR-codes bevatten het adres van de site. Verander de naam van de repo dus niet meer nadat je labels hebt geplakt.

## Testen

    node --test test/*.mjs

`vendor/qrcode.mjs` is [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT).
