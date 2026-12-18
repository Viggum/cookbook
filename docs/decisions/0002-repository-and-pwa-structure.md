# 0002 Oma repositorio ja PWA-rakenne

- Päivä: 2026-12-18
- Tila: Ehdotettu (hyväksytään V0:n hyväksynnän yhteydessä)
- Vaihe: V0
- Vaatimukset: A8, A11, TS-04, TS-06, TS-07, TS-10

## Tilanne

Reseptikirja on itsenäinen sovellus, joka ei jaa koodia muiden sovellusten kanssa. Sen PWA-pohja (manifest, service worker, CSP ja niiden testit, julkaisutyönkulku) on jo todennettu iPhonella repositoriossa `Viggum/pwa-apps`. Supabase-projektin osoitteen pitää olla sekä sovelluksen koodissa että sivun CSP:ssä.

## Päätös

Oma julkinen repositorio `Viggum/cookbook` (A8), julkaisu osoitteeseen `https://viggum.github.io/cookbook/`. PWA-pohja on kopioitu `pwa-apps`-repositoriosta, eikä sitä jaeta kirjastona. Sovellus on koko sivusto: juuren `index.html` on sovelluksen sivu, ja manifest, `sw.js` ja kuvakkeet ovat hakemistossa `public/`.

Supabasen osoite ja julkinen avain ovat vain tiedostossa `src/config.ts`. Koonnin pieni lisäosa (`vite.config.ts`) kirjoittaa osoitteen `index.html`:n CSP:hen paikkamerkin `__SUPABASE_ORIGIN__` tilalle, ja sama tarkistus hylkää väärän muotoisen osoitteen ja salaisen avaimen sekä testeissä että koonnissa.

## Vaihtoehdot

| Vaihtoehto | Hyödyt | Haitat |
| --- | --- | --- |
| **Valittu:** osoite yhdessä tiedostossa, koonti kirjoittaa sen CSP:hen | Käyttäjä täyttää yhden tiedoston; CSP ja koodi eivät voi erota | Pieni koontilisäosa; raaka `index.html` sisältää paikkamerkin |
| Osoite sekä `src/config.ts`:ssä että `index.html`:ssä, testi vertaa | Ei koontilisäosaa | Kaksi muokattavaa paikkaa |
| Viten ympäristömuuttujat (`.env`) | Viten vakiotapa | `.env*` on rajattu pois versionhallinnasta, joten GitHub Actions ei näkisi arvoja ilman lisäasetuksia |
| Kopioinnin sijaan yhteinen PWA-paketti | Korjaukset yhteen paikkaan | Julkaistava paketti ja versiointi; ylläpitoa kahdelle sovellukselle liikaa |

## Perusteet

- Kopiointi on CLAUDE.md:n ja suunnitelman (B2) mukainen. Kopioidut tiedostot on merkitty kommentilla.
- `pwa-apps`-rakenteesta poiketen sovelluksella ei ole alihakemistoa, koska repositoriossa on vain yksi sovellus. Service workerin `scope` on `/cookbook/`, ja se tallentaa vain oman sivunsa ja koonnin JS- ja CSS-tiedostot. Supabasen pyynnöt ovat eri alkuperässä, joten service worker ei koske niihin.
- Supabasen istunto tallennetaan avaimella `cookbook:auth` (TS-07). `detectSessionInUrl` on pois, koska kirjautuminen on vain salasanalla ja osoitteen #-osa kuuluu reitittimelle.

## Seuraukset

- Uusi Supabase-projekti = muutos vain tiedostoon `src/config.ts`.
- Kuvien näyttäminen (V3) vaatii CSP:hen `img-src`-lisäyksen, ja testi on päivitettävä samalla.
- Linkki sovellusportaaliin on `pwa-apps`-repositorion `index.html`:ssä (tehty käyttäjän luvalla 18.12.2026, B5).
