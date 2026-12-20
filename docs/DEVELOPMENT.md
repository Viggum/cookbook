# Kehitys, testaus ja julkaisu

Kehittäjän ohjeet. Tilanne: [PROGRESS.md](../PROGRESS.md) · Vaatimukset: [REQUIREMENTS.md](REQUIREMENTS.md) · Suunnitelma: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) · Päätökset: [decisions/](decisions/)

## Rakenne

```text
index.html                sovelluksen ainoa sivu (CSP, manifest-linkki, näkymien runko)
src/main.ts               käynnistys, näkymien vaihto ja kirjautuminen
src/config.ts             Supabasen projektin osoite ja julkinen avain (EI salaista avainta)
src/core/                 puhtaat funktiot: jäsennys, skaalaus, haku, resepti, kuvakoot, varmuuskopion muoto
src/backend/              Supabase: reseptit, suosikit, kuvat, tallennusjärjestys, varmuuskopion vienti ja palautus, virheilmoitukset
src/state/                muistissa oleva tila, luonnokset, laitteen valinnat (teema, ruudukko/lista, viimeksi katsotut) ja kuvien välimuisti
src/views/                näkymät (Koti, Reseptit, Suosikit, kortit, resepti, lomake, asetukset, teema) ja DOM-apufunktiot (teksti aina textContentilla, TS-05)
src/pwa/                  service workerin rekisteröinti, päivitys sekä PWA-, CSP- ja service worker -testit
public/                   manifest, service worker (sw.js) ja kuvakkeet
supabase/migrations/      tietokannan rakenne ja käyttöoikeudet, ajetaan SQL-editorissa
tools/icons/              kuvakkeiden generointi
tools/access-check.sh     B6:n ja V9:n käyttöoikeustarkistus rajapinnalta (TS-01–TS-03, suosikit), ajetaan Git Bashissa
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
    4. `supabase/migrations/004_time_and_category.sql` (V8: valmistusaika ja kategoria)
    5. `supabase/migrations/005_favorites.sql` (V9: suosikit)
    6. `supabase/migrations/006_remove_tag.sql` (V10: tagin poisto)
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

**V5:n hyväksymistesti eli B6:n lopputesti:**

Julkaise ensin versio 0.5.0 ja ota se käyttöön molemmissa puhelimissa (Asetukset → Tarkista päivitys). Asetuksissa lukee "Versio 0.5.0". Kohdat, jotka on jo todennettu iPhonella aiemmissa vaiheissa, on merkitty; niitä ei tarvitse toistaa.

1. **Näyttö päällä (VR-07):** aseta Automaattilukitukseksi 30 sekuntia (iPhonen Asetukset → Näyttö ja kirkkaus → Automaattilukitus). Avaa resepti ja jätä puhelin koskematta minuutiksi: näyttö pysyy päällä. Palaa listaan ja odota minuutti: näyttö himmenee ja lukittuu. Avaa resepti, käy toisessa sovelluksessa ja palaa: näyttö pysyy taas päällä minuutin. Palauta Automaattilukitus omaan arvoonsa.
2. **Varmuuskopion vienti (VR-18):** Asetukset → **Tee varmuuskopio**. Tila näyttää "Haetaan kuvia n/N…" ja lopuksi "Varmuuskopio on valmis: R reseptiä, K kuvaa, … Mt." R on listan reseptimäärä, ja K on kaksi kertaa kuvallisten reseptien määrä. Napauta **Tallenna varmuuskopio** → Tallenna tiedostoihin → iCloud Drive. Tiedosto `reseptikirja-2026-…zip` näkyy Tiedostot-sovelluksessa samankokoisena. Kirjaa R, K ja koko.
3. **Palautus (VR-18, B8):** lisää kaksi testireseptiä, toinen kuvan kanssa (nimet `Palautustesti 1` ja `Palautustesti 2`, tagi `testi`), ja tee kohdan 2 varmuuskopio uudelleen. Avaa kuvallinen testiresepti ja kirjaa sen muokkaustiedot (kuka ja milloin). Poista molemmat testireseptit. Valitse Asetukset → **Palauta varmuuskopiosta** → uusi tiedosto. Kysymyksessä lukee "Tiedostossa on R reseptiä, joista 2 puuttuu reseptikirjasta." Valitse **Palauta 2 reseptiä**: "Palautettiin 2 reseptiä." Tarkista seuraavat asiat:
    - Molemmat ovat listassa.
    - Kuvallisella on sama kuva ja pikkukuva.
    - Muokkaustiedot ovat samat kuin ennen poistoa (alkuperäinen tekijä ja aika, ei palautushetki).
    - Toinen käyttäjä näkee molemmat listan päivityksen jälkeen.
    - Kuvatiedostot ovat taas säiliössä. Avaa Table Editor (<https://supabase.com/dashboard/project/_/editor>) → taulu `recipes` → rivi `Palautustesti 1`. Sarakkeen `image_path` alku ennen `/`-merkkiä on reseptin kansio. Avaa Storage → `recipe-images` (<https://supabase.com/dashboard/project/_/storage/buckets/recipe-images>) → tämä kansio: siinä on kaksi tiedostoa, `….jpg` ja `…_thumb.jpg`.
4. **Palautus uudelleen:** palauta sama tiedosto heti uudelleen. Tila näyttää "Kaikki tiedoston R reseptiä ovat jo reseptikirjassa. Mitään ei palautettu." Poista testireseptit lopuksi.
5. **Nopeus (EV-02):** avaa SQL Editor (<https://supabase.com/dashboard/project/_/sql/new>), liitä kohdan "EV-02:n testireseptit" (alla) ensimmäinen SQL-lohko kokonaan ja paina **Run**. Tuloksena näkyy `count` = 200. Sulje sovellus sovellusvalitsimesta, avaa se kotinäytöltä ja odota listan näkymistä. Avaa sitten Asetukset: kohdassa Nopeus lukee "Alle rajan (2 s): lista näkyi … s:n kuluttua avaamisesta, N reseptiä", ja N on vähintään 200. Toista kerran ja kirjaa molemmat ajat. Aja lopuksi samassa editorissa poistolause (toinen SQL-lohko): tuloksena `count` = 200.
6. **Tumma tila ja ulkoasu (EV-06):** vaihda tumma tila Ohjauskeskuksesta ja käy läpi lista, resepti, muokkaus, asetukset ja poiston kysymys. Missään ei ole valkoista taustaa, kaikki teksti erottuu, ja Poista resepti -painike on punainen. Käytä sovellusta yhdellä kädellä: avaa resepti, muuta annosmäärää ja palaa listaan.
7. **Kirjautuminen säilyy (B6):** kun sovellusta ei ole avattu muutamaan päivään, se avautuu kotinäytöltä listaan ilman kirjautumista. Tarkista molemmilla puhelimilla.
8. **Rekisteröityminen on estetty ja ulkopuolinen ei näe tietoja (B6, TS-01–TS-03).** Tehdään tietokoneella, noin 10 minuuttia.
    1. **Testitunnus:** Authentication → Users (<https://supabase.com/dashboard/project/_/auth/users>) → **Add user** → **Create new user**. Email: esimerkiksi oma osoitteesi plus-liitteellä (`nimi+reseptitesti@…`), Password: vähintään 12 merkkiä, **Auto Confirm User** päälle → **Create user**. Älä lisää tunnusta `members`-tauluun.
    2. **Tarkistusskripti:** VS Codessa Terminal → New Terminal. Valitse terminaalin yläreunan **+**-painikkeen vieressä olevasta nuolesta **Git Bash**. Terminaali avautuu repositorion kansioon. Aja:

        ```sh
        bash tools/access-check.sh
        ```

        Jos tulee `No such file or directory`, terminaali ei ole repositorion kansiossa (esimerkiksi erikseen avattu Git Bash aukeaa kotikansioon). Siirry ensin repositorion kansioon, esimerkiksi `cd /c/Github/CookBook`, ja aja komento uudelleen. `pwd` näyttää nykyisen kansion.

        Skripti kysyy oman sähköpostisi ja salasanasi (jäsen) sekä testitunnuksen sähköpostin ja salasanan. Versiosta 0.9.0 alkaen se kysyy lisäksi valinnaisesti toisen jäsenen tunnuksen suosikkien tarkistukseen (V9:n hyväksymistesti, kohta 12); Enter ohittaa sen. Salasanat eivät näy kirjoitettaessa, eikä niitä tallenneta. Projektin osoite ja julkinen avain luetaan tiedostosta `src/config.ts`.

        Skripti tekee ensin vertailun omalla tunnuksellasi: jäsen saa reseptit ja yhden kuvallisen reseptin kuvan. Näin kiellot todistavat jotain, eivätkä ne johdu väärästä polusta. Sitten se tarkistaa rajapinnalta sovelluksen ohi seuraavat asiat:
        - Uuden tilin luonti testitunnuksen osoitteella antaa `signup_disabled`. Tiliä ei synny, koska osoite on jo käytössä.
        - Kirjautumaton ei saa reseptejä (`42501`), kuvaa, julkista kuvaosoitetta eikä kuvakansion listaa.
        - Testitunnus ei saa reseptejä, jäsenluetteloa, kuvaa eikä kuvakansion listaa.
        - Suosikit (SQL 005 ajettu): jäsen ei näe, lisää, muuta eikä poista toisen jäsenen suosikkeja, kirjautumaton ei saa suosikkeja, ja testitunnus ei näe eikä lisää niitä.
        - Tagin poisto (SQL 006 ajettu, versiosta 0.10.0): jäsen voi kutsua poistoa (vertailu), mutta kirjautumaton ja testitunnus eivät (`42501`). Kaikki kolme kutsua käyttävät tagia, jota millään reseptillä ei ole, joten reseptit eivät muutu.

        **Kriteeri:** viimeisellä rivillä lukee "Kaikki N tarkistusta OK." (N riippuu versiosta ja siitä, kirjautuiko toinen jäsen). Jos jokin rivi alkaa sanalla VIRHE, lähetä koko tuloste Claude Codelle.
9. **Testitunnus sovelluksessa (B6, VR-19):** iPhonella Asetukset → **Kirjaudu ulos**, ja kirjaudu testitunnuksella. Sovellus näyttää "Tunnuksellasi ei ole oikeutta reseptikirjaan…" eikä yhtään reseptiä. Kirjaudu ulos ja omalla tunnuksellasi takaisin. Poista lopuksi testitunnus: Authentication → Users → testitunnuksen rivi → **Delete user** ja vahvista. Kerro, jos näkymä on erilainen.
10. **Aiemmin todennetut:** "Reseptit ovat yhteisiä" ja "Ristiriita havaitaan" (V2, 19.12.2026), "Kuvat toimivat" (V3, 19.12.2026). "Laskenta on oikein" on Claude Coden testiajo (`npm test`).

**V6:n hyväksymistesti (ulkoasu ja navigaatio):**

Tee V5:n testit ennen kuin V6 julkaistaan. Julkaise sitten versio 0.6.0 ja ota se käyttöön molemmissa puhelimissa (Asetukset → Tarkista päivitys). Asetuksissa lukee "Versio 0.6.0". Valmistelu: lisää V4:n testin kolme testireseptiä (taulukko yllä, kaikilla tagi `testi`) ja poista ne lopuksi.

1. **Teema (VR-25):** päivityksen jälkeen sovellus on vaalea, myös jos puhelin on tummassa tilassa: tausta on vaalean vihertävänharmaa ja otsikot serif-kirjaimin. Valitse Asetukset → Ulkoasu → **Tumma**: kaikki näkymät muuttuvat heti tummiksi. Sulje sovellus sovellusvalitsimesta ja avaa uudelleen: se on yhä tumma, ja Tumma on valittuna. Kerro, välähtääkö avattaessa vaalea tausta. **Tilapalkki:** tarkista kellonaika ja akku yläreunassa kahdessa yhdistelmässä, joissa sovellus ja puhelin ovat eri tilassa: sovellus Vaalea ja puhelin tumma, sekä sovellus Tumma ja puhelin vaalea. Molemmissa niiden pitää erottua taustasta. Kerro, minkä värinen palkin alue on. Valitse **Järjestelmä** ja vaihda tumma tila Ohjauskeskuksesta päälle ja pois: sovellus seuraa. Valitse lopuksi oma suosikkisi.
2. **Alavalikko ja +-painike (VR-20):** alareunassa ovat Koti, Reseptit ja Asetukset, ja avoin välilehti on vihreä. Vihreä +-painike näkyy oikeassa alakulmassa Kodissa ja Resepteissä, mutta ei Asetuksissa, reseptissä eikä lomakkeessa. Avaa + Reseptit-välilehdeltä ja paina Peruuta: palaat Reseptit-välilehdelle. Tee sama Kodista: palaat Kotiin. Kun olet vierittänyt Reseptit-listaa alas, Reseptit-välilehden napautus vierittää alkuun.
3. **Koti (VR-21):** avaa Uuniperunat ja sitten Kana-pasta ja palaa Kotiin. Kohdassa Viimeksi katsotut on ensin Kana-pasta ja sitten Uuniperunat, ja osiossa on enintään kolme reseptiä. Kohdassa Uusimmat ovat kolme viimeksi lisättyä reseptiä uusin ensin, eli testireseptit järjestyksessä Äidin pähkinäkakku, Kana-pasta ja Uuniperunat. Linkki **Kaikki reseptit** avaa Reseptit-välilehden. Kodin hakukentän napautus avaa Reseptit-välilehden, ja näppäimistö on heti auki.
4. **Kortit (VR-03):** Reseptit-välilehti on oletuksena kaksipalstainen ruudukko. Kuvallisen reseptin kortissa on pikkukuva, ja kuvattoman kortissa on reseptin alkukirjain isona vihertävällä pohjalla. Kortissa ovat nimi, annosmäärä ja enintään kaksi tagia, ja lopuista näkyy "+N". Valitse lista (oikeanpuoleinen kuvake): kortit muuttuvat riveiksi. Sulje ja avaa sovellus: lista on yhä valittuna. Palauta ruudukko.
5. **Resepti (VR-05–VR-07):** avaa kuvallinen resepti. Kuva ulottuu näytön reunasta reunaan ja yläreunaan asti, ja sen päällä ovat paluu- ja muokkauspainike. Avaa Uuniperunat: ainesten määrät ovat omassa sarakkeessaan (`1 kg`, `2 rkl`), ja rivillä `suolaa` määräsarake on tyhjä. Paina +: 5 annosta näyttää `1,3 kg` ja `2½ rkl`. **Alkuperäinen (4)** palauttaa määrät. Ohjeen vaiheet ovat numeroituina. Paluupainike vie siihen välilehteen, josta resepti avattiin, samaan vierityskohtaan. Näyttö pysyy päällä kuten V5:n testin kohdassa 1 (riittää, että sitä katsotaan kerran).
6. **Haku lyhyesti (HS-01–HS-09):** napauta Reseptit-välilehdellä hakukentän oikeassa reunassa olevaa suodatinpainiketta. Alhaalta avautuu arkki Suodata ja järjestä. Siinä ovat Järjestys (Uusimmat / A–Ö) ja tagit käyttömäärän mukaan määrineen, esimerkiksi `testi 3` (HS-08).
    1. Valitse `testi`. Tagi jää arkkiin vihreäksi, ja alapainikkeessa lukee "Näytä 3 reseptiä". Sulje arkki sillä. Listan yläpuolella on `testi ×`, lista näyttää "3 osumaa", ja suodatinpainikkeessa on merkki 1.
    2. Kirjoita `peru`. Näkyvissä ovat Uuniperunat ja Kana-pasta tässä järjestyksessä (HS-01–HS-04, HS-07).
    3. Avaa Uuniperunat ja palaa. Käy myös Kodissa ja palaa Reseptit-välilehdelle. Hakusana, tagi ja tulokset ovat molemmilla kerroilla ennallaan (HS-09).
    4. Avaa arkki ja valitse A–Ö: merkki näyttää 2. Napauta tummennettua aluetta arkin yläpuolella: arkki sulkeutuu.
    5. Paina listan yläpuolen **Tyhjennä**. Hakukenttä tyhjenee, `testi ×` poistuu, ja lista näyttää kaikki reseptit ("N reseptiä") järjestyksessä A–Ö. Merkissä on 1, joka on A–Ö.
    6. Avaa arkki, valitse `arki` ja `kana` ja paina arkin **Tyhjennä**: molemmat tagit poistuvat, ja A–Ö pysyy valittuna (HS-05). Palauta Uusimmat.
7. **Nopeus (EV-02):** tee V5:n testin kohta 5 uudelleen eli lisää 200 testireseptiä, sulje ja avaa sovellus ja poista testireseptit lopuksi. Kun sovellus on avattu, avaa Reseptit-välilehti ja vieritä alas: kortit näkyvät ilman katkoja. Avaa sitten Asetukset. Kohdassa Nopeus on kaksi riviä: "Alle rajan (2 s): reseptit näkyivät … s:n kuluttua avaamisesta, N reseptiä" (Koti) ja "Alle rajan (2 s): Reseptit-välilehden piirto … s, N reseptiä". N on vähintään 200. **Kriteeri (EV-02):** molemmat rivit alkavat "Alle rajan". Kirjaa molemmat ajat ja toista kerran.
8. **Nopeus (EV-03):** kytke virransäästötila pois ja valitse Asetukset → **Mittaa haun nopeus**. Tulos alkaa "Alle rajan (100 ms)". Kirjaa luvut ja toista mittaus kerran.
9. **Tumma tila ja yksi käsi (EV-06):** käy tummana läpi Koti, Reseptit, suodatinarkki, resepti, lomake, Asetukset ja poiston kysymys. Valkoista taustaa ei ole muualla kuin kuvan päällä olevissa pyöreissä painikkeissa, ja kaikki teksti erottuu. Lisää resepti +-painikkeella, avaa resepti ja palaa yhdellä kädellä.

**V7:n hyväksymistesti (lomake):**

Julkaise versio 0.7.0 ja ota se käyttöön molemmissa puhelimissa (Asetukset → Tarkista päivitys). Asetuksissa lukee "Versio 0.7.0". Testiresepti on nimeltään `V7 testi`, ja se poistetaan lopuksi.

1. **Rakenne (VR-08):** paina +. Ylimpänä on palkki, jossa ovat Peruuta, "Uusi resepti" ja vihreä **Tallenna**. Sen alla on katkoviivoitettu alue "Lisää kuva", ja sitten Nimi, Annokset (4), Ainekset (yksi tyhjä rivi, jossa lukee "esim. 2 dl maitoa"), Ohje, Tagit ja Lähde. Lomakkeen alareunassa ei ole Tallenna-painiketta.
2. **Palkki pysyy näkyvissä:** vieritä lomakkeen loppuun: palkki pysyy ylhäällä, eikä sen takana näy tilapalkin kohdalla tekstiä sekaisin. Napauta sitten Ohje-kenttää, jolloin näppäimistö avautuu, ja vieritä ylös ja alas. Palkki saa jäädä piiloon näppäimistön ollessa auki (päätös 0010). Sulje näppäimistö: palkki on taas näkyvissä, ja Tallenna toimii.
3. **Rivit (VR-09, VR-10):** kirjoita nimeksi `V7 testi` ja ensimmäiselle riville `Taikina:`. Rivi lihavoituu, ja alle tulee itsestään uusi tyhjä rivi. Paina näppäimistön **seuraava**-painiketta (rivinvaihto): kursori siirtyy tyhjälle riville. Kirjoita `5 dl maitoa`, paina seuraava, kirjoita `1 1/2 dl sokeria`, paina seuraava ja kirjoita `suolaa`. iPhone ei saa muuttaa yksiköitä (`dl`) toisiksi sanoiksi. Rivien oikeassa reunassa on vihreä merkki `5 dl` ja `1½ dl`. Rivillä `suolaa` ei ole merkkiä. Jokainen rivi on yhden rivin korkuinen.
4. **Rivin lisäys väliin ja yhdistäminen:** vie kursori rivin `5 dl maitoa` loppuun ja paina seuraava: väliin tulee tyhjä rivi. Kirjoita siihen `2 kananmunaa` (merkki `2`). Vie kursori rivin `2 kananmunaa` alkuun ja paina askelpalautinta: rivi yhdistyy ylempään (`5 dl maitoa2 kananmunaa`). Paina seuraava, jolloin ne erottuvat taas, ja korjaa tarvittaessa. Poista rivi `suolaa` sen oikean reunan ×-painikkeella.
5. **Liittäminen:** kopioi Muistiinpanoista tai viestistä nämä kolme riviä: `Täyte:`, `2 dl kermaa` ja `300 g mustikoita`. Napauta tyhjää viimeistä riviä, pidä sormea ja valitse **Sijoita**. Tekstistä tulee kolme riviä merkkeineen (`2 dl`, `300 g`), ja niiden alle tulee uusi tyhjä rivi.
6. **Luonnos (VR-16):** kirjoita Ohjeeseen `Sekoita.` ja sulje sovellus sovellusvalitsimesta pyyhkäisemällä. Avaa sovellus uudelleen. Kodissa on ilmoitus tallentamattomasta muokkauksesta. Avaa se: lomakkeessa on "Jatkat tallentamatonta muokkausta tältä laitteelta", ja kaikki rivit ja ohje ovat tallessa samassa järjestyksessä.
7. **Kuva (VR-12):** napauta "Lisää kuva" ja ota kuva kameralla. Kuva näkyy alueen paikalla 4:3-muotoon rajattuna, ja sen alla ovat **Vaihda kuva** ja **Poista kuva** sekä kuvan koko.
8. **Tallennus:** paina yläpalkin Tallenna. Resepti aukeaa: kuva, ryhmät Taikina ja Täyte, määrät omassa sarakkeessaan. Toinen puhelin näkee reseptin listan päivityksen jälkeen.
9. **Muokkaus:** avaa resepti ja paina muokkauspainiketta. Otsikko on "Muokkaa", kuva on ylhäällä, ja rivit ovat samat kuin tallennettaessa. Paina Peruuta ilman muutoksia: palaat reseptiin ilman kysymystä. Muokkaa uudelleen, vaihda `5 dl maitoa` → `6 dl maitoa` ja tallenna: reseptissä lukee 6 dl.
10. **Virhe:** ota lentokonetila käyttöön, muuta jotain ja paina Tallenna. Virheilmoitus näkyy yläpalkin alla, ja muutokset ovat tallessa. Ota lentokonetila pois ja tallenna uudelleen.
11. **Tumma tila:** käy lomake läpi tummana: rivit, merkit ja kuva-alue erottuvat.
12. Poista `V7 testi` lomakkeen alareunan **Poista resepti** -painikkeella.

**V8:n hyväksymistesti (valmistusaika ja kategoriat):**

Ennen julkaisua (kerran): avaa SQL Editor (<https://supabase.com/dashboard/project/_/sql/new>), liitä tiedoston `supabase/migrations/004_time_and_category.sql` sisältö kokonaan ja paina **Run**. Tuloksena on "Success. No rows returned". Jos tiedosto ajetaan vahingossa toiseen kertaan, tulee virhe "column … already exists": se on vaaraton, eikä mitään muutu. Tarkista samassa editorissa uudella kyselyllä:

```sql
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'recipes' and column_name in ('total_minutes', 'category');
```

Tuloksessa on 2 riviä: `total_minutes` ja `category`. Jos sovellus ilmoittaa julkaisun jälkeen tallennettaessa, ettei saraketta löydy (esim. "Could not find the 'category' column"), aja editorissa `notify pgrst, 'reload schema';` ja yritä uudelleen. Julkaise vasta tämän jälkeen versio 0.8.0 ja ota se käyttöön molemmissa puhelimissa (Asetukset → Tarkista päivitys). Asetuksissa lukee "Versio 0.8.0". Testiresepti on nimeltään `V8 testi`, ja se poistetaan lopuksi.

1. **Lomake (VR-08):** paina +. Nimen alla ovat rinnakkain **Annokset** (4) ja **Valmistusaika** (tyhjä, "esim. 45 min"), ja niiden alla **Kategoria**, jossa lukee "Ei kategoriaa". Kategoriavalikossa on Ei kategoriaa ja kahdeksan kategoriaa: Aamupala, Keitot, Pääruoat, Salaatit, Lisukkeet, Leivonta, Jälkiruoat, Juomat.
2. **Tallennus (VR-22, VR-23):** kirjoita nimeksi `V8 testi`, valmistusajaksi `1 h 30 min`, valitse kategoriaksi **Keitot** ja paina Tallenna. Reseptinäkymässä lukee nimen alla "Keitot", ja annosvalitsimen vasemmalla puolella on kello ja "1 h 30 min". Kuvattoman reseptin yläosa on okran värinen.
3. **Ajan tulkinta:** muokkaa reseptiä. Valmistusaika-kentässä lukee "1 h 30 min". Kirjoita `30-40 min` ja paina Tallenna: kentän alla lukee punaisella "Kirjoita yksi aika, ei väliä (esimerkiksi 40 min).", eikä lomake sulkeudu. Kirjoita `90` ja tallenna: reseptissä lukee "1 h 30 min". Muokkaa vielä, kirjoita `2 vrk` ja tallenna: reseptissä lukee "2 vrk". Palauta lopuksi `45 min`.
4. **Kortti (VR-03):** avaa Reseptit. `V8 testi` -kortin kuvattomassa ruudussa lukee ylhäällä "Keitot" okran värisellä pohjalla, ja nimen alla on kello, "45 min" ja annosmäärä. Vaihda listanäkymään: rivillä on sama aika. Vaihda takaisin ruudukkoon.
5. **Toinen puhelin:** päivitä Reseptit vetämällä alas. `V8 testi` näkyy samoin: Keitot, 45 min. Avaa se: nimen alla "Keitot" ja kello.
6. **Kategoriasuodatus (HS-10):** Reseptit-välilehdellä on hakukentän alla rivi Kaikki, Aamupala, Keitot, … , Juomat. Se vierii sivuttain, ja Kaikki on valittuna. Napauta **Keitot**: listassa ovat vain keitot (myös `V8 testi`), ja määrä kertoo osumat ("N osumaa"). Kirjoita hakuun osa jonkin keiton nimestä: kategoria pysyy, ja lista rajautuu. Avaa resepti ja palaa takaisin: haku ja Keitot ovat yhä valittuina (HS-09). Napauta **Tyhjennä**: haku tyhjenee, ja Kaikki on taas valittuna. Valitse Keitot uudelleen ja napauta sitä vielä kerran: kaikki reseptit näkyvät.
7. **Vanhat reseptit:** V8:aa edeltävällä reseptillä ei ole kortissa kelloa, ja kuvattoman reseptin ruudussa ei ole kategorian nimeä. Muokkaa sellaista: Valmistusaika on tyhjä ja Kategoria "Ei kategoriaa". Paina Peruuta: palaat ilman kysymystä.
8. **Varmuuskopio (VR-18):** Asetukset → **Tee varmuuskopio** → **Tallenna varmuuskopio** → Tallenna tiedostoihin. Poista sitten `V8 testi` (muokkaa → Poista resepti). Asetukset → **Palauta varmuuskopiosta** → valitse juuri tallennettu tiedosto. Sovellus kertoo "Tiedostossa on N reseptiä, joista 1 puuttuu reseptikirjasta." Palauta: tilana lukee "Palautettiin 1 resepti." `V8 testi` on taas listassa: Keitot ja 45 min.
9. **Tumma tila:** vaihda Asetuksista Tumma ja katso Reseptit-välilehti: kategoriarivi, valittu kategoria (vihreä) ja kuvattomien ruutujen sävyt erottuvat.
10. Poista `V8 testi`.

Versio 0.8.1 (iPhone-testin toiveet, ota käyttöön Asetuksista, "Versio 0.8.1"):

11. **Enter aikakentässä:** muokkaa reseptiä, napauta Valmistusaika-kenttää ja paina näppäimistön **Valmis**-painiketta (Enter). Näppäimistö sulkeutuu, ja yläpalkki (Peruuta, Tallenna) näkyy taas. Lomake ei tallennu itsestään.
12. **Kappaleet ¼:n tarkkuudella (A5):** avaa resepti, jonka annosmäärä on 4 ja jossa on rivi `1 kpl …` (tai lisää testiresepti, jossa on rivi `1 kpl sipulia`). Valitse 3 annosta: rivillä lukee `¾ kpl`. Valitse 1 annos: `¼ kpl`. Valitse 6 annosta: `1½ kpl`.

**V9:n hyväksymistesti (suosikit):**

Ennen julkaisua (kerran): avaa SQL Editor (<https://supabase.com/dashboard/project/_/sql/new>), liitä tiedoston `supabase/migrations/005_favorites.sql` sisältö kokonaan ja paina **Run**. Tuloksena on "Success. No rows returned". Jos tiedosto ajetaan vahingossa toiseen kertaan, tulee virhe "relation "favorites" already exists": se on vaaraton, eikä mitään muutu. Tarkista samassa editorissa uudella kyselyllä:

```sql
select
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'favorites') as policies,
  (select string_agg(privilege_type, ', ' order by privilege_type) from information_schema.role_table_grants
    where table_schema = 'public' and table_name = 'favorites' and grantee = 'authenticated') as rights,
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and table_name = 'favorites' and grantee = 'anon') as anon_rights;
```

Tuloksessa on 1 rivi: `policies` = 1, `rights` = `DELETE, INSERT, SELECT` ja `anon_rights` = 0. Jos sovellus ilmoittaa julkaisun jälkeen, ettei taulua löydy (esim. "Could not find the table 'public.favorites'"), aja editorissa `notify pgrst, 'reload schema';` ja päivitä lista vetämällä alas. Julkaise vasta tämän jälkeen versio 0.9.0 ja ota se käyttöön molemmissa puhelimissa (Asetukset → Tarkista päivitys). Asetuksissa lukee "Versio 0.9.0". Puhelin A on sinun ja puhelin B toisen käyttäjän. Testiresepti on nimeltään `V9 testi`, ja se poistetaan lopuksi.

1. **Alavalikko (VR-20):** alavalikossa ovat Koti, Reseptit, **Suosikit** (sydän) ja Asetukset.
2. **Tyhjä (VR-24):** A: avaa Suosikit. Otsikon alla lukee "Omat suosikkisi. Toinen käyttäjä näkee vain omansa." ja keskellä "Ei vielä suosikkeja. Napauta reseptin sydäntä." Kodissa ei ole Suosikkisi-osiota.
3. **Sydän kortissa:** A: avaa Reseptit ruudukkona. Jokaisen kortin kuvan oikeassa yläkulmassa on sydän valkoisessa ympyrässä. Napauta yhden kortin sydäntä: se täyttyy punaiseksi heti, eikä resepti aukea. Napauta saman kortin nimeä: resepti aukeaa. Palaa ja vaihda listanäkymään: sydän on rivin lopussa, ja valittu on punainen. Vaihda takaisin ruudukkoon.
4. **Reseptinäkymä:** avaa jokin resepti, joka ei ole suosikki. Kuvan päällä oikealla on sydän muokkauspainikkeen vasemmalla puolella. Napauta: sydän täyttyy. Napauta uudelleen: se tyhjenee. Napauta vielä kerran, niin se jää suosikiksi.
5. **Suosikit-välilehti:** merkitse yhteensä kolme reseptiä. Suosikit näyttää ne ruudukkona aakkosjärjestyksessä (A–Ö). Avaa yksi ja paina takaisin: palaat Suosikkeihin. Napauta yhden kortin sydäntä Suosikeissa: kortti poistuu heti. Merkitse se uudelleen Reseptit-välilehdellä.
6. **Koti (VR-21):** hakukentän alla on ensimmäisenä **Suosikkisi**: kortit vierekkäin, ja rivi vierii sivuttain. **Kaikki** avaa Suosikit-välilehden.
7. **Säilyvyys:** sulje sovellus sovellusvalitsimesta ja avaa uudelleen. Samat kolme suosikkia ovat yhä Kodissa ja Suosikeissa.
8. **Vain omat (B):** B: päivitä Koti vetämällä alas. B:n Suosikit on tyhjä, eikä Kodissa ole Suosikkisi-osiota, vaikka A:lla on kolme. B: merkitse suosikiksi yksi resepti, joka ei ole A:n suosikki. A: päivitä vetämällä alas: A:n suosikit ovat yhä samat kolme, eikä B:n valitsema näy niissä. Jätä B:n suosikki voimaan kohtaa 12 varten.
9. **Virhe (VR-19):** A: ota lentokonetila käyttöön ja napauta jonkin reseptin sydäntä. Sydän täyttyy, mutta palaa hetken päästä tyhjäksi, ja ruudun alareunaan tulee ilmoitus "Suosikkia ei tallennettu. Palvelu ei vastaa. …". Ilmoitus häviää itsestään. Ota lentokonetila pois ja napauta uudelleen: sydän jää täytetyksi. Poista tämä suosikki.
10. **Varmuuskopio (VR-18):** A: lisää resepti `V9 testi` ja merkitse se suosikiksi. Asetukset → **Tee varmuuskopio** → **Tallenna varmuuskopio** → Tallenna tiedostoihin. Poista `V9 testi` (muokkaa → Poista resepti): se poistuu myös Suosikeista. Asetukset → **Palauta varmuuskopiosta** → valitse juuri tallennettu tiedosto → Palauta. Tilana lukee "Palautettiin 1 resepti. Suosikkeihisi palautettiin 1 resepti." `V9 testi` on taas Suosikeissa. B: päivitä: `V9 testi` näkyy Reseptit-välilehdellä, mutta ei B:n Suosikeissa.
11. **Tumma tila:** vaihda Asetuksista Tumma: Kodin suosikkirivi, korttien sydämet ja listarivin sydän erottuvat.
12. **Tarkistusskripti:** B:llä on kohdasta 8 yksi suosikki. Skripti tarvitsee testitunnuksen: Supabasessa luodun tunnuksen, jota ei ole `members`-taulussa. Jos sitä ei vielä ole, luo se V5:n kohdan 8.1 mukaan. Aja sitten tietokoneella Git Bashissa repositorion kansiossa `bash tools/access-check.sh`. Kun skripti kysyy toisen jäsenen sähköpostia, B voi kirjoittaa omat tunnuksensa itse, jolloin tarkistus on vahvin. Enter ohittaa kohdan. Kaikkien rivien pitää olla OK, myös näiden: "Jäsen ei näe toisen suosikkeja", "Jäsen ei voi lisätä suosikkia toisen nimiin", "Suosikkia ei voi muuttaa", "Jäsen ei voi poistaa toisen suosikkia", "Kirjautumaton ei saa suosikkeja", "Testitunnus ei näe suosikkeja" ja "Testitunnus ei voi lisätä suosikkia". Jos B kirjautui, myös "toisella jäsenellä on N suosikkia" ja "Toisen jäsenen suosikit ennallaan". Lähetä tuloste, jos jokin rivi on VIRHE. Skripti yrittää tahallaan kiellettyjä muutoksia. Jos sääntö olisi rikki, B:n nimiin voisi syntyä yksi suosikki ("Jäsen ei voi lisätä suosikkia toisen nimiin" on VIRHE) tai B:ltä poistua yksi suosikki ("Jäsen ei voi poistaa toisen suosikkia" on VIRHE). Kerro silloin, niin asia korjataan.
13. Poista `V9 testi`. B voi poistaa testisuosikkinsa.

Versio 0.9.1 (iPhone-testin toive, ota käyttöön Asetuksista, "Versio 0.9.1"):

14. **Vedä alas vain pystysuunnassa (VR-04):** avaa Reseptit ja vieritä kategoriariviä sivuttain, myös vinosti alaspäin: ylhäälle ei tule tekstiä "Vedä alas päivittääksesi", eikä lista päivity. Tee sama Kodin Suosikkisi-rivillä. Vedä sitten sivun yläreunasta suoraan alas: teksti tulee, ja vapauttamalla lista päivittyy ("Päivitetään…"). Vedä heti uudelleen alas, kun "Päivitetään…" näkyy: teksti pysyy, kunnes päivitys on valmis.

**V10:n hyväksymistesti (tagit):**

Ennen julkaisua (kerran): avaa SQL Editor (<https://supabase.com/dashboard/project/_/sql/new>), liitä tiedoston `supabase/migrations/006_remove_tag.sql` sisältö kokonaan ja paina **Run**. Tuloksena on "Success. No rows returned". Jos tiedosto ajetaan vahingossa toiseen kertaan, tulee virhe "function "remove_tag" already exists with same argument types". Se on vaaraton, eikä mitään muutu. Tarkista samassa editorissa uudella kyselyllä:

```sql
select
  p.prosecdef as runs_as_owner,
  has_function_privilege('anon', 'public.remove_tag(text)', 'execute') as anon_can,
  has_function_privilege('authenticated', 'public.remove_tag(text)', 'execute') as signed_in_can
