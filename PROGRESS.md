# Projektin tilanne

Päivitetty: 19.12.2026 · Päivittäjä: Claude Code (V1)

## Yhteenveto

| Osa-alue | Tila |
| --- | --- |
| Vaatimusmäärittely (A1–A11) | ✅ Valmis ja hyväksytty |
| Toteutussuunnitelma (B1–B8) | ✅ Valmis ja hyväksytty |
| Ohjelmointi | 🔄 V0–V1 hyväksytty, V2 seuraavaksi |
| **Seuraava vaihe** | **V2 Reseptit ilman kuvia** |

Merkinnät: ✅ valmis ja hyväksytty · 🔄 käynnissä · 🟡 toteutettu, odottaa testausta tai hyväksyntää · ⏳ ei aloitettu · ⏸️ siirretty myöhemmäksi · ❌ hylätty

Testauksen tasot merkitään erikseen: **T** = testattu tietokoneella, **i** = testattu iPhonella kotinäytön PWA:na.

## Vaiheet

| Vaihe | Nimi | Tila | Hyväksytty |
| --- | --- | --- | --- |
| V0 | Supabase ja sovelluspohja | ✅ | 19.12.2026 |
| V1 | Ydinlogiikka | ✅ | 19.12.2026 |
| V2 | Reseptit ilman kuvia (käyttöönotto) | ⏳ | – |
| V3 | Kuvat | ⏳ | – |
| V4 | Haku ja suodatus | ⏳ | – |
| V5 | Viimeistely | ⏳ | – |

## Vaiheiden tarkistuslistat

Yksityiskohdat: `docs/IMPLEMENTATION_PLAN.md`, kohta B5.

### V0 Supabase ja sovelluspohja

Claude Code:

- [x] Kehitysympäristö tarkistettu (Node.js 24.16.0, npm 11.13.0, Git 2.54.0) ja `pwa-apps` kloonattu kansioon `../pwa-apps` lukemista varten
- [x] Repositorion pohja: `package.json` tarkoin versioin (supabase-js 2.120.1, vite 8.4.4, vitest 5.1.2, typescript 7.1.2), lukkotiedosto, TypeScript, Vite (base `/cookbook/`), Vitest (**T**: typecheck, 52 testiä, build)
- [x] PWA-pohja: manifest (`id`, `start_url`, `scope` = `/cookbook/`), kuvakkeet, service worker, CSP, PWA- ja CSP-testit (**T**: testit; koonnin polut ja CSP tarkistettu `dist/index.html`:stä)
- [x] GitHub Actions -julkaisu: ajo onnistui 18.12.2026, sivu, manifest, sw.js ja kuvakkeet vastaavat osoitteessa https://viggum.github.io/cookbook/ (HTTP 200)
- [x] Supabase-asiakas (`storageKey` = `cookbook:auth`), asetustiedosto `src/config.ts`; koonti kirjoittaa projektin osoitteen CSP:hen ja hylkää salaisen avaimen (**T**: testit ja koonti keksityllä osoitteella)
- [x] #-reititin ja kirjautumisnäkymä (VR-01, VR-02, VR-19): **T** yksikkötestit, **i** kirjautuminen, sen säilyminen ja virheilmoitukset 19.12.2026
- [x] SQL-tiedostot `supabase/migrations/001–003` (B3): ajettu Supabasessa 19.12.2026, RLS ja säännöt tarkistettu
- [x] `docs/DEVELOPMENT.md` ja ohjeet käyttäjän tehtäviin
- [x] Päätösdokumentit: 0001 taustapalvelu (Supabase), 0002 repositorio ja PWA-rakenne
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä) ja havainnot käsitelty: curl-tarkistus vaatii virheen 42501, `touch_recipe` toimii SQL-editorissa, kopioiden vieraat tunnisteet ja käyttämätön apufunktio poistettu
- [x] Linkki sovellusportaaliin: `pwa-apps`-repoon käyttäjän luvalla, julkaistu 18.12.2026

Käyttäjä:

- [x] Supabase-projekti EU-alueelle (TS-09) (käyttäjän ilmoitus 19.12.2026)
- [x] Rekisteröityminen pois ja salasanan vähimmäispituus 12 (TS-01, TS-08) (käyttäjä tarkisti asetuksen hallintapaneelista 19.12.2026; rajapintatesti B6:ssa)
- [x] Kaksi käyttäjää luotu hallintapaneelista
- [x] SQL 001–003 ajettu SQL-editorissa; RLS ja 5 sääntöä tarkistettu kyselyillä
- [x] Projektin osoite ja julkinen avain asetustiedostoon (`src/config.ts`)
- [x] GitHub Pagesin lähde "GitHub Actions" (18.12.2026) ja Dependabot-hälytykset päällä (TS-10, 19.12.2026)

