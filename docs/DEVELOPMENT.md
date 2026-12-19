# Kehitys, testaus ja julkaisu

Kehittäjän ohjeet. Tilanne: [PROGRESS.md](../PROGRESS.md) · Vaatimukset: [REQUIREMENTS.md](REQUIREMENTS.md) · Suunnitelma: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) · Päätökset: [decisions/](decisions/)

## Rakenne

```text
index.html                sovelluksen ainoa sivu (CSP, manifest-linkki, näkymien runko)
src/main.ts               käynnistys, näkymien vaihto ja kirjautuminen
src/config.ts             Supabasen projektin osoite ja julkinen avain (EI salaista avainta)
src/backend/              Supabase-asiakas, asetusten tarkistus, suomenkieliset virheilmoitukset
src/pwa/                  service workerin rekisteröinti sekä PWA-, CSP- ja service worker -testit
src/views/                DOM-apufunktiot (teksti aina textContentilla, TS-05)
public/                   manifest, service worker (sw.js) ja kuvakkeet
supabase/migrations/      tietokannan rakenne ja käyttöoikeudet, ajetaan SQL-editorissa
tools/icons/              kuvakkeiden generointi
.github/workflows/        julkaisu GitHub Pagesiin
```

PWA-pohja on kopioitu repositoriosta [Viggum/pwa-apps](https://github.com/Viggum/pwa-apps). Perustelut: [päätös 0002](decisions/0002-repository-and-pwa-structure.md).

## Komennot

| Komento | Tekee |
| --- | --- |
| `npm ci` | Asentaa riippuvuudet lukkotiedoston mukaan |
| `npm run dev` | Kehityspalvelin: <http://localhost:5173/cookbook/> (service worker ei käytössä) |
| `npm test` | Yksikkötestit (Vitest) |
| `npm run typecheck` | TypeScript-tarkistus |
| `npm run build` | Tyyppitarkistus ja tuotantokoonti hakemistoon `dist/` |
| `npm run preview` | Tuotantokoonnin esikatselu: <http://localhost:4173/cookbook/> (service worker käytössä) |
| `npm run icons` | Generoi kuvakkeet uudelleen |

## Paikallinen kehitys ja testaus tietokoneella

Vaatimukset: Node.js 24 LTS (`.nvmrc`), npm, Git.

```sh
npm ci
npm test
npm run dev
```

Kehityspalvelimella CSP sallii lisäksi sisäiset tyylit, koska Vite syöttää CSS:n niin; tuotantokoonnissa CSP on täsmälleen `index.html`:n mukainen. Koonti kirjoittaa CSP:n `connect-src`-kohtaan Supabase-projektin osoitteen tiedostosta `src/config.ts`. Service workeria ja päivitysilmoitusta voi kokeilla vain esikatselussa (`npm run build && npm run preview`).

Kirjautumista voi kokeilla tietokoneella, kun `src/config.ts` on täytetty. Kirjautuminen käyttää oikeaa Supabase-projektia; testikantaa ei ole.

## Supabase-projektin asetukset (kerran, vaihe V0)

Tee nämä Supabasen hallintapaneelissa (<https://supabase.com/dashboard>). Hallintapaneelin valikot muuttuvat välillä; jos jokin kohta ei näytä tältä, kerro siitä, niin ohje korjataan.

1. **Projekti EU-alueelle (TS-09).** New project → nimi `cookbook` → Region: jokin EU-alue (esim. Stockholm tai Frankfurt). Ilmaistaso, älä lisää maksutapaa (A10). Jos luonnissa kysytään Data API:sta, jätä se päälle (sovellus käyttää sitä); taulujen oikeudet annetaan SQL-tiedostoissa. Tallenna tietokannan salasana salasanamanageriin, ei repositorioon.
2. **Rekisteröitymisen esto (TS-01).** Authentication → Sign In / Providers (<https://supabase.com/dashboard/project/_/auth/providers>): **Allow new users to sign up** pois päältä → Save.
3. **Salasanan vähimmäispituus 12 (TS-08).** Samalla sivulla Email-palveluntarjoajan asetuksissa (<https://supabase.com/dashboard/project/_/auth/providers?provider=Email>): Minimum password length = **12** → Save.
4. **Kaksi käyttäjää.** Authentication → Users → **Add user → Create new user**: sähköposti ja vähintään 12 merkin salasana, **Auto Confirm User** päälle. Toista toiselle käyttäjälle. Huom: Supabasen ohjeissa mainitaan vain kutsu (Send invitation); jos Create new user puuttuu, kerro, niin ratkaistaan toinen tapa.
5. **SQL-tiedostot.** SQL Editor → New query → liitä tiedoston sisältö → Run. Järjestys:
    1. `supabase/migrations/001_schema.sql`
    2. `supabase/migrations/002_storage.sql`
    3. `supabase/migrations/003_members.sql`: korvaa editorissa `<nimi 1>`, `<sähköposti 1>`, `<nimi 2>` ja `<sähköposti 2>` oikeilla arvoilla. Lopun tarkistuskyselyn pitää palauttaa 2 riviä. **Älä tallenna täytettyä versiota repositorioon.**
6. **Osoite ja julkinen avain.** Projektin Connect-painike tai Settings → API Keys (<https://supabase.com/dashboard/project/_/settings/api-keys>): kopioi Project URL ja **Publishable key** (`sb_publishable_…`) tiedostoon `src/config.ts`. **Älä koskaan kopioi Secret keytä** (`sb_secret_…`); testit ja koonti hylkäävät sen.

**Tarkistus: kirjautumaton ei saa reseptejä (TS-02).** Git Bashissa, omilla arvoilla:

```sh
curl -s "https://<projekti>.supabase.co/rest/v1/recipes?select=id" -H "apikey: <julkinen avain>"
```

Vastauksen pitää olla virhe, jonka koodi on `42501` (`permission denied for table recipes`): kirjautumattomalla roolilla ei ole tauluun mitään oikeuksia, joten virhe tulee jo ennen RLS:ää. Tyhjä lista `[]` **ei** kelpaa todisteeksi, koska tietokannassa ei vielä ole reseptejä: se tarkoittaisi, että `001_schema.sql`:n `revoke`-lauseet eivät ole voimassa. Kuvasäiliön vastaava tarkistus on alla.

**Tarkistus: kirjautumaton ei saa kuvia (TS-03).** Tee tämä, kun sovelluksella on tallennettu ainakin yksi kuva. Hae kuvan polku: Table Editor (<https://supabase.com/dashboard/project/_/editor>) → taulu `recipes` → kuvallisen reseptin sarake `image_path`, esim. `<reseptin id>/<tunniste>.jpg`. Polkua ei tallenneta repositorioon. Aja sitten Git Bashissa omilla arvoillasi:

```sh
curl -s "https://<projekti>.supabase.co/storage/v1/object/recipe-images/<image_path>" -H "apikey: <julkinen avain>"
curl -s "https://<projekti>.supabase.co/storage/v1/object/public/recipe-images/<image_path>" -H "apikey: <julkinen avain>"
curl -s -X POST "https://<projekti>.supabase.co/storage/v1/object/list/recipe-images" -H "apikey: <julkinen avain>" \
  -H "Content-Type: application/json" -d '{"prefix":""}'
```

Kahden ensimmäisen vastauksen pitää olla virhe (esim. `Object not found` tai `Bucket not found`), ei kuvatiedosto, vaikka sama kuva näkyy sovelluksessa kirjautuneena. Kolmannen pitää olla tyhjä lista `[]`. Tässä tyhjä lista kelpaa todisteeksi, koska säiliössä tiedetään olevan kuvia.

**Tarkistus: rekisteröityminen on estetty (TS-01).**

```sh
curl -s -X POST "https://<projekti>.supabase.co/auth/v1/signup" -H "apikey: <julkinen avain>" \
  -H "Content-Type: application/json" -d '{"email":"testi@example.com","password":"Testisalasana-1234"}'
```

Vastauksen pitää olla virhe (`signup_disabled`). Jos tili kuitenkin syntyi, poista se kohdasta Authentication → Users ja tarkista kohta 2.

## Pysähtyneen projektin herättäminen

Supabase pysäyttää ilmaisprojektin, jota ei ole käytetty 7 päivään, ja lähettää siitä sähköpostin. Sovellus näyttää silloin ilmoituksen "Palvelu ei vastaa" (VR-19). Herätys: hallintapaneeli → organisaatio → pysähtynyt projekti → **Resume project** ja vahvista. Herääminen kestää muutaman minuutin; tiedot säilyvät. Supabasen ohjeen mukaan pysähtyneen projektin voi palauttaa vuoden ajan ([free-project-pausing](https://supabase.com/docs/guides/platform/free-project-pausing), tarkistettu 18.12.2026), mutta herätä projekti heti, kun ilmoitus tulee.

## Julkaisu ja päivitys

**Kertaluonteiset asetukset GitHubissa:**

1. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. Settings → Advanced Security: **Dependabot alerts** päälle (TS-10).

**Julkaisu:** push `main`-haaraan käynnistää työnkulun [.github/workflows/deploy.yml](../.github/workflows/deploy.yml): `npm ci` → `npm test` → `npm run build` → julkaisu osoitteeseen <https://viggum.github.io/cookbook/>. Epäonnistunut testi estää julkaisun.

**Uusi versio:** kasvata `VERSION` tiedostossa `public/sw.js` ja `APP_VERSION` tiedostossa `src/app-version.ts` (testi pitää ne samoina). Sivu haetaan aina ensin verkosta, joten koodimuutos näkyy ilman versionnostoakin, mutta vain versionnosto siivoaa vanhat koontitiedostot välimuistista ja näyttää uuden versionumeron. Päivitys otetaan käyttöön sovelluksen Päivitä-painikkeesta. GitHub Pagesin HTTP-välimuisti voi viivästää muutosta noin 10 minuuttia.

**Ennen jokaista committia:** `git status` ja `git diff --cached`: ei salaista avainta, sähköposteja, nimiä, käyttäjätunnisteita (UUID), reseptejä, kuvia eikä varmuuskopioita (TS-04).

## Testaus iPhonella

Testaus tehdään aina julkaistusta versiosta kotinäytöltä avattuna. Kotinäytön sovelluksella on omat, Safarista erilliset tietonsa, joten kirjautuminen tehdään asennetussa sovelluksessa.

1. Julkaise ja odota, että Actions-ajo on valmis.
2. Avaa Safarissa <https://viggum.github.io/cookbook/> → Jaa → **Lisää Koti-valikkoon**.
3. Avaa sovellus kotinäytöltä ja kirjaudu.

**V0:n hyväksymistesti:**

1. Molemmat kirjautuvat omalla iPhonellaan kotinäytön sovelluksessa: näkymässä lukee "Kirjautunut: <oma sähköposti>".
2. Sulje sovellus kokonaan (pyyhkäise pois sovellusvalitsimesta) ja avaa uudelleen: kirjautuminen säilyy ilman salasanaa.
3. Väärä salasana näyttää "Väärä sähköposti tai salasana." Lentokonetilassa kirjautuminen näyttää "Palvelu ei vastaa…".

**V3:n hyväksymistesti (kuvat):**

1. Lisää resepti ja ota kuva kameralla (Lisää kuva → Ota kuva). Lomakkeessa lukee pakkauksen jälkeen "Uusi kuva: … px, … kt · pikkukuva … px, … kt". **Kriteeri (EV-04):** kuvan pidempi sivu on enintään 1600 px ja koko alle 400 kt (tavoite), pikkukuvan pidempi sivu on 400 px ja koko alle 40 kt. Kirjaa luvut.
2. Tallenna. Kuva näkyy reseptinäkymässä oikein päin, ja listassa on pikkukuva. Toinen käyttäjä päivittää listan omalla iPhonellaan ja näkee saman pikkukuvan ja kuvan.
3. Toista kuvakirjaston kuvalla (myös pystykuvalla ja, jos mahdollista, kuvakaappauksella).
4. **Vaihto ja poisto (VR-13):** vaihda kuva ja tallenna, sitten poista kuva ja tallenna. Kun tarkistat hallintapaneelin Storage → `recipe-images` → reseptin kansio (<https://supabase.com/dashboard/project/_/storage/buckets/recipe-images>), siellä on vaihdon jälkeen vain uuden kuvan kaksi tiedostoa ja poiston jälkeen ei yhtään.
5. **Keskeneräinen lomake (VR-16):** valitse uudelle reseptille kuva, sulje sovellus sovellusvalitsimesta ja avaa uudelleen. "Jatka"-painike palauttaa lomakkeen ja valitun kuvan.
6. **Tallennusvirhe (EV-01):** valitse kuva, laita lentokonetila päälle ja tallenna. Sovellus näyttää virheen, eikä reseptiä ilmoiteta tallennetuksi. Kun tallennat uudelleen yhteyden palattua, resepti ja kuva tallentuvat.
7. **Välimuisti (EV-05):** avaa kuvallinen resepti, jotta kuva latautuu. Sulje sovellus kokonaan ja avaa se uudelleen verkon ollessa päällä, jolloin lista latautuu. Laita sitten lentokonetila päälle ja avaa sama resepti: kuva näkyy, vaikka verkkoa ei ole, joten se tuli laitteen välimuistista. Resepti, jonka kuvaa ei ole avattu, näyttää lentokonetilassa "Kuvaa ei voitu ladata".

**V4:n hyväksymistesti (haku ja suodatus):**

Valmistelu: lisää tässä järjestyksessä kolme testireseptiä ilman kuvaa. Kaikilla on tagi `testi`, joten testi ei riipu omista resepteistä. Poista testireseptit lopuksi.

| Nimi | Tagit | Ainekset | Ohje | Lähde |
| --- | --- | --- | --- | --- |
| Uuniperunat | testi, arki, kasvis | 1 kg perunoita / 2 rkl öljyä / suolaa | Pese perunat ja paista uunissa 225 asteessa 40 minuuttia. | Äidin vihko |
| Kana-pasta | testi, arki, kana | 400 g kanaa / 300 g pastaa / 2 dl kermaa | Keitä pasta. Paista kana ja lisää kerma. (tyhjä rivi) Tarjoa keitettyjen perunoiden kanssa. | – |
| Äidin pähkinäkakku | testi, juhla, leivonta | 2 dl hasselpähkinöitä / 3 kananmunaa / 2 dl sokeria | Vaahdota munat ja sokeri. Paista 175 asteessa. | – |

Kohdat 2–9 aloitetaan niin, että vain tagi `testi` on valittuna (Tagit → testi) ja järjestys on Uusimmat, ellei toisin sanota.

1. **Tagivalikko (HS-08):** Tyhjennä ensin, jos jotain on valittuna, ja avaa Tagit. Tagit ovat käyttömäärän mukaisessa järjestyksessä, eniten käytetty ensin. Jokaisen perässä on niiden reseptien määrä, jotka käyttävät tagia, esimerkiksi `testi 3`. Valitse `testi`: lista näyttää 3 reseptiä ("3 osumaa"), ja `testi` siirtyy valikosta listan yläpuolelle. Muiden tagien luvut pysyvät ennallaan.
2. **Kirjoitettaessa (HS-07):** kirjoita `peru` kirjain kerrallaan. Lista ja määrä päivittyvät joka kirjaimella. Kun `p` on kirjoitettu, näkyvät kaikki 3. Kun `pe` on kirjoitettu, näkyvät Uuniperunat ja Kana-pasta.
3. **Sanan sisältä ja järjestys (HS-03, HS-04):** `peru` näyttää ensin Uuniperunat (nimiosuma) ja sitten Kana-pastan (ohjeosuma), myös kun järjestykseksi vaihdetaan A–Ö.
4. **Kentät (HS-01):** `vihko` löytää Uuniperunat (lähde) ja `leivonta` Äidin pähkinäkakun (tagi).
5. **Kirjaimet ja välimerkit (HS-02):** `PÄHK` löytää Äidin pähkinäkakun, mutta `pahk` näyttää "Ei osumia". Hakusanat `kanapasta` ja `kana -  pasta` löytävät Kana-pastan. `aidin` näyttää "Ei osumia", ja `äidin` näyttää Äidin pähkinäkakun ja sitten Uuniperunat.
6. **Useita sanoja (HS-03):** `kana peru` löytää vain Kana-pastan, ja `pasta kakku` näyttää "Ei osumia".
7. **Useita tageja (HS-05):** valitse `arki`. Listan yläpuolella on `testi ×` ja `arki ×`, ja näkyvissä ovat Kana-pasta ja Uuniperunat ("2 osumaa"). Valitse lisäksi `juhla`: lista näyttää "Ei osumia". Poista `juhla ×` ja `testi ×`: `arki ×` jää valituksi.
8. **Haku ja tagit yhdessä (HS-06):** valitse `testi` ja `kasvis` ja kirjoita `peru`: vain Uuniperunat.
9. **Järjestys (VR-03, HS-04):** ilman hakusanaa Uusimmat näyttää järjestyksen Äidin pähkinäkakku, Kana-pasta, Uuniperunat, ja A–Ö järjestyksen Kana-pasta, Uuniperunat, Äidin pähkinäkakku (Ä viimeisenä). Haku `paista` (osuma ohjeessa jokaisessa) noudattaa valittua järjestystä.
10. **Tyhjennä (HS-07):** kun hakusana ja tagit ovat valittuina, Tyhjennä tyhjentää hakukentän, poistaa valitut tagit ja näyttää koko listan ("N reseptiä"). Valittu järjestys säilyy.
11. **Säilyminen (HS-09):** kirjoita `peru`, valitse `testi` ja jätä Tagit-osio auki. Avaa resepti ja palaa takaisin (‹ Reseptit): hakusana, tagi, tulokset ja avoin Tagit-osio ovat ennallaan. Tyhjennä sitten, vieritä koko listaa alaspäin, avaa resepti ja palaa: vierityskohta on ennallaan. Päätöksen 0006 mukaan sovelluksen sulkeminen kokonaan nollaa haun, ja lista avautuu kokonaisena järjestyksessä Uusimmat.
12. **Nopeus (EV-03):** kytke virransäästötila pois (Asetukset → Akku) ja avaa sovelluksen Asetukset → Mittaa haun nopeus. Testilista peittää näytön muutaman sekunnin ajan. Tulos alkaa "Alle rajan (100 ms)". Kirjaa luvut ja toista mittaus kerran.

## Varmuuskopio

Vienti ja palautus (VR-18) toteutetaan vaiheessa V5; ohje lisätään tähän silloin.