from pg_proc p
where p.proname = 'remove_tag' and p.pronamespace = 'public'::regnamespace;
```

Tuloksessa on 1 rivi: `runs_as_owner` = false, `anon_can` = false ja `signed_in_can` = true. Jos tagin poisto antaa julkaisun jälkeen virheen, jossa mainitaan "Could not find the function", aja editorissa `notify pgrst, 'reload schema';` ja yritä uudelleen.

Julkaise tämän jälkeen versio 0.10.0 ja ota se käyttöön molemmissa puhelimissa (Asetukset → Tarkista päivitys). Asetuksissa lukee "Versio 0.10.0". Puhelin A on sinun ja puhelin B toisen käyttäjän. A lisää ensin kaksi testireseptiä:

- `V10 testi alfa`, tagit `v10-testi` ja `v10-poisto`
- `V10 testi beeta`, tagi `v10-testi`.

1. **Määrät ilman hakua (HS-08):** A avaa Reseptit ja suodatinpainikkeen. Arkissa lukee `v10-testi 2` ja `v10-poisto 1`. Muiden tagien luvut ovat samat kuin ennen versiota 0.10.0. Yksikään tagi ei ole himmennetty. Tagit-otsikon oikeassa reunassa on **Muokkaa**.
2. **Määrät haulla:** sulje arkki ja kirjoita hakuun `v10 beeta`. Avaa arkki:
    - Siinä lukee `v10-testi 1` ja `v10-poisto 0`.
    - `v10-poisto` ja kaikki muut tagit, joiden luku on 0, ovat haaleita, eikä niiden napautus tee mitään.
    - Tagit ovat samassa järjestyksessä kuin kohdassa 1.
    - Alapainikkeessa lukee "Näytä 1 resepti".
3. **Oikea esimerkki:** tyhjennä haku. Katso arkista jonkin yleisen tagin luku, esimerkiksi `pasta`. Kirjoita hakuun sana, joka on vain osassa sen resepteistä, esimerkiksi `spaghetti`. Arkissa luku on pienempi, ja se on sama kuin listan osumien määrä, kun valitset tagin.
4. **Valittu tagi ilman osumia:** tyhjennä haku ja valitse arkista `v10-testi`. Lista näyttää 2 reseptiä, ja arkissa muut kuin testireseptien tagit ovat haaleita. Sulje arkki ja kirjoita hakuun `xyzxyz`, jolloin lista näyttää "Ei osumia". Avaa arkki: `v10-testi 0` on valittuna eikä haalea, ja napautus poistaa valinnan. Tyhjennä haku.
5. **Muokkaa-tila:** napauta arkissa **Muokkaa**:
    - Painikkeessa lukee **Valmis**, ja otsikon alla on "Napauta tagia, jonka haluat poistaa kaikista resepteistä."
    - Tagit ovat punareunaisia, ja niissä on ×.
    - Luvut ovat kaikista resepteistä (`v10-testi 2`).

    Napauta `v10-testi`. Lista ei suodatu, vaan auki tulee kysymys "Poistetaanko tagi ”v10-testi” 2 reseptistä? Reseptit säilyvät, vain tagi poistuu niistä." ja punainen **Poista tagi**. Napauta **Peruuta**: `v10-testi 2` on yhä arkissa.
6. **Tila päättyy:** sulje arkki ja avaa se uudelleen. Otsikon vieressä lukee **Muokkaa**, ja tagit ovat tavallisia.
7. **Virhe (VR-19):** ota lentokonetila käyttöön. Arkki → Muokkaa → `v10-poisto` → **Poista tagi**. Arkkiin tulee punainen teksti "Tagia ei poistettu. Palvelu ei vastaa. …", ja `v10-poisto 1` on yhä arkissa. Ota lentokonetila pois.
8. **Poisto:** sulje arkki ja valitse `v10-poisto` suodattimeksi, jolloin lista näyttää 1 reseptin ja tagi näkyy listan yläpuolella. Arkki → Muokkaa → `v10-poisto` → **Poista tagi**.
    - `v10-poisto` katoaa arkista ja listan yläpuolelta, ja lista näyttää taas kaikki reseptit.
    - Avaa `V10 testi alfa`: tageissa on vain `v10-testi`, muut kentät ovat ennallaan, ja viimeisin muokkaaja olet sinä juuri nyt.
9. **Toinen puhelin:** B päivittää Reseptit vetämällä alas. B:n arkissa ei ole `v10-poisto`a, ja `V10 testi alfa`:ssa on vain `v10-testi`.
10. **Ristiriita (VR-15):** B avaa `V10 testi beeta` muokattavaksi mutta ei tallenna. A poistaa tagin `v10-testi` (Muokkaa, `v10-testi 2`, Poista tagi). B napauttaa Tallenna. B:lle tulee kysymys "Toinen käyttäjä on muuttanut tai poistanut tämän reseptin…". B napauttaa **Peruuta**, ja tagi ei palaa. B poistuu lomakkeesta hylkäämällä muutokset ja päivittää: `V10 testi beeta`:ssa ei ole tageja.
11. **Tumma tila:** vaihda Asetuksista Tumma. Haaleat tagit (kohta 2), Muokkaa-tilan punareunaiset tagit ja virheteksti erottuvat.
12. **Tarkistusskripti:** aja tietokoneella Git Bashissa repositorion kansiossa `bash tools/access-check.sh`, kuten V9:n kohdassa 12. Kaikkien rivien pitää olla OK, myös näiden: "Vertailu: jäsen voi kutsua tagin poistoa ([])", "Kirjautumaton ei voi poistaa tagia (42501)" ja "Testitunnus ei voi poistaa tagia (42501)". Skripti ei muuta reseptejä.
13. Poista `V10 testi alfa` ja `V10 testi beeta`.

**EV-02:n testireseptit.** Lisäys (SQL Editor → New query → Run). Reseptit ovat tavallisen kokoisia, mutta niissä ei ole kuvia, ja ne tehdään ensimmäisen jäsenen nimissä.

```sql
insert into public.recipes (title, servings, ingredients, instructions, tags, created_by, updated_by)
select
  'EV-02 testiresepti ' || n,
  4,
  (select jsonb_agg(jsonb_build_object('original', line, 'heading', false, 'group', '',
     'amount', null, 'amountMax', null, 'unit', '', 'name', line))
   from unnest(array['2 dl kermaa', '500 g jauhelihaa', '1 sipuli', '2 valkosipulinkynttä', '1 tl suolaa',
     '½ tl mustapippuria', '3 dl maitoa', '1 rkl öljyä', '2 porkkanaa', '1 prk tomaattimurskaa']) as line),
  repeat('Kuori ja pilko sipuli. Kuullota öljyssä muutama minuutti. Lisää muut ainekset ja anna hautua 20 minuuttia. ', 2)
    || E'\n\n' || repeat('Mausta suolalla ja pippurilla ja tarjoile. ', 3),
  array['ev02-testi', 'arki'],
  m.user_id,
  m.user_id
