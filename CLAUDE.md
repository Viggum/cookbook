# CLAUDE.md – cookbook / Reseptikirja

Kahden käyttäjän yhteinen reseptikirja PWA-sovelluksena. Sovellus julkaistaan GitHub Pagesiin osoitteeseen `https://viggum.github.io/cookbook/`, ja sen taustapalveluna on Supabase (kirjautuminen, tietokanta ja kuvat). Käyttöliittymässä sovelluksen nimi on **Reseptikirja**, ja repositorio ja tekninen tunniste ovat `cookbook`.

**Seuraavaksi: V0–V4 ja V6–V9 on hyväksytty (0.9.1). V10 (tagit, 0.10.0) on toteutettu ja odottaa SQL 006:ta, julkaisua ja iPhone-testiä. Jäljellä ovat myös V5:n iPhone-testit.** Tarkista ajantasainen tilanne aina tiedostosta `PROGRESS.md`.

## Dokumentit

| Tiedosto | Sisältö | Lue |
| --- | --- | --- |
| `docs/REQUIREMENTS.md` | Hyväksytyt vaatimukset A1–A11 (VR, HS, EV, TS) sekä jäsennys- ja skaalaussäännöt A5 | Ennen jokaista vaihetta niiltä osin kuin vaihe koskee |
| `docs/IMPLEMENTATION_PLAN.md` | Toteutussuunnitelma B1–B8, SQL-luonnos ja vaiheet V0–V5 | Aina ennen toteutusta |
| `PROGRESS.md` | Tilanne, vaiheiden tarkistuslistat ja käyttäjän tehtävät | Jokaisen istunnon alussa |
| `docs/decisions/` | Tekniset päätösdokumentit | Ennen päätöstä, joka voi kumota aiemman |

## Tavoitteet tärkeysjärjestyksessä

1. Reseptit ovat tallessa ja yhteisiä 2. Nopea käyttöönotto 3. Täydellinen maksuttomuus 4. Sujuva käyttö iPhonella 5. Vähäinen ylläpitotarve 6. Yksinkertainen arkkitehtuuri

## Ehdottomat vaatimukset

- **0 €.** Supabasen ilmaistaso ilman maksutapaa. Ei palveluja, jotka voivat laskuttaa, eikä maksullisia tasoja.
- **Repositorio on julkinen.** Repositorioon ei koskaan tallenneta Supabasen salaista avainta (secret / service_role), käyttäjien sähköposteja, nimiä tai käyttäjätunnisteita (UUID), reseptejä, kuvia eikä varmuuskopioita. Sovelluksessa saa olla vain Supabasen projektin osoite ja julkinen avain (publishable key).
- **Pääsy rajataan tietokannassa.** RLS on päällä kaikissa tauluissa ja kuvasäiliössä, ja vain `members`-taulun käyttäjät pääsevät tietoihin. Sovelluksen tarkistuksiin ei luoteta tietoturvassa.
- **Tallennus ei saa jättää puolikasta tilaa.** Kuva ensin, tietue sen jälkeen, ja vanha kuva poistetaan vasta onnistuneen tallennuksen jälkeen (EV-01).
- **Jäsennys ja skaalaus ovat puhtaita funktioita** A5:n sääntöjen mukaan, ja alkuperäinen ainesosarivi tallennetaan aina sellaisenaan.
- **Reseptien teksti näytetään aina tekstinä** (`textContent`), ei koskaan HTML:nä.
- **Hyväksymisalusta on iPhone kotinäytön PWA:na** (vanhin laite iPhone 11 Pro Max, iOS 26). Tietokoneella toimiminen ei riitä.
- **Eristys:** kaikki `viggum.github.io`-sivut jakavat saman alkuperän. Tallennusavaimet, välimuistien nimet ja Supabasen istunnon `storageKey` alkavat tunnisteella `cookbook`.

## Arkkitehtuuriperiaatteet

- Staattinen PWA (TypeScript, Vite, Vitest), ei omaa palvelinkoodia. Sovellus puhuu suoraan Supabaselle kirjastolla `@supabase/supabase-js`.
- Ei käyttöliittymäkehystä (sama ratkaisu kuin `pwa-apps`-repositoriossa). Reititys osoitteen #-osalla.
- Kaikkien reseptien tekstit ladataan avattaessa muistiin. Haku, suodatus ja skaalaus tehdään puhelimessa.
- Kuvat pakataan selaimessa (`createImageBitmap` ja canvas → JPEG) kahteen kokoon, ja ladatut kuvat säilytetään laitteen välimuistissa. Kuvatiedostoa ei koskaan korvata, vaan vaihdettu kuva saa uuden nimen.
- Tietokannan rakenne on numeroituina SQL-tiedostoina hakemistossa `supabase/migrations/`. Käyttäjä ajaa ne Supabasen SQL-editorissa.
- Uusi riippuvuus vain perustellusta syystä ja käyttäjän luvalla. Suunnitelmassa hyväksytyt: `@supabase/supabase-js`, `fflate` (V5), `vite`, `vitest`, `fast-check`, `typescript`.
- Koodissa johdonmukainen englanninkielinen nimeäminen; käyttöliittymä ja kommunikointi käyttäjän kanssa suomeksi.