Hyväksyminen:

- [x] **Hyväksymiskriteeri (i):** molemmat kirjautuvat kotinäytölle asennetussa sovelluksessa (käyttäjän raportti 19.12.2026)
- [x] **Hyväksymiskriteeri (i):** kirjautuminen säilyy sovelluksen sulkemisen yli (käyttäjän raportti 19.12.2026; myös väärän salasanan ja lentokonetilan virheilmoitukset)
- [x] **Hyväksymiskriteeri (T):** kirjautumaton pyyntö julkisella avaimella ei palauta reseptejä: 19.12.2026 `recipes`, `members` ja `rpc/is_member` → HTTP 401, koodi 42501
- [x] Käyttäjän hyväksyntä 19.12.2026

### V1 Ydinlogiikka

- [x] Ainesosarivien jäsennys (A5) ja yksikköluettelo JSON-datana (`src/core/ingredients.ts`, `units.json`) (**T**)
- [x] Skaalaus ja muotoilu (A5) (`src/core/scale.ts`) (**T**)
- [x] Haku ja tagisuodatus (A6) puhtaina funktioina (`src/core/search.ts`) (**T**); käyttöliittymä ja EV-03:n mittaus iPhonella V4:ssä
- [x] A5:n ja A6:n esimerkkitestit ja ominaisuustestit (fast-check 5.0.1): A5:n molemmat taulukot sanasta sanaan ja kaikki viisi pakollista ominaisuutta
- [x] **Hyväksymiskriteeri (T):** kaikki testit läpi: 179/179, typecheck ja build 19.12.2026. Testien kyky kaatua varmistettu rikkomalla säännöt tilapäisesti (nollaan pyöristymisen esto, liukulukutoleranssi, yksiselitteisyyssääntö, otsikoiden säilyminen, hakusanojen JA-ehto)
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä) ja havainnot käsitelty: otsikot säilyvät omina tietueinaan, tuhaterotin ja `1 2 dl` määrättömiksi, pilkku yksikön perässä ja em-viiva välissä hyväksytään, päätös 0003 täydennetty
- [x] Käyttäjän hyväksyntä 19.12.2026

### V2 Reseptit ilman kuvia

- [ ] Lista (VR-03, VR-04), reseptinäkymä ja skaalaus (VR-05, VR-06)
- [ ] Lisäys ja muokkaus (VR-08–VR-11, VR-14), tagit (VR-17)
- [ ] Ristiriitatarkistus (VR-15) ja keskeneräisen lomakkeen säilytys (VR-16)
- [ ] Virheilmoitukset (VR-19)
- [ ] **Hyväksymiskriteeri (i):** toisen lisäämä resepti näkyy toiselle
- [ ] code-reviewer-katselmointi tehty ja havainnot käsitelty
- [ ] Käyttäjän hyväksyntä ja käyttöönotto

### V3 Kuvat

- [ ] Kamera ja kuvakirjasto, pakkaus kahteen kokoon (VR-12, EV-04)
- [ ] Tallennusjärjestys (EV-01), vaihto ja poisto (VR-13)
- [ ] Laiska lataus ja laitteen välimuisti (EV-05)
- [ ] **Hyväksymiskriteeri (i):** iPhonella otettu kuva näkyy molemmilla, koot EV-04:n rajoissa
- [ ] code-reviewer-katselmointi tehty ja havainnot käsitelty
- [ ] Käyttäjän hyväksyntä

### V4 Haku ja suodatus

- [ ] Hakukenttä, tagivalikko, järjestyksen valinta, hakutilan säilytys (HS-01–HS-09)
- [ ] **Hyväksymiskriteeri (i):** HS-01–HS-09 testattu iPhonella
- [ ] code-reviewer-katselmointi tehty ja havainnot käsitelty
- [ ] Käyttäjän hyväksyntä

### V5 Viimeistely

- [ ] Varmuuskopion vienti ja palautus (VR-18)
- [ ] Näyttö päällä reseptinäkymässä (VR-07)
- [ ] Ulkoasu ja tumma tila, saavutettavuus (EV-06)
- [ ] README projektin esittelynä, `docs/DEVELOPMENT.md` täydennetty
- [ ] **Hyväksymiskriteeri:** kaikki B6:n kriteerit täyttyvät
- [ ] code-reviewer-katselmointi tehty ja havainnot käsitelty
- [ ] Käyttäjän hyväksyntä

## Päätökset