from generate_series(1, 200) as n,
  (select user_id from public.members order by display_name limit 1) as m;

select count(*) from public.recipes where 'ev02-testi' = any(tags);
```

Poisto mittauksen jälkeen:

```sql
with removed as (delete from public.recipes where 'ev02-testi' = any(tags) returning 1)
select count(*) from removed;
```

## Varmuuskopio

Sovellus vie kaikki reseptit ja kuvat yhteen ZIP-tiedostoon ja palauttaa siitä puuttuvat reseptit (VR-18, [päätös 0007](decisions/0007-backup-and-finishing.md)). Tee varmuuskopio kuukausittain ja ennen pitkää taukoa (B7).

**Vienti.** Asetukset → **Tee varmuuskopio**. Sovellus lukee reseptit tietokannasta ja hakee kuvat laitteen välimuistista tai Supabasesta. Kun tila näyttää "Varmuuskopio on valmis", napauta **Tallenna varmuuskopio** → Tallenna tiedostoihin → esimerkiksi iCloud Drive. Säilytä tiedosto muualla kuin puhelimessa. **Älä koskaan lisää varmuuskopiota repositorioon** (TS-04). Siinä ovat reseptit, kuvat sekä jäsenten nimet ja tunnisteet, eikä sitä ole salattu. `.gitignore` estää `*.zip`-tiedostot ja `backups/`-kansion.

**Palautus.** Asetukset → **Palauta varmuuskopiosta** → valitse tiedosto. Sovellus kertoo, montako tiedoston resepteistä puuttuu reseptikirjasta, ja palauttaa vain ne vahvistuksen jälkeen. Reseptikirjassa jo olevia reseptejä ei muuteta. Näin saa takaisin myös vahingossa poistetun reseptin. Palautetulla reseptillä on alkuperäinen tunniste, kuva, tekijä ja aika. Jos palautus keskeytyy (esim. verkkokatko), palauta sama tiedosto uudelleen, jolloin jo palautetut ohitetaan.

**Suosikit varmuuskopiossa** ([päätös 0012](decisions/0012-v9-favorites.md)). Varmuuskopiossa ovat sen tekijän omat suosikit, koska kukin näkee vain omansa. Palautus antaa palautetun reseptin sydämen takaisin vain tiedoston tekijälle itselleen (sama tunnus tai uudessa projektissa sama näyttönimi). Reseptikirjassa jo olevien reseptien sydämiin palautus ei koske. Jos molempien suosikit halutaan säilyttää, kumpikin tekee oman varmuuskopionsa.

**Uuteen Supabase-projektiin** (esim. jos vanhaa ei voi enää herättää, B7): luo projekti ja käyttäjät ja aja SQL-tiedostot 001–006 kuten kohdassa "Supabase-projektin asetukset". Anna jäsenille `003_members.sql`:ssä **samat näyttönimet** kuin vanhassa projektissa, jotta reseptien tekijät löytyvät. Vaihda uuden projektin osoite ja julkinen avain tiedostoon `src/config.ts`, julkaise, kirjaudu ja palauta varmuuskopio. Jos tekijän nimeä ei löydy, tekijäksi merkitään palauttaja.

**Tiedoston muoto.** `recipes.json` sisältää reseptitaulun rivit sellaisinaan (sarakkeiden nimet kuten tietokannassa) sekä jäsenten tunnisteet ja näyttönimet. Kuvat ovat kansiossa `images/` samoilla poluilla kuin kuvasäiliössä (`<resepti-id>/<tunniste>.jpg` ja `…_thumb.jpg`). Tavallisen JSONin ja JPEG-kuvien takia tiedot voi tarvittaessa siirtää muualle ilman tätä sovellusta. Muoto 2 (V8, versio 0.8.0) lisää riveihin valmistusajan (`total_minutes`) ja kategorian (`category`). Palautus lukee myös muodon 1 tiedostot, ja niiden resepteillä ei ole aikaa eikä kategoriaa ([päätös 0011](decisions/0011-v8-time-and-category.md)). Muoto 3 (V9, versio 0.9.0) lisää tekijän käyttäjätunnisteen (`exported_by`) ja hänen suosikkireseptiensä tunnisteet (`favorites`). Muotojen 1 ja 2 tiedostoissa ei ole suosikkeja.