## PWA-pohja `pwa-apps`-repositoriosta

Vaiheessa V0 PWA-pohja kopioidaan julkisesta repositoriosta [Viggum/pwa-apps](https://github.com/Viggum/pwa-apps). Jos se ei ole valmiiksi kansiossa `../pwa-apps`, kloonaa se sinne lukemista varten. Älä muokkaa sitä.

Käytä mallina: manifest ja kuvakkeiden generointi, service worker ja sen testit, CSP ja sen testit, `.github/workflows/deploy.yml`, `docs/DEVELOPMENT.md` ja PWA/iOS-tarkistuslista (`docs/IMPLEMENTATION_PLAN.md`, liite). Vaihda base-polku `/pwa-apps/` → `/cookbook/` ja tunnisteet `cookbook`-alkuisiksi. Kopioi vain se, mitä tämä sovellus tarvitsee. Kuittitunnistuksen koodia, malleja tai riippuvuuksia ei kopioida.

## Käyttäjän tehtävät

Claude Code ei pääse Supabasen hallintapaneeliin eikä GitHubin asetuksiin. Seuraavat tekee käyttäjä, ja Claude Code antaa niihin tarkat ohjeet ja odottaa vahvistusta:

- Supabase-projektin luonti EU-alueelle, rekisteröitymisen esto ja salasanan vähimmäispituus 12 merkkiä
- kahden käyttäjän luonti hallintapaneelista
- SQL-tiedostojen ajaminen SQL-editorissa; `003_members.sql` täytetään oikeilla arvoilla vain editorissa, ei repositoriossa
- projektin osoitteen ja julkisen avaimen antaminen asetustiedostoon
- GitHub Pagesin lähteen asettaminen arvoon "GitHub Actions"
- testaus iPhonella

## Työskentelysäännöt

1. Lue asiaankuuluvat projektidokumentit ennen toteutuksen aloittamista.
2. Etene `docs/IMPLEMENTATION_PLAN.md`:n mukaisesti yksi vaihe kerrallaan. **Älä siirry seuraavaan vaiheeseen ilman käyttäjän hyväksyntää.**
3. Tarkista jokaisen vaiheen hyväksymiskriteerit. Suorita tarvittavat testit ja korjaa havaitut virheet ennen kuin vaihe on valmis.
4. Älä merkitse testaamattomia toiminnallisuuksia toimiviksi. Erottele "toteutettu", "testattu tietokoneella" (**T**) ja "testattu iPhonella" (**i**).
5. Päivitä `PROGRESS.md` jokaisen merkittävän työvaiheen jälkeen.
6. Dokumentoi merkittävät tekniset päätökset `docs/decisions/`-hakemistoon.
7. Älä muuta hyväksyttyjä vaatimuksia ilman käyttäjän lupaa. Ristiriidasta kysy, älä tulkitse.
8. Suosi yksinkertaista, ylläpidettävää ja testattavaa koodia. Älä lisää tarpeettomia riippuvuuksia tai ominaisuuksia.
9. Noudata ehdotonta 0 euron kustannusrajaa.
10. Pyydä lupa ennen commitia, pushia tai muita merkittäviä versionhallintatoimenpiteitä. Tarkista ennen commitia, ettei mukana ole salaisuuksia, henkilötietoja, käyttäjätunnisteita, reseptejä, kuvia eikä varmuuskopioita.
11. Kommunikoi käyttäjän kanssa suomeksi.

## Katselmointi

Käytä aliagenttia `code-reviewer` (`.claude/agents/code-reviewer.md`) kerran jokaisen vaiheen lopussa ennen valmiiksi raportointia sekä aina tietoturvaa koskevien muutosten jälkeen (RLS, kirjautuminen, CSP, tallennus). Pääagentti päättää korjauksista. Muita aliagentteja ei käytetä.

## Komennot

Node.js 24 LTS. Tarkemmin: `docs/DEVELOPMENT.md`.

- `npm ci`: asennus lukkotiedoston mukaan
- `npm test`: yksikkötestit (Vitest)
- `npm run typecheck`: TypeScript-tarkistus
- `npm run build`: tyyppitarkistus ja koonti hakemistoon `dist/`
- `npm run dev` / `npm run preview`: <http://localhost:5173/cookbook/> / <http://localhost:4173/cookbook/> (service worker vain esikatselussa)
- `npm run icons`: kuvakkeiden generointi