| Päivä | Päätös | Viite |
| --- | --- | --- |
| 18.12.2026 | Taustapalvelu Supabase Free; Firebase ja Cloudflare D1 hylätty; viikon käyttämättömyyden pysähdys hyväksytty ilman hereillä pitoa | REQUIREMENTS A10 |
| 18.12.2026 | Oma repositorio `Viggum/cookbook`; yhteistä koodia jakavat sovellukset samaan repositorioon, itsenäiset omiinsa | REQUIREMENTS A8 |
| 18.12.2026 | Ei käyttöliittymäkehystä; PWA-pohja kopioidaan `pwa-apps`-repositoriosta | IMPLEMENTATION_PLAN B2 |
| 18.12.2026 | Vanhoja reseptejä ei siirretä; ei tuontityökalua | REQUIREMENTS A2 |
| 18.12.2026 | B3:n SQL viimeistelty: oikeudet `grant`-lauseilla vain roolille `authenticated` (Supabasen uudet projektit eivät enää avaa tauluja automaattisesti), `touch_recipe` säilyttää `created_*`-kentät, `003_members.sql` hakee käyttäjät sähköpostilla UUID:n kopioinnin sijaan | decisions/0001, IMPLEMENTATION_PLAN B3 |
| 18.12.2026 | GitHub-repositorio nimetty uudelleen `CookBook` → `cookbook`, koska GitHub Pages erottelee kirjainkoon ja osoite on `/cookbook/` | REQUIREMENTS A8 |
| 18.12.2026 | B7 päivitetty: pysähtyneen projektin palautusaika 1 vuosi (Supabasen ohje), ei 90 päivää | IMPLEMENTATION_PLAN B7 |
| 18.12.2026 | Supabasen osoite vain `src/config.ts`:ssä; koonti kirjoittaa sen CSP:hen | decisions/0002 |

## Seuraava askel (V2)

Uusi istunto: lue `CLAUDE.md`, tämä tiedosto, `docs/REQUIREMENTS.md` (VR-03–VR-06, VR-08–VR-11, VR-14–VR-17, VR-19), `docs/IMPLEMENTATION_PLAN.md` B2–B5 ja päätös 0003. Ensimmäinen toimenpide: reseptin tietotyyppi ja Supabase-kyselyt (lataus, lisäys, ehdollinen päivitys VR-15, poisto) `src/core/`-funktioiden päälle. Ainesosat tallennetaan `parseIngredients`-muodossa. Sovellus otetaan käyttöön V2:n jälkeen.

## Avoimet kysymykset

- **Rekisteröitymisen esto (TS-01):** rajapintatesti ei todista: Supabase hylkää testiosoitteet (`email_address_invalid`) ennen eston tarkistusta. Varmistus hallintapaneelista (Allow new users to sign up = pois) tai B6:n lopputestissä oikealla osoitteella.
- **Käyttäjän luonti:** Supabasen ohje mainitsee vain kutsun; DEVELOPMENT.md olettaa valinnan "Create new user". Varmistuu, kun käyttäjä luo tilit.

## Huomiot myöhemmille vaiheille

- V2: ainesosat tallennetaan `parseIngredients`-muodossa (otsikot omina tietueinaan, päätös 0003). Lomakkeen teksti = alkuperäiset rivit rivinvaihdoin. `createdAt` tulee tietokannasta; virheellinen aika (NaN) sotkisi järjestyksen.
- V2 (VR-15): `updated_at` on mikrosekunnin tarkkuudella. Säilytä haettu arvo merkkijonona ehdollista päivitystä varten; JS:n `Date` pyöristää millisekunteihin, jolloin ehto ei koskaan täsmää.
- V3: CSP:n `img-src 'self'` estää `blob:`-kuvat; lisäys ja testin päivitys kuvavaiheessa. Kuvasäiliön kirjautumaton tarkistus tehdään V3:ssa.
- V5 (VR-18): `created_by`/`updated_by` viittaavat `auth.users`-tauluun, joten palautus tyhjään testiprojektiin (B6) vaatii käyttäjätunnisteiden vastaavuuden ratkaisun.

## Muutosloki

| Päivä | Muutos |
| --- | --- |
| 18.12.2026 | Suunnittelu valmis: vaatimukset, toteutussuunnitelma, CLAUDE.md, code-reviewer ja PROGRESS.md |
| 18.12.2026 | V0: sovelluspohja, kirjautumisnäkymä, SQL 001–003, DEVELOPMENT.md ja päätökset 0001–0002; katselmoitu |
| 19.12.2026 | V0: Supabase-projekti käyttöön, kirjautumaton pääsy estetty (42501), iPhone-testi läpi; V0 hyväksytty |
| 19.12.2026 | V1: jäsennys, skaalaus ja haku testeineen; päätös 0003; katselmoitu; V1 hyväksytty |
