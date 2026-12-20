# Projektin tilanne

Päivitetty: 21.12.2026 · Päivittäjä: Claude Code (V10 hyväksytty; 0.10.1 hammasratas)

## Yhteenveto

| Osa-alue | Tila |
| --- | --- |
| Vaatimusmäärittely (A1–A11) | ✅ Valmis ja hyväksytty |
| Toteutussuunnitelma (B1–B8) | ✅ Valmis ja hyväksytty |
| Ohjelmointi | 🔄 V0–V4 hyväksytty; V5 julkaistu ja käytössä (0.5.0), iPhone-testit osittain tehty |
| Ulkoasu- ja navigaatiouudistus (V6–V9) | 🔄 Suunnitelma ja malli hyväksytty 19.12.2026 (`docs/UI_PROPOSAL.md`, päätös 0008); V6 hyväksytty ja käytössä (0.6.0) ilman täyttä iPhone-testiä; V7 hyväksytty ja käytössä (0.7.2); V8 hyväksytty ja käytössä (0.8.1); V9 hyväksytty ja käytössä (0.9.1) |
| Tagit (V10) | ✅ Hyväksytty 21.12.2026 (päätös 0013); iPhonella toimii (käyttäjän raportti), tarkistusskripti ajamatta (käyttäjän valinta); 0.10.1: hammasratas |
| **Seuraava vaihe** | Uusia vaiheita ei ole suunniteltu; V5:n muut testit, kun käyttäjä jaksaa |

Merkinnät: ✅ valmis ja hyväksytty · 🔄 käynnissä · 🟡 toteutettu, odottaa testausta tai hyväksyntää · ⏳ ei aloitettu · ⏸️ siirretty myöhemmäksi · ❌ hylätty

Testauksen tasot merkitään erikseen: **T** = testattu tietokoneella, **i** = testattu iPhonella kotinäytön PWA:na.

## Vaiheet

| Vaihe | Nimi | Tila | Hyväksytty |
| --- | --- | --- | --- |
| V0 | Supabase ja sovelluspohja | ✅ | 19.12.2026 |
| V1 | Ydinlogiikka | ✅ | 19.12.2026 |
| V2 | Reseptit ilman kuvia (käyttöönotto) | ✅ | 19.12.2026 |
| V3 | Kuvat | ✅ | 19.12.2026 |
| V4 | Haku ja suodatus | ✅ | 19.12.2026 |
| V5 | Viimeistely | 🟡 | – |
| V6 | Ulkoasu ja navigaatio | ✅ | 19.12.2026 |
| V7 | Lomake | ✅ | 19.12.2026 |
| V8 | Valmistusaika ja kategoriat | ✅ | 19.12.2026 |
| V9 | Suosikit | ✅ | 20.12.2026 |
| V10 | Tagit | ✅ | 21.12.2026 |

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

- [x] Reseptin tietotyyppi ja lomakkeen tarkistus (`src/core/recipe.ts`), tagien ehdotus (`tags.ts`), Supabase-kyselyt ja tallennus (`src/backend/recipes.ts`), muistissa oleva tila (`src/state/store.ts`), luonnokset (`src/state/drafts.ts`), reitit (**T**: yksikkötestit)
- [x] Lista (VR-03, VR-04), reseptinäkymä ja skaalaus (VR-05, VR-06): **i** käyttäjän raportti 19.12.2026. Aakkosjärjestyksen valinta (VR-03) ja pikkukuvat tulevat V4:ssä ja V3:ssa
- [x] Lisäys ja muokkaus (VR-08–VR-11, VR-14), jäsennyksen esikatselu, tagit (VR-17): **i** käyttäjän raportti 19.12.2026
- [x] Ristiriitatarkistus (VR-15) ja keskeneräisen lomakkeen säilytys (VR-16): logiikka **T** (korvikerajapinta, mutaatiotarkistus), oikea Supabase-ketju, sovelluksen sulkeminen ja lentokonetila **i** käyttäjän raportti 19.12.2026
- [x] Virheilmoitukset (VR-19): virheiden tulkinta ja tyhjä jäsenvastaus → "ei oikeutta" **T**, tallennusvirhe lentokonetilassa **i** käyttäjän raportti 19.12.2026 ("ei oikeutta" -näkymää ei voi testata ilman kolmatta tunnusta)
- [x] **T:** typecheck, 233/233 testiä ja build 19.12.2026. Testien kyky kaatua varmistettu rikkomalla tilapäisesti ristiriitakysely, virheen jälkeinen tietojen säilytys, luonnoksen `updated_at`, jäsenettömyyden tunnistus ja uloskirjautumisen jälkeinen vanha vastaus. Käyttöliittymää ei ole ajettu selaimessa (ei selaintyökalua)
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä) ja havainnot käsitelty: lomake lukittuu tallennuksen ajaksi, tagipainikkeet 44 px, reseptin teksti 17 px, uloskirjautuminen hylkää kesken olevan haun ja sulkee kysymysikkunan, "tallessa laitteella" vain kun luonnos todella tallentui, tyhjä jäsenvastaus → "ei oikeutta", muuttumatonta reseptinäkymää ei piirretä uudelleen. Tunnettu rajoite: jos lisäyksen vastaus katoaa verkkokatkossa, uudelleentallennus voi luoda kaksoiskappaleen (tekstiä ei menetetä)
- [x] Manuaalinen päivitys asetuksissa (käyttäjän pyyntö 19.12.2026): "Tarkista päivitys" vertaa julkaistua versiota käytössä olevaan, "Asenna uusin versio uudelleen" poistaa vain `cookbook-shell-*`-välimuistit ja service workerin ja lataa sivun (verkko tarkistetaan ensin; kirjautuminen ja luonnokset säilyvät). Versionumeron luku ja välimuistirajaus **T**, päivitys 0.2.0:aan **i** 19.12.2026
- [x] Päätös 0004 (muokkaus, luonnokset, ristiriidat) hyväksytty 19.12.2026
- [x] **Hyväksymiskriteeri (i):** toisen lisäämä resepti näkyy toiselle (käyttäjän raportti 19.12.2026)
- [x] Käyttäjän hyväksyntä ja käyttöönotto 19.12.2026 (versio 0.2.0)

### V3 Kuvat

- [x] Kamera ja kuvakirjasto (yksi tiedostovalitsin, iOS tarjoaa molemmat), pakkaus kahteen kokoon (VR-12, EV-04): koot ja laatuportaat puhtaina funktioina `src/core/images.ts` (**T**, myös ominaisuustesti), selaimen pakkaus `src/views/compress-image.ts` (toteutettu, ei ajettu selaimessa). Lomake näyttää pakatun kuvan pikselit ja kilotavut
- [x] Tallennusjärjestys (EV-01), vaihto ja poisto (VR-13): `saveRecipe`/`deleteRecipe` (`src/backend/recipes.ts`) ja Storage-rajapinta (`src/backend/images.ts`), **T** korvikerajapinnalla: kuva ensin, tietue sitten, lähetetty kuva poistetaan virheessä ja peruutuksessa, vanha vasta vahvistuksen jälkeen, ristiriidassa tallennushetken kuva, säilytetty kuva ei kirjoita sarakkeita. Reseptin tunniste luodaan puhelimessa (päätös 0005)
- [x] Laiska lataus ja laitteen välimuisti (EV-05): `src/state/image-cache.ts` (Cache API `cookbook-images`, siivous latauksen jälkeen, muistissa LRU), pikkukuvat `IntersectionObserver`illa (**T**: välimuisti ja URL-hallinta; listan laiska lataus toteutettu, ei ajettu selaimessa)
- [x] Valittu kuva säilyy luonnoksessa (VR-16): `src/state/draft-images.ts` (`cookbook-draft-images`), V2:n luonnokset luetaan yhä (**T**)
- [x] CSP `img-src 'self' blob:` ja testi; uuden version service worker ja asetusten "Asenna uusin versio uudelleen" eivät poista kuvavälimuisteja (**T**)
- [x] **T:** typecheck, 285/285 testiä ja build 19.12.2026. Testien kyky kaatua varmistettu 15 tilapäisellä rikkomisella (mm. vanhan kuvan poisto ennen tallennusta, lähetetyn kuvan jättäminen virheessä ja peruutuksessa, väärät polut korvauksessa, säilytetyn kuvan sarakkeet, välimuistin ohitus ja siivous, LRU, V2-luonnoksen hylkäys, Storage-virheen tulkinta). Yksi rikkominen (korvauksen polut) jäi aluksi kiinni jäämättä, ja siihen lisättiin testi. Katselmoinnin jälkeen lisätyt testit kaatuvat ilman korjausta (kadonnut vastaus, pikkukuvan lähetyksen siivous)
- [x] Kuvasäiliön kirjautumaton tarkistus (TS-03): käyttäjä ajoi `tools/access-check.sh`:n oikeaa Supabasea vasten 19.12.2026: kirjautumaton ja testitunnus eivät saa kuvaa (HTTP 400), kuvalla ei ole julkista osoitetta (HTTP 400), eikä kumpikaan näe kuvakansiota; vertailuna jäsen saa kuvan ja kansion
- [x] **Hyväksymiskriteeri (i):** iPhonella otettu kuva näkyy molemmilla, koot EV-04:n rajoissa: käyttäjän raportti 19.12.2026, kaikki 7 testivaihetta (`docs/DEVELOPMENT.md`, "V3:n hyväksymistesti") läpi ja kuvat oikein päin. Kameralla otettu kuva 1200 × 1600 px, 329 kt (raja 1600 px, alle 400 kt) ja pikkukuva 300 × 400 px, 38 kt (400 px, alle 40 kt)
- [x] code-reviewer-katselmointi tehty (Korjattava, 1 tärkeä) ja havainnot käsitelty: lähetetty kuva poistetaan virheen jälkeen vain, kun tietokanta vahvistaa, ettei rivi käytä sitä (vastaus voi kadota, vaikka kirjoitus onnistui); `upload`-siivoukselle testit; päätökseen 0005 kohta 4, poistetun reseptin kuva ja välimuistin sanamuoto. Ei korjattu (vähäisiä, kirjattu päätökseen): vaihdettujen pikkukuvien muistiosoitteet vapautuvat vasta uloskirjautuessa; 48 megapikselin kuvien muistinkäyttö testataan tarvittaessa
- [x] Päätös 0005 (kuvat) hyväksytty 19.12.2026
- [x] Käyttäjän hyväksyntä ja käyttöönotto 19.12.2026 (versio 0.3.0)

### V4 Haku ja suodatus

- [x] Hakutila ja sen puhtaat apufunktiot (`src/core/list-filter.ts`): tagin lisäys ja poisto, Tyhjennä säilyttää järjestyksen, tagivalikko kaikista resepteistä ilman valittuja tageja, osumamäärän teksti, hakuindeksi rakennetaan vain reseptien muuttuessa (**T**)
- [x] Listanäkymä (`src/views/list.ts`, `index.html`): hakukenttä, Tyhjennä, Tagit-valikko määrineen, valitut tagit poistettavina, osumien määrä, järjestys Uusimmat / A–Ö (VR-03, HS-01–HS-08); hakutila muistissa reseptiin siirryttäessä ja nollaus uloskirjautuessa (HS-09). Toteutettu, ei ajettu selaimessa (ei selaintyökalua)
- [x] EV-03:n mittaus sovelluksessa (Asetukset → Haun nopeus, 500 keksittyä reseptiä pikkukuvineen muistissa, `src/core/sample-recipes.ts`, `src/views/search-benchmark.ts`). Tietokoneella haku ja tagivalikko 500 reseptillä hitaimmillaan 1,5 ms, indeksi 17 ms (**T**, vain laskenta). **i** 19.12.2026 kahdesti: hitain päivitys näkyvissä 44 ms / 44 ms (raja 100 ms), näkyviin mediaani 29 / 28 ms, haku ja lista mediaani 27 / 26 ms, hitain 36 / 38 ms, hakuindeksi 6 / 9 ms (42 päivitystä, 500 reseptiä)
- [x] **T:** typecheck, 298/298 testiä ja build 19.12.2026. Testien kyky kaatua varmistettu 7 tilapäisellä rikkomisella (valitut tagit valikossa, Tyhjennä nollaa järjestyksen, indeksi joka kerta uudelleen, tagin kaksoisvalinta, tyhjä tagi, pelkät välilyönnit hakuna, monikko). V4-testiohjeen odotetut tulokset tarkistettu puhtailla funktioilla
- [x] Päätös 0006 (haun käyttöliittymä) hyväksytty 19.12.2026; `docs/DEVELOPMENT.md`: V4:n hyväksymistesti (12 kohtaa testiresepteineen)
- [x] **Hyväksymiskriteeri (i):** HS-01–HS-09 testattu iPhonella (`docs/DEVELOPMENT.md`, "V4:n hyväksymistesti"): käyttäjän raportti 19.12.2026, kaikki 12 kohtaa läpi. EV-03 alittuu (hitain 44 ms)
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä) ja havainnot käsitelty. Mittaus kulkee nyt pikkukuvien koodipolun kautta (keksityillä resepteillä kuvapolut ja yksi puhelimessa piirretty JPEG), ja testilista peittää näytön kuten oikea lista. Virransäästötila pois mittauksesta. Tyhjennä näkyy myös pelkille välilyönneille, ja uloskirjautuminen tyhjentää listan. Testiohjeen vierityskohta testataan ilman suodatusta. HS-08:n tulkinnaksi käyttäjä valitsi 19.12.2026 määrät kaikista resepteistä (päätös 0006, kohta 1)
- [x] Käyttäjän hyväksyntä ja käyttöönotto 19.12.2026 (versio 0.4.0)

### V5 Viimeistely

- [x] Varmuuskopion vienti ja palautus (VR-18): muoto ja tarkistukset `src/core/backup.ts` (`fflate` 0.8.4), vienti ja palautus `src/backend/backup.ts`, asetusnäkymän osio `src/views/backup-view.ts`. Palautus lisää vain puuttuvat reseptit (käyttäjän valinta), tunnisteet, ajat ja kuvapolut säilyvät, tekijät jäsenen tai näyttönimen mukaan (päätös 0007). **T:** vienti → palautus tyhjään projektiin antaa samat rivit ja tavulleen samat kuvat (korvikerajapinta), olemassa olevaan ei kirjoiteta, kuvat ennen riviä, keskeytys ja jatko, kadonnut vastaus, virheelliset tiedostot ja reseptit, ominaisuustesti reseptien teksteille. Käyttöliittymä toteutettu, ei ajettu selaimessa
- [x] Näyttö päällä reseptinäkymässä (VR-07): `src/views/wake-lock.ts` (**T**: lukko vain reseptinäkymässä, uudelleenpyyntö palattaessa, myöhässä saapuvan lukon vapautus, kieltäytyminen). iPhonella testaamatta
- [x] EV-02:n mittaus sovelluksessa (Asetukset → Nopeus, `src/core/startup-time.ts`) ja SQL-testireseptit `docs/DEVELOPMENT.md`:ssä. SQL:ää ei ole ajettu (ei Postgresia tietokoneella)
- [x] Ulkoasu ja tumma tila, saavutettavuus (EV-06): tumma tila ja mitat olivat valmiina V2–V4:ssä; punainen vaihdettu kontrastiin ≥ 4,5:1 (laskettu), kohdistus näkyy näppäimistöllä, "Vähennä liikettä" huomioidaan. iOS:n sininen 4,0:1 säilyy (A3). iPhonella testaamatta
- [x] README projektin esittelynä, `docs/DEVELOPMENT.md` täydennetty (rakenne, varmuuskopio, V5:n hyväksymistesti eli B6:n lopputesti); päätös 0007 (ehdotettu); B6:een kirjattu käyttäjän valitsema poikkeama palautustestiin; versio 0.5.0
- [x] **T:** typecheck, 347/347 testiä (katselmoinnin jälkeen 349/349) ja build 19.12.2026, CSP ennallaan. Testien kyky kaatua varmistettu 9 tilapäisellä rikkomisella (vain puuttuvat palautetaan, kuvat ennen riviä, kadonneen vastauksen kuvat säilyvät, tekijät näyttönimellä, kuvapolku reseptin kansiossa, myöhässä saapuva lukko, olemassa oleva tiedosto kelpaa, vienti pysähtyy puuttuvaan kuvaan, ajat säilyvät). V3:n kuvakokojen ominaisuustesti odottaa nyt tuloksensa (`await`)
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä) ja havainnot käsitelty: viennin ja palautuksen virhe nimeää reseptin (tärkeä: puuttuva kuva esti viennin kertomatta, mistä reseptistä on kyse), aikaleimat tarkistetaan ISO-muodosta, näytön lukkoa pyydetään uudelleen, jos sovellus palasi kesken hylätyn pyynnön, EV-02:n mittaus loppuu virheeseen tai muuhun ensimmäiseen näkymään. Kirjattu päätökseen 0007 ilman muutosta: 1 000 rivin rajapintaraja (koskee myös listaa) ja samanaikaisen palautuksen tiedostonpoisto. Uudet testit kaatuvat ilman korjausta (3 tilapäistä rikkomista). **T:** 349/349
- [x] B6:n käyttöoikeustarkistukset skriptiksi `tools/access-check.sh` (käyttäjän palaute: ohjeen kohdat 8–9 epämääräisiä): 12 tarkistusta, joista 3 vertailua jäsenellä, OK/VIRHE-tuloste. **T** vain valekomennolla curlin tilalla (kunnossa 12 × OK, vuoto 4 × VIRHE, ei yhteyttä → lopetus); oikeaa Supabasea vasten ajamatta. Testiohjeen kohdat 3, 5, 8 ja 9 tarkennettu. **Ajettu oikeaa Supabasea vasten 19.12.2026 (V9:n yhteydessä): kaikki OK** (ks. V9)
- [x] Julkaisu (0.5.0): commit `b74b4a0` käyttäjän luvalla, Actions-ajo onnistui 19.12.2026, julkaistu `sw.js` näyttää version 0.5.0
- [x] **i** (osittain): käyttäjän raportti 19.12.2026, varmuuskopion teko ja palautus onnistuivat iPhonella. Testiohjeen kohtien 2–4 yksityiskohtia (reseptien ja kuvien määrä, koko, palautettujen muokkaustiedot, toinen puhelin, Storage) ei raportoitu
- [ ] **Hyväksymiskriteeri (i):** kaikki B6:n kriteerit täyttyvät (`docs/DEVELOPMENT.md`, "V5:n hyväksymistesti eli B6:n lopputesti", kohdat 1–10). Jo todennettu: Reseptit ovat yhteisiä ja Ristiriita havaitaan (V2), Kuvat toimivat (V3), Laskenta on oikein (**T**, 349/349), Rekisteröityminen on estetty ja Ulkopuolinen ei näe tietoja (kohdat 8–9: tarkistusskripti 19.12.2026, kaikki OK)
- [ ] Päätös 0007 hyväksytty
- [ ] Käyttäjän hyväksyntä

### V6–V9 Ulkoasu- ja navigaatiouudistus

Sisältö ja valmiuskriteerit: `docs/IMPLEMENTATION_PLAN.md` B5, kohdat 7–10. Malli `design/mockup/index.html`.

- [x] Ehdotus ja malli (`docs/UI_PROPOSAL.md`, `design/mockup/index.html`) käyttäjän referenssien pohjalta; käyttäjän hyväksyntä 19.12.2026 kohtiin 1–5 ja muutokset: vaalea teema oletuksena, ainesrivit yksirivisiksi. Mallin näkymät tarkistettu ruutukaappauksina (Edge, vaalea ja tumma)
- [x] Vaatimukset (A2, A3, VR-03, VR-08, VR-20–VR-25, A5, HS-10), suunnitelma (B3 SQL 004–005 luonnoksina, B4, B5) ja päätös 0008 päivitetty
- [x] V7 Lomake (hyväksytty 19.12.2026, ks. alla)
- [x] V8 Valmistusaika ja kategoriat (hyväksytty 19.12.2026, ks. alla)
- [ ] V9 Suosikit (toteutettu, ks. alla)

### V6 Ulkoasu ja navigaatio

- [x] Värit ja fontit (`src/base.css`, `src/app.css`): UI_PROPOSALin väritaulukko `light-dark()`-funktiolla, serif-otsikot, ei ladattavia fontteja. Teemavalinta Vaalea (oletus) / Tumma / Järjestelmä Asetuksissa, laitteella `cookbook:theme` (`src/state/preferences.ts`, `src/views/theme.ts`), manifestin ja `theme-color`-värit (VR-25)
- [x] Alavalikko Koti, Reseptit, Asetukset ja kelluva +-painike (VR-20); osoitteet `#/` (Koti) ja `#/reseptit`, paluu ja Peruuta lähtövälilehteen, vierityskohta muistetaan (`src/main.ts`, `src/router.ts`)
- [x] Koti (VR-21, `src/views/home.ts`): hakukenttä avaa Reseptit näppäimistöineen, 3 viimeksi katsottua (laitteella `cookbook:recent`) ja 3 uusinta, ilmoitukset ja vedä alas päivittääksesi
- [x] Kortit ja kuvaton ruutu (VR-03, `src/views/cards.ts`, `src/core/card.ts`): ruudukko oletuksena, lista valittavissa (`cookbook:view`), nimi, annokset, 2 tagia ja "+N", alkukirjain serif-kirjaimin; pikkukuvat laiskasti näkymäkohtaisella lataajalla
- [x] Reseptit-välilehti ja suodatinarkki (A6, `src/views/list.ts`, `src/core/list-filter.ts`): hakukenttä ja suodatinpainike merkkeineen, arkissa järjestys ja tagit määrineen (valittu tagi jää paikalleen), "Näytä N reseptiä", valitut tagit listan yläpuolella, Tyhjennä
- [x] Reseptinäkymä (VR-05–VR-07, `src/views/recipe-view.ts`): kuva reunasta reunaan paluu- ja muokkauspainikkeineen, annosvalitsin, ainesten määrät omassa sarakkeessaan (puhdas funktio `scaleIngredientParts`), numeroidut vaiheet; Asetukset ryhmiteltynä, lomake ja kirjautuminen uusilla väreillä
- [x] EV-02 mitataan ensimmäiseen reseptinäkymään (Koti), EV-03:n mittaus piirtää ruudukkokortit; versio 0.6.0
- [x] **T:** typecheck, 392/392 testiä (katselmoinnin jälkeen 394/394) ja build 19.12.2026, CSP ennallaan. Uusien testien kyky kaatua varmistettu 11 tilapäisellä rikkomisella (määräsarake: vieras tallennettu rivi, osat yhdessä, skaalattu määrä; +N, alkukirjain, vaalea oletus, viimeksi katsotut ilman toistoa ja rajattuna, valitut tagit arkissa, merkki laskee järjestyksen, Reseptit-reitti). Yksi rikkominen paljasti tarpeettoman haaran, joka poistettiin. Katselmoinnin jälkeen lisätty sanarajan testi kaatuu ilman korjausta
- [x] **T** (selain): näkymät piirretty tilapäisellä esikatselusivulla keksityillä resepteillä (Edge, 390 × 844 px, vaalea ja tumma: Koti, Reseptit ruudukkona ja listana, suodatinarkki, resepti kuvalla ja ilman, Asetukset, lomake, kirjautuminen) ja Reseptit-välilehden tapahtumat tarkistettu automaattisesti samalla sivulla (16/16: haku, Tyhjennä, näkymän valinta ja muistaminen, arkin avaus, tagin valinta ja poisto, merkki, A–Ö, sulkeminen ulkopuolelta). Esikatselusivu poistettu. Ei ajettu oikeaa Supabasea vasten (kirjautuminen, alavalikon reititys, Koti oikeilla tiedoilla)
- [x] Päätös 0009 (ehdotettu): V6:n toteutustarkennukset; päätökseen 0006 merkintä muuttuneista kohdista 1 ja 5. `docs/DEVELOPMENT.md`: V6:n hyväksymistesti (9 kohtaa)
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä) ja havainnot käsitelty. Vedä alas -päivitys ei käynnisty, kun suodatinarkki tai kysymys on auki. "Päivitetään…" ei jää reseptiin, lomakkeeseen eikä Asetuksiin. Määräsarake näyttää rivin kokonaisena, jos tallennetun rivin aines on vain sanan loppu. Reseptit-välilehden piirto ajastetaan EV-02:ta varten. Testiohjeeseen lisättiin tilapalkin tarkistus. EV-02: raja koskee erikseen Kodin näkymistä ja Reseptit-välilehden piirtoa (käyttäjä hyväksyi 19.12.2026, EV-02 päivitetty). Tarkistettava iPhonella: Kodin hakukenttä avaa näppäimistön, safe-area-reunat, arkin taustan vieritys, `subgrid`, `theme-color` ja vaalean välähdys
- [x] Julkaisu (0.6.0) käyttäjän luvalla 19.12.2026, ennen V5:n testejä (käyttäjän valinta, poikkeama B5:n järjestykseen: V5:n testit tehdään myöhemmin, ja mahdollisen vian syy voi silloin olla kummassakin vaiheessa)
- [ ] **Hyväksymiskriteeri (i):** `docs/DEVELOPMENT.md`, "V6:n hyväksymistesti" (uudet näkymät vaaleana ja tummana, teemavalinta säilyy sulkemisen yli, HS-01–HS-09 lyhyesti, EV-02 ja EV-03 rajojen alla). Ei tehty kokonaan: käyttäjä on käyttänyt versiota 0.6.0 iPhonella ja hyväksyi sen sellaisenaan 19.12.2026 ("tarpeeksi ok"), mutta kohtia ei raportoitu erikseen. **Poikkeama:** V6 hyväksyttiin ilman täyttä **i**-testiä. Tarkistamatta iPhonella: Kodin hakukenttä avaa näppäimistön, safe-area-reunat, arkin taustan vieritys, `subgrid`, `theme-color` ja tilapalkki, vaalean välähdys tummalla teemalla, EV-02:n ja EV-03:n arvot. Jos näissä ilmenee vika, se korjataan erikseen
- [x] Päätös 0009 hyväksytty 19.12.2026
- [x] Käyttäjän hyväksyntä 19.12.2026 (versio 0.6.0, ilman täyttä iPhone-testiä)

### V7 Lomake

- [x] Kiinteä yläpalkki (VR-08): Peruuta, otsikko ja Tallenna pysyvät ylhäällä vieritettäessä (`position: sticky`, tilapalkin alle); alareunan Tallenna poistettu, tallennusvirhe palkin alla (`index.html`, `src/app.css`, `src/views/edit.ts`)
- [x] Ainesrivit (VR-09, VR-10): yksi kenttä riviä kohden, tyhjä rivi aina viimeisenä, Enter jakaa rivin kursorin kohdalta, askelpalautin rivin alussa yhdistää ylempään, usean rivin liittäminen jakaa riveiksi, ×-painike, tulkittu määrä merkkinä oikeassa reunassa, väliotsikot lihavoituina (`src/views/edit-ingredients.ts`). V2:n esikatselulista poistettu
- [x] Rivien puhtaat funktiot (`src/core/ingredient-rows.ts`): teksti ↔ rivit, liittämisen jako ja rivin merkki (**T**, 22 testiä, joista 4 ominaisuustestiä: rivit jäsentyvät samoiksi kuin teksti, liittäminen riveihin = liittäminen tekstialueeseen). Luonnoksen muoto ennallaan, joten V2–V6:n luonnokset aukeavat
- [x] Kuva-alue ylimpänä (VR-12, VR-13): "Lisää kuva" -alue, kuvallisella 4:3-rajattu kuva sekä Vaihda ja Poista (`src/views/edit-image.ts`)
- [x] Versio 0.7.0
- [x] **T:** typecheck, 416/416 testiä ja build 19.12.2026, CSP ennallaan. Testien kyky kaatua varmistettu 3 tilapäisellä rikkomisella (tyhjät rivit liitettäessä, väliotsikon merkki, rivien trimmaus)
- [x] **T** (selain): tilapäinen esikatselusivu oikealla lomakekoodilla, keksityillä resepteillä ja korvikerajapinnalla (Edge, 390 × 844 px, poistettu). 48/48 automaattista tarkistusta: rivi tulee itsestään, merkit, Enter (väliin, keskeltä jako, tyhjällä rivillä ei lisää), askelpalautin, liittäminen (myös valinnan päälle) ja yhden rivin liittäminen, poisto, rivien nimet, rivit 48 px korkeita myös pitkällä rivillä, palkki ja Tallenna näkyvissä vieritettäessä, nimen virhe, tallennus lukitsee kentät ja tallentaa rivit ryhmineen, luonnos joka muutoksella ja poistuu tallennuksen jälkeen, avaaminen ei luo luonnosta, palautus alkuperäiseksi poistaa luonnoksen, luonnos ja V6:n tekstialueen luonnos palautuvat riveiksi. Kyky kaatua: 3 tilapäistä rikkomista (ei uutta riviä, liittämistä ei jaeta, palkki ei kiinteä) jäivät kiinni. Ruutukaappaukset vaaleana ja tummana (uusi, täytetty, vieritetty, kuvallinen muokkaus, lomakkeen alaosa); väliotsikkorivin ×-painikkeen paikka korjattiin niiden perusteella. Ei ajettu oikeaa Supabasea vasten, eikä Safarissa (näppäimistö, liittäminen iOS:n valikosta)
- [x] Päätös 0010 (ehdotettu); `docs/DEVELOPMENT.md`: V7:n hyväksymistesti (12 kohtaa)
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä eikä tärkeitä) ja havainnot käsitelty: kentän vieritysvara lasketaan tilapalkin korkeudesta (Dynamic Island), VoiceOver lukee rivin merkin ja väliotsikon kuvauksena ja ohjeen ryhmän kuvauksena, ylimääräiset tyhjät loppurivit poistuvat, Enter valinnan kanssa poistaa valinnan myös silloin, kun alla on tyhjä rivi, IME:n päättävä Enter (keyCode 229) ohitetaan, riveiltä automaattinen korjaus pois, testiohjeen kohdan 3 järjestys korjattu. Kirjattu päätökseen 0010 ilman muutosta: ohjelmalliset rivimuutokset eivät kumoudu, eikä kohdistus siirry ×-poiston jälkeen. **T** korjausten jälkeen: 416/416, build, CSP ennallaan; uudelleen tehty tilapäinen esikatselusivu (poistettu) 35/35, ja kahden uuden korjauksen tarkistukset kaatuvat ilman korjausta (Enter valinnalla, tyhjien karsinta). Selaintarkistukset tehtiin käsin ajettavalla tilapäisellä sivulla, eivät ole pysyviä automaattitestejä; pysyvät testit kattavat puhtaat funktiot
- [x] Julkaisu (0.7.0): commit `4dd6617` käyttäjän luvalla, Actions-ajo onnistui 19.12.2026, julkaistu `sw.js` näyttää version 0.7.0
- [x] iPhone-testi 0.7.0 (käyttäjä 19.12.2026): kaikki toimi, paitsi kohta 2: Tallenna ei näy näppäimistön ollessa auki, ei edes vierittämällä (päätöksen 0010 tunnettu riski toteutui)
- [x] Korjaus 0.7.1: palkki siirtyy näkyvän alueen yläreunaan `visualViewport.offsetTop`-arvon verran (`src/views/bar-follow.ts`, kytkentä `src/main.ts`), päätös 0010 ja testin kohta 2 päivitetty. **T:** tyyppitarkistus, 424/424 testiä (8 uutta; kaksi mutaatiota kaatoi testin: scroll-kuuntelija pois, sulkeminen ei palauta palkkia), koonti OK, esikatselu käynnistyy kirjautumisnäkymään Edgessä. Näppäimistöä ei voi jäljitellä tietokoneella, joten itse korjaus on testaamatta iPhonella. Ei uutta katselmointia (pieni, ei tietoturvaa koskeva korjaus).
- [x] iPhone-testi 0.7.1 (käyttäjä 19.12.2026): palkki hyppii vierittäessä epämääräisesti. iOS 27.3:n `interactive-widget` ei käy, koska toisessa puhelimessa on vanhempi iOS. Käyttäjän päätös: palautetaan 0.7.0:n palkki, joka saa olla piilossa kirjoituksen ajan. VR-08 tarkennettu (käyttäjä hyväksyi), päätös 0010 ja testin kohta 2 päivitetty
- [x] Palautus 0.7.2: `src/views/bar-follow.ts` ja testit poistettu, `src/main.ts` ja `index.html` palautettu commitin `4dd6617` mukaisiksi (koodissa ero 0.7.0:aan vain versionumero). **T:** typecheck ja build, 416/416 testiä
- [x] Julkaisu (0.7.2): käyttäjän luvalla 19.12.2026
- [x] Julkaisu (0.7.1): commit `26367bf` käyttäjän luvalla, Actions-ajo onnistui 19.12.2026, julkaistu `sw.js` näyttää version 0.7.1
- [x] **Hyväksymiskriteeri (i):** `docs/DEVELOPMENT.md`, "V7:n hyväksymistesti": lisäys ja muokkaus, liittäminen, luonnoksen säilyminen (VR-16), ainesrivi yhden rivin korkuinen. Täyttyy (käyttäjä 19.12.2026, 0.7.0); kohta 2 hyväksytty tarkennetun VR-08:n mukaisena
- [x] Päätös 0010 hyväksytty 19.12.2026
- [x] Käyttäjän hyväksyntä 19.12.2026 (versio 0.7.2)

### V8 Valmistusaika ja kategoriat

- [x] Ajan yläraja vahvistettu: 7 vrk eli 10080 min (käyttäjän valinta 19.12.2026, luonnoksessa 1440 min); kategorioiden tunnisteet luonnoksen mukaiset
- [x] SQL `supabase/migrations/004_time_and_category.sql`: `total_minutes` (1–10080) ja `category` (8 tunnistetta), molemmat valinnaisia; oikeudet ja RLS ennallaan (001:n taulutason oikeudet koskevat uusia sarakkeita)
- [x] Ajan tulkinta ja näyttö puhtaina funktioina (`src/core/cook-time.ts`): "45 min", "1 h 30 min", "1h30", "1,5 h", "1:30", "2 vrk", "90"; väli ja rajojen ulkopuoliset hylätään ilmoituksella; näyttö "1 h 30 min", "2 vrk"
- [x] Kategoriat JSON-luettelona (`src/core/categories.json`, `src/core/categories.ts`); testi pitää tunnisteet samoina kuin SQL 004:ssä, ja toinen testi aikarajan
- [x] Tietomalli (`src/core/recipe.ts`): `totalMinutes` ja `category` riviin, lomakkeeseen ja tallennukseen; kelpaamaton arvo luetaan tyhjäksi. Luonnokset: V7:n luonnokset avautuvat tyhjin uusin kentin (`src/state/drafts.ts`)
- [x] Lomake: Annokset ja Valmistusaika rinnakkain, Kategoria-valikko (`index.html`, `src/views/edit.ts`), ajan virhe kentän alla
- [x] Kortit ja reseptinäkymä: kello ja aika ennen annosmäärää, kuvattoman ruudun kategorian nimi ja sävy (6 sävyä, lisukkeet ja juomat yhteisellä sävyllä), reseptissä "Keitot · tagit" ja aika annosvalitsimen vieressä (`src/views/cards.ts`, `src/views/recipe-view.ts`, `src/app.css`, `src/base.css`)
- [x] Reseptit-välilehti (HS-10): kategoriarivi Kaikki + 8, yksi kerrallaan, toimii haun ja tagien kanssa, säilyy kuten haku; Tyhjennä poistaa myös kategorian; merkki ei laske kategoriaa (`src/core/list-filter.ts`, `src/core/search.ts`, `src/views/list.ts`)
- [x] Varmuuskopion muoto 2 (`src/core/backup.ts`): aika ja kategoria mukana, muoto 1 luetaan edelleen
- [x] Versio 0.8.0
- [x] **T:** typecheck, 499/499 testiä (83 uutta, joista 4 ominaisuustestiä: tulos aina rajoissa tai hylätty, näytetty aika tulkitaan takaisin samaksi, välilyönnit) ja build 19.12.2026, CSP ennallaan. Testien kyky kaatua varmistettu 6 tilapäisellä rikkomisella (kategoriasuodatus, Tyhjennä ja kategoria, kategorian tarkistus rivillä, yksikötön luku, muodon 1 luku, vanha luonnos)
- [x] **T** (selain): tilapäinen esikatselusivu oikeilla näkymillä, keksityillä resepteillä ja korvikerajapinnalla (Edge DevTools-protokollalla 390 × 844 mobiilina, poistettu). 52/52 automaattista tarkistusta: kategoriarivi ja järjestys, valinta ja uudelleenvalinta, haku + kategoria, tagi + kategoria, Tyhjennä, rivin vierityskohta säilyy kirjoitettaessa, ei sivuttaisvuotoa, kortin aika ja kello, ruudun nimi ja sävyt, lista, reseptinäkymän rivi ja aika, lomakkeen kentät, luonnos, välin hylkäys, kenttien lukitus tallennettaessa, tallennettu aika ja kategoria, uusi resepti ilman niitä, V7:n luonnos ja tuntematon kategoria. Kyky kaatua: 3 tilapäistä rikkomista jäivät kiinni. Ruutukaappaukset vaaleana ja tummana (ruudukko, lista, valittu kategoria, resepti kuvatta, lomake, ajan virhe); reseptinäkymän ison ruudun kategorian nimi jäi paluupainikkeen alle, joten se piilotettiin siitä (nimi on otsikon alla). Ei ajettu oikeaa Supabasea vasten eikä Safarissa
- [x] Päätös 0011; `docs/DEVELOPMENT.md`: SQL 004 asetuksiin, V8:n hyväksymistesti (10 kohtaa), varmuuskopion muoto 2; B3 päivitetty
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä eikä tärkeitä) ja havainnot käsitelty: väli tunnistetaan myös yksikön jälkeen (`30 min – 40 min`, `1h-2h`); `1 h 75 min`, `1 vrk 24 h` ja `1,5 h 30` hylätään; kuvattoman ruudun alkukirjain piilotettu ruudunlukijalta; lomakkeen kaksi saraketta `minmax(0, 1fr)`; päätökseen 0011 kirjattu, että uusi kategoria otetaan käyttöön vasta molempien puhelinten päivityksen jälkeen; ohjeeseen SQL 004:n uudelleenajon virhe ja skeemavälimuistin päivitys. **T** korjausten jälkeen: typecheck, build, 508/508 testiä; 9 uutta ajan tulkinnan testiä, joista 7 kaatuu ilman korjausta. Alkukirjaimen ja sarakkeiden muutosta ei tarkistettu selaimessa (esikatselusivu jo poistettu); ne ovat yhden rivin muutoksia
- [x] **Käyttäjä:** SQL 004 ajettu SQL-editorissa ennen julkaisua 19.12.2026; tarkistuskysely palautti 2 riviä (`total_minutes`, `category`)
- [x] Julkaisu (0.8.0): commit `2539507` käyttäjän luvalla, Actions-ajo onnistui 19.12.2026, julkaistu `sw.js` näyttää version 0.8.0
- [x] iPhone-testi 0.8.0 (käyttäjä 19.12.2026): pääkohdat toimivat. Toiveet: Enter aikakentässä sulkee näppäimistön (yläpalkki näkyviin), ja kappalemäärät skaalautuvat ¼:n tarkkuudella (1 kpl neljälle → ¾ kpl kolmelle; ennen pyöristyi 1 kpl:ksi)
- [x] Korjaus 0.8.1: aikakentän Enter (näppäimistön Valmis) sulkee näppäimistön eikä tallenna (`src/views/edit.ts`, `index.html`); kappalemäärät pyöristetään lähimpään ¼:aan kuten lusikkamitat (`src/core/scale.ts`), A5 muutettu käyttäjän pyynnöstä (taulukko, pienin askel, esimerkit "1 kpl sipulia 4 → 1 = ¼ kpl" ja "4 → 3 = ¾ kpl"), päätökseen 0003 merkintä. **T:** typecheck, build, 511/511 testiä; uusi "0,75 kpl → ¾" -testi korvaa vanhan "→ 1" -testin, joten se kaatuu vanhalla säännöllä. Enter-käsittelyä ei testattu selaimessa (näppäimistö on tarkistettava iPhonella). Testiohjeeseen kohdat 11–12
- [x] Julkaisu (0.8.1): commit `deb3873` käyttäjän luvalla, Actions-ajo onnistui 19.12.2026, julkaistu `sw.js` näyttää version 0.8.1
- [x] **Hyväksymiskriteeri (i):** `docs/DEVELOPMENT.md`, "V8:n hyväksymistesti": aika ja kategoria tallentuvat ja näkyvät molemmille, kategoriasuodatus toimii, varmuuskopion vienti ja palautus onnistuvat. Täyttyy (käyttäjä 19.12.2026): kohtien 1–10 pääkohdat toimivat 0.8.0:lla (yksittäisiä kohtia ei raportoitu erikseen), kohdat 11–12 toimivat 0.8.1:llä
- [x] Päätös 0011 hyväksytty 19.12.2026
- [x] Käyttäjän hyväksyntä 19.12.2026 (versio 0.8.1)

### V9 Suosikit

- [x] SQL `supabase/migrations/005_favorites.sql`: taulu `favorites (user_id, recipe_id, created_at)`, sääntö `favorites_own` (jäsen ja oma rivi, `using` ja `with check`), oikeudet vain `select`, `insert`, `delete` roolille `authenticated`, ei mitään roolille `anon`; poistettu resepti poistaa suosikit (`on delete cascade`)
- [x] Rajapinta (`src/backend/favorites.ts`): sovellus lähettää vain `recipe_id`:n eikä koskaan nimeä käyttäjää; jo olemassa oleva (23505) ja jo poistettu luetaan onnistumisiksi, poistettu resepti (23503) omalla ilmoituksellaan
- [x] Tila (`src/state/store.ts`): suosikit ladataan reseptien kanssa; napautus näkyy heti, saman reseptin napautukset tallennetaan jonossa (viimeinen voimaan), virhe palauttaa sydämen; taustalataus ei kumoa tallennusta; uloskirjautuminen tyhjentää
- [x] Sydän korteissa (ruudukko: kuvan kulmassa, lista: rivin lopussa) ja reseptinäkymän kuvan päällä; vaihtopainike `aria-pressed`, nimi "Suosikki: <nimi>"; linkin vieressä, ei sisällä; kohdistus säilyy uudelleenpiirrossa (`src/views/cards.ts`, `src/views/recipe-view.ts`)
- [x] Suosikit-välilehti `#/suosikit` alavalikossa kolmantena (`src/views/favorites-view.ts`, `index.html`, `src/main.ts`): ruudukko A–Ö (`src/core/favorites.ts`), johdanto ja tyhjän tilan ohje, paluu ja vierityskohta, vedä alas; Koti: Suosikkisi ensimmäisenä vaakarivinä ja Kaikki-linkki (`src/views/home.ts`)
- [x] Tallennusvirheen ilmoitus ruudun alareunassa 6 s (`src/views/toast.ts`)
- [x] Varmuuskopion muoto 3: `exported_by` ja viejän suosikit; palautus antaa sydämen vain viejälle itselleen (tunniste tai sama näyttönimi, ei koskaan oletuksena palauttajalle) ja vain palautettaville resepteille; suosikin virhe ei keskeytä; muodot 1–2 luetaan (`src/core/backup.ts`, `src/backend/backup.ts`, `src/views/backup-view.ts`)
- [x] `tools/access-check.sh`: jäsen ei näe, lisää toisen nimiin, muuta eikä poista toisen suosikkeja; kirjautumaton ja testitunnus eivät saa suosikkeja; valinnainen toisen jäsenen kirjautuminen todentaa, että toisella on suosikkeja ja ne ovat ennallaan
- [x] Versio 0.9.0
- [x] **T:** typecheck, 542/542 testiä (31 uutta) ja build 19.12.2026, CSP ennallaan. Testien kyky kaatua varmistettu 8 tilapäisellä rikkomisella (latauksen ja tallennuksen kilpa, jono, virheen palautus, 23505, omistajan oletus, vain palautettavien reseptien suosikit, tiedoston suosikkisuodatus, A–Ö); yksi rikkominen jäi aluksi kiinni jäämättä (päällekkäinen suodatus), ja testiin lisättiin suunnitelman tarkistus
- [x] **T** (selain): tilapäinen esikatselusivu oikealla `main.ts`:llä ja muistissa toimivalla valepalvelimella (Edge headless, 390 × 844 mobiilina, poistettu). 23/23 (katselmoinnin jälkeen 25/25) automaattista tarkistusta: alavalikko, Kodin suosikit omat ja A–Ö karusellina, Kaikki-linkki, sydämet ja niiden tila, sydän linkin vieressä, ei sivuttaisvuotoa, napautus näkyy heti ja tallentuu, kohdistus säilyy, listarivin sydän, Suosikit-välilehti ja kortin poistuminen, reseptinäkymän sydän ja paluu Suosikkeihin, virhe palauttaa sydämen ja näyttää ilmoituksen, kaksi nopeaa napautusta, tyhjä tila, ei pyyntöjä sivun ulkopuolelle. Kyky kaatua: 2 tilapäistä rikkomista (kohdistuksen säilytys pois, sydän linkin sisään) jäivät kiinni. Ruutukaappaukset vaaleana ja tummana (Koti, Reseptit ruudukkona ja listana, Suosikit, tyhjä, resepti, ilmoitus). Ei ajettu oikeaa Supabasea vasten (SQL 005, RLS) eikä Safarissa
- [x] Päätös 0012 (ehdotettu); `docs/DEVELOPMENT.md`: SQL 005 asetuksiin, V9:n hyväksymistesti (13 kohtaa), varmuuskopion muoto 3, skriptin kuvaus; B3, päätös 0011 (kohta 10) ja README päivitetty
- [x] code-reviewer-katselmointi tehty (Hyväksytty huomautuksin, ei kriittisiä eikä tärkeitä) ja havainnot käsitelty: skriptin poistoyritys rajattu yhteen reseptiin (toisen suosikkiin, jos hän kirjautui), ja ilman toista jäsentä huomautus koskee myös poistoa; riskit ohjeeseen; kohdistus siirtyy poistuneen kortin paikalle tulleeseen sydämeen (Suosikit, Kodin suosikkirivi); päätöksen 0012 ja yhden testin sanamuoto korjattu. **T** korjausten jälkeen: typecheck, 542/542, selaintarkistus 25/25 (2 uutta kohdistustarkistusta kaatuvat ilman korjausta). Avoinna käyttäjälle: VR-24:n tulkinta (varmuuskopiossa vain sen tekijän suosikit, koska kukin näkee vain omansa), hyväksytään päätöksen 0012 yhteydessä
- [x] **Käyttäjä:** SQL 005 ajettu SQL-editorissa ennen julkaisua 19.12.2026 (käyttäjän ilmoitus; tarkistuskyselyn arvoja ei raportoitu erikseen)
- [x] Julkaisu (0.9.0): commit `ead9e34` käyttäjän luvalla, Actions-ajo onnistui 19.12.2026, julkaistu `sw.js` näyttää version 0.9.0
- [x] iPhone-testi 0.9.0 (käyttäjä 19.12.2026): "kaikki vaikutti toimivan" (kohtia ei raportoitu erikseen). Toive: vedä alas -päivitys on herkkä ja alkaa, kun kategorioita vierittää sivuttain (havaittu jo aiemmin)
- [x] Korjaus 0.9.1: vedä alas -päivityksen suuntalukko (`src/core/pull-gesture.ts`, `src/views/list.ts`): suunta päätetään ensimmäisistä 10 px:stä, sivuttainen tai ylöspäin alkava kosketus ei päivitä, sivun vieritys keskeyttää; raja 70 px ennallaan. Päätökseen 0012 lisäys, testiohjeeseen kohta 14. **T:** 10 uutta testiä (joista 1 ominaisuustesti); 2 tilapäistä rikkomista (suuntalukko pois, päätösetäisyys pois) jäivät kiinni. Kosketusta ei testattu selaimessa; tarkistettava iPhonella
- [x] **Hyväksymiskriteeri (i):** `docs/DEVELOPMENT.md`, "V9:n hyväksymistesti": kummankin suosikit näkyvät vain hänelle ja säilyvät sovelluksen sulkemisen yli (käyttäjän iPhone-raportti 19.12.2026), ja tarkistusskripti vahvistaa, ettei toisen suosikkeja näy: käyttäjä ajoi `tools/access-check.sh`:n oikeaa Supabasea vasten 19.12.2026 kahdesti. Ajossa, jossa toinen jäsen kirjautui itse, toisella oli 4 suosikkia, jäsen ei nähnyt, lisännyt, muuttanut eikä poistanut niitä, ja niitä oli lopuksi yhä 4 (17 × OK, testitunnuksen kirjautuminen epäonnistui salasanan näkymättömään merkkiin). Seuraavassa ajossa kaikki 21 tarkistusta OK, myös testitunnus ei näe eikä lisää suosikkeja, reseptejä, jäsenluetteloa eikä kuvia
- [x] Tarkistusskriptin parannukset ajon perusteella (käyttäjän palaute: ohjeet epäselvät): kysymykset kertovat, mikä testitunnus on ja ettei salasana näy; kirjautumisvirheestä näytetään Supabasen syy (`invalid_credentials`, `email_not_confirmed`, `bad_json`); salasana kysytään uudelleen, jos siihen tuli ohjausmerkki (nuolinäppäin, askelpalautin) tai virheellistä UTF-8:aa. **T:** valekomennolla curlin tilalla ja syötteillä, joissa nuolinäppäin, askelpalautin ja väärän merkistön ä (kysytään uudelleen); oikea ä, lainausmerkki ja välilyönti kelpaavat. Testiohjeeseen huomautus väärästä kansiosta ja V9:n kohtaan 12 testitunnuksen luonti. Oikeaa Supabasea vasten ajettu ennen salasanan tarkistusta ja virhekoodin näyttöä; muutokset eivät koske itse tarkistuksia
- [x] code-reviewer-katselmointi 0.9.1:stä ja skriptin muutoksista (Hyväksytty huomautuksin, ei kriittisiä eikä tärkeitä; salasana ei vuoda komentoriville, tulosteeseen eikä ympäristöön). Korjattu: salasanan reunojen välilyönnit säilyvät (`IFS=`), tyhjä salasana kysytään uudelleen, syötteen loppuminen ei jätä silmukkaan; "Päivitetään…" ei katoa, jos vetää alas kesken päivityksen (tilalippu tekstivertailun tilalla). **T:** skriptin syötetestit (tyhjä, välilyönnit, ohjausmerkki, syötteen loppu, ä); 552/552 testiä, typecheck ja build. Päivitysilmoituksen korjausta ei ole testattu kosketuksella (ei DOM-testiä); iPhonella kohdassa 14. Ei korjattu: ominaisuustestin `atTop` on aina tosi (vierityksen keskeytys katettu yksikkötestillä)
- [x] Päätös 0012 hyväksytty 19.12.2026, myös VR-24:n tulkinta
- [x] **i** 0.9.1, kohta 14 (vedä alas vain pystysuunnassa): käyttäjän raportti 20.12.2026 "vaikuttaa ihan ok:lta" (alakohtia ei raportoitu erikseen)
- [x] Käyttäjän hyväksyntä 20.12.2026

### V10 Tagit

Käyttäjän pyyntö 21.12.2026: tagien määrät haun mukaan ("ei hakua: pasta 24 → haku spaghetti: pasta 5") ja tagin poisto kokonaan, ei helposti vahingossa eikä tilaa vieden. Valinnat: tagit, joiden luku on 0, jäävät näkyviin (toteutettu himmennettyinä, ei valittavissa) ja poisto suodatinarkin Muokkaa-tilasta. Päätös 0013.

- [x] Määrät näkyvistä resepteistä (HS-08): `tagChoices(all, shown, selected)` antaa jokaiselle tagille luvun osumista ja kokonaismäärän; järjestys kaikkien reseptien käyttömäärän mukaan; `canSelect`: nollatagia ei voi valita, valitun voi aina poistaa (`src/core/list-filter.ts`)
- [x] Muokkaa-tila suodatinarkissa (VR-17, `src/views/list.ts`, `index.html`, `src/app.css`): Muokkaa/Valmis otsikon rivillä, ohje, punareunaiset tagit ×:llä ja kokonaismäärillä, kysymys "Poistetaanko tagi ”x” N reseptistä? …" (Poista tagi / Peruuta), odotus poiston ajan, virhe arkissa, poistettu tagi pois suodattimista, tila päättyy arkin sulkeutuessa
- [x] SQL `supabase/migrations/006_remove_tag.sql`: `remove_tag(tag_name)` poistaa tagin kaikista resepteistä yhdessä transaktiossa ja palauttaa muuttuneet rivit; kutsujan oikeuksin (RLS), muu kuin jäsen → 42501, suoritusoikeus vain `authenticated`. Ei ajettu (ei Postgresia tietokoneella)
- [x] Rajapinta `removeTag` (`src/backend/recipes.ts`), muistiin yhdellä piirrolla `putAll` (`src/state/store.ts`), uloskirjautuminen kesken poiston ei vie vastausta muistiin (`src/main.ts`); hakumittaus laskee tagit kuten lista
- [x] `tools/access-check.sh`: jäsen voi kutsua poistoa (vertailu), kirjautumaton ja testitunnus eivät (42501; kirjautumattoman vastauksessa myös funktion nimi, eli SQL 006:n oikeuksien poisto on voimassa); kaikki tagilla, jota ei ole. **T** valekomennolla curlin tilalla: kunnossa 3 × OK, anonin oikeus jäänyt 1 × VIRHE, kaikki saavat kutsua 2 × VIRHE. Valekomento kuvaa oletettua Supabasen vastausta, ei oikeaa; oikeaa Supabasea vasten ajamatta
- [x] Versio 0.10.0
- [x] **T:** typecheck, 559/559 testiä (7 uutta) ja build 21.12.2026, CSP ennallaan. Testien kyky kaatua varmistettu 5 tilapäisellä rikkomisella (määrät kaikista, nollatagi valittavissa, valittu nollatagi ei poistettavissa, `putAll` piirtää monesti, väärä parametrin nimi), kaikki jäivät kiinni
- [x] **T** (selain): tilapäinen esikatselusivu oikealla Reseptit-näkymällä ja keksityillä resepteillä (Edge headless, 390 × 844 mobiilina, poistettu). 26/26 (katselmoinnin jälkeen 29/29) automaattista tarkistusta: luvut ilman hakua ja haulla, järjestys ei muutu, nollatagit himmennettyinä, valitun nollatagin poisto valinnoista, Muokkaa/Valmis ja ohje, kokonaismäärät myös haun aikana, kysymyksen teksti ja Peruuta, poisto resepteistä, valikosta ja suodattimesta, odotus poiston ajan, virheteksti, tila päättyy arkin sulkeutuessa, otsikkorivi ei kasva, ei sivuttaisvuotoa. Ruutukaappaukset vaaleana ja tummana. Ei ajettu oikeaa Supabasea vasten eikä Safarissa
- [x] Vaatimukset HS-08 ja VR-17 (käyttäjän pyyntö), päätös 0013 (ehdotettu), päätösten 0006 ja 0009 tilarivit, B3 ja B5 (kohta 11), README; `docs/DEVELOPMENT.md`: SQL 006 asetuksiin, skriptin kuvaus, V10:n hyväksymistesti (13 kohtaa)
- [x] code-reviewer-katselmointi (Hyväksytty huomautuksin, ei kriittisiä eikä tärkeitä) ja havainnot käsitelty: kirjautumattoman tarkistus vaatii funktion nimen vastauksessa; uloskirjautuminen kesken poiston ei jätä virhetekstiä seuraavalle; epäonnistuneen poiston jälkeen lista päivitetään (vastaus voi kadota poiston jälkeen); Muokkaa-painikkeesta pois kaksinkertainen tila (`aria-pressed`); kohdistus Valmis-painikkeeseen poiston jälkeen; HS-08:aan valitun tagin poisto valinnoista; päivityksen kilpatilanne kirjattu päätökseen 0013 (sama kuin tallennuksessa). **T** korjausten jälkeen: typecheck, 559/559, build, selaintarkistus 29/29; 2 uutta selaintarkistusta (uloskirjautuminen, kohdistus) kaatuvat ilman korjausta. Muokkaa-tilan logiikalla ei ole pysyvää testiä (vain tilapäinen selainsivu). Tarkistamatta: SQL 006 Supabasessa, kysymysikkunan pinoutuminen arkin päälle iOS:ssä, VoiceOver
- [x] **Käyttäjä:** SQL 006 ajettu SQL-editorissa ja tarkistuskysely tarkistettu 21.12.2026 (käyttäjän ilmoitus: 1 rivi, false, false, true)
- [x] Julkaisu (0.10.0): commit `1768b65` käyttäjän luvalla, Actions-ajo onnistui 21.12.2026, julkaistu `sw.js` näyttää version 0.10.0
- [x] **i** 0.10.0: käyttäjän raportti 21.12.2026 "vaikutti ihan hyvältä puhelimilla" (testiohjeen kohtia 1–11 ja 13 ei raportoitu erikseen)
- [x] **Hyväksymiskriteeri (i):** `docs/DEVELOPMENT.md`, "V10:n hyväksymistesti": luvut muuttuvat haun mukaan ja poistettu tagi katoaa molempien puhelimista ilman muita muutoksia resepteihin (käyttäjän raportti yllä). Tarkistusskriptiä (kohta 12) käyttäjä ei aja (käyttäjän valinta 21.12.2026): kirjautumattoman ja testitunnuksen kielto on todennettu vain SQL-tarkistuskyselyllä (`anon_can` = false) ja valekomennolla, ei oikeaa rajapintaa vasten
- [x] Asetukset-kuvake hammasrattaaksi (käyttäjän pyyntö 21.12.2026): vanha kuvake (ympyrä ja säteet) muistutti aurinkoa; uusi on 8-hampainen ratas ja keskireikä samalla viivatyylillä (`index.html`, malli `design/mockup/index.html`). Versio 0.10.1. **T:** koonti ja 559/559; kuvake piirretty Edgessä 22 px:n ja 120 px:n koossa vanhan, sydämen ja kodin rinnalla. iPhonella näkemättä
- [x] Päätös 0013 hyväksytty 21.12.2026
- [x] Käyttäjän hyväksyntä 21.12.2026 (tarkistusskripti ajamatta käyttäjän valinnasta, poikkeama hyväksymiskriteeriin); 0.10.1:n julkaisu luvalla
- [x] Julkaisu (0.10.1): commit `f397b34` käyttäjän luvalla, Actions-ajo onnistui 21.12.2026, julkaistu `sw.js` näyttää version 0.10.1 ja sivulla on uusi hammasratas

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
| 19.12.2026 | Luonnos laitteelle joka muutoksella, ristiriita luonnoksen `updated_at`-arvolla, välillä poistettu resepti tallennetaan vahvistuksen jälkeen uutena, vain Tallenna-painike tallentaa | decisions/0004 |
| 19.12.2026 | Kuvat: reseptin tunniste puhelimessa, säilytetty kuva ei kirjoita sarakkeita, poistettavat polut luetaan juuri ennen tallennusta, Cache API -välimuisti ja `blob:`-kuvat, valittu kuva luonnoksessa | decisions/0005 |
| 19.12.2026 | Haku: tagivalikon määrät kaikista resepteistä (käyttäjän valinta), hakutila muistissa (ei laitteelle), Tyhjennä säilyttää järjestyksen, EV-03 mitataan sovelluksessa keksityillä resepteillä | decisions/0006 |
| 19.12.2026 | Varmuuskopio: palautus lisää vain puuttuvat (käyttäjän valinta), tekijät näyttönimellä, tallennus jakovalikolla; B6:n palautustesti iPhonella oikeassa projektissa ilman testiprojektia (käyttäjän valinta, poikkeama B6:een); EV-02 mitataan sovelluksessa SQL-testiresepteillä; hakumittaus säilyy | decisions/0007 |
| 19.12.2026 | Ulkoasu- ja navigaatiouudistus V6–V9: oma tyyli, vaalea oletus ja teemavalinta, alavalikko, Koti, kortit ja ruudukko, 8 pääkategoriaa (yksi/resepti), yksi valmistusaika, käyttäjäkohtaiset suosikit tietokantaan, yksiriviset ainesrivit | decisions/0008, UI_PROPOSAL |
| 19.12.2026 | V6: Koti `#/` ja Reseptit `#/reseptit`, paluu lähtövälilehteen, teema `light-dark()`-funktiolla, valittu tagi jää arkkiin, Kodissa 3 + 3 reseptiä, kuva rajattu 4:3, EV-02 mitataan Kotiin; EV-02:n raja erikseen Kodille ja Reseptit-välilehden piirrolle | decisions/0009, REQUIREMENTS EV-02 |
| 19.12.2026 | V6 hyväksytty ilman täyttä iPhone-testiä (käyttäjän valinta, poikkeama työskentelysääntöön 4: hyväksymiskriteeri **i** jäi tekemättä) | PROGRESS V6 |
| 19.12.2026 | V7: Tallenna yläpalkissa (sticky), Enter jakaa rivin ja askelpalautin yhdistää, merkki näyttää jäsennetyn muodon, ainekset luonnoksessa yhä tekstinä, kuva 4:3 lomakkeessa (hyväksytty 19.12.2026) | decisions/0010 |
| 19.12.2026 | Yläpalkki saa olla piilossa näppäimistön ollessa auki; `visualViewport`-siirto (0.7.1) hylätty hyppimisen vuoksi, VR-08 tarkennettu (käyttäjän päätös) | decisions/0010, REQUIREMENTS VR-08 |
| 19.12.2026 | A5: kappalemäärät pyöristetään ¼:aan (oli ½), käyttäjän pyyntö V8:n iPhone-testissä | REQUIREMENTS A5, decisions/0003 |
| 19.12.2026 | V9: suosikit näkyvät heti ja palautuvat virheessä, ilmoitus alareunassa, A–Ö, Kodissa kaikki suosikit, varmuuskopion muoto 3 (viejä ja hänen suosikkinsa; VR-24:n tulkinta: varmuuskopiossa sen tekijän suosikit), palautus vain viejälle ja vain palautettaville resepteille, skriptissä valinnainen toisen jäsenen tunnus (hyväksytty 19.12.2026); 0.9.1: vedä alas -päivityksen suuntalukko | decisions/0012 |
| 21.12.2026 | V10: tagien määrät näkyvistä resepteistä, järjestys kaikkien mukaan, nollatagit himmennettyinä eikä valittavissa (käyttäjän valinta: näkyvissä), poisto suodatinarkin Muokkaa-tilasta vahvistuksella (käyttäjän valinta), SQL-funktio yhdessä transaktiossa, muokkaustiedot päivittyvät; HS-08 ja VR-17 muutettu käyttäjän pyynnöstä | decisions/0013, REQUIREMENTS HS-08, VR-17 |
| 19.12.2026 | V8: valmistusajan yläraja 7 vrk (käyttäjän valinta), aikaväli hylätään, pelkkä luku on minuutteja, kategoriarivi Kaikki + 8, Tyhjennä poistaa myös kategorian, 6 sävyä 8 kategorialle, kelpaamaton arvo luetaan tyhjäksi, varmuuskopion muoto 2 lukee myös muodon 1, SQL 004 ennen julkaisua (hyväksytty 19.12.2026) | decisions/0011 |

## Seuraava askel

1. Käyttäjä, kun jaksaa: V5:n testit (`docs/DEVELOPMENT.md`, "V5:n hyväksymistesti eli B6:n lopputesti"). Ne tehdään versiolla 0.6.0 tai uudemmalla. Asetusten EV-02-rivit ovat V6:n muotoiset, ja muuten kohdat pätevät sellaisinaan.
2. Jos V6:n tarkistamattomissa kohdissa (ks. V6:n hyväksymiskriteeri) huomataan vika käytössä, se kirjataan ja korjataan.

V10:n rakenne: määrät ja kysymys `src/core/list-filter.ts`, arkki ja Muokkaa-tila `src/views/list.ts`, SQL `supabase/migrations/006_remove_tag.sql`, rajapinta `removeTag` `src/backend/recipes.ts`, muisti `putAll` `src/state/store.ts`, tarkistus `tools/access-check.sh`.

V9:n rakenne: SQL `supabase/migrations/005_favorites.sql`, rajapinta `src/backend/favorites.ts`, tila `src/state/store.ts` (`toggleFavorite`), järjestys `src/core/favorites.ts`, sydän `src/views/cards.ts`, välilehti `src/views/favorites-view.ts`, ilmoitus `src/views/toast.ts`, varmuuskopio `src/core/backup.ts` ja `src/backend/backup.ts`, tarkistus `tools/access-check.sh`.

V8:n rakenne: aika `src/core/cook-time.ts`, kategoriat `src/core/categories.json` ja `src/core/categories.ts`, kategoriasuodatin `src/core/list-filter.ts` ja `src/views/list.ts`, SQL `supabase/migrations/004_time_and_category.sql`.

V7:n rakenne: lomake `src/views/edit.ts`, ainesrivit `src/views/edit-ingredients.ts` ja `src/core/ingredient-rows.ts`, kuva-alue `src/views/edit-image.ts`.

V6:n rakenne: teema `src/views/theme.ts`, laitteen valinnat `src/state/preferences.ts`, Koti `src/views/home.ts`, kortit `src/views/cards.ts` ja `src/core/card.ts`, Reseptit ja suodatinarkki `src/views/list.ts`, resepti `src/views/recipe-view.ts`, näkymien vaihto `src/main.ts`.

## Avoimet kysymykset


- **Rekisteröitymisen esto (TS-01):** rajapintatesti ei todista keksityllä osoitteella: Supabase hylkää testiosoitteet (`email_address_invalid`) ennen eston tarkistusta. Ratkesi 19.12.2026: tarkistusskripti sai testitunnuksen oikealla osoitteella vastauksen `signup_disabled`.
- **Käyttäjän luonti:** Supabasen ohje mainitsee vain kutsun; DEVELOPMENT.md olettaa valinnan "Create new user". Varmistuu, kun käyttäjä luo tilit.

## Huomiot myöhemmille vaiheille

- V2 (VR-15): `updated_at` säilytetään merkkijonona (mikrosekunnit); JS:n `Date` pyöristäisi ja ehto ei koskaan täsmäisi. B6:n "Ristiriita havaitaan" todentaa ketjun oikeaa Supabasea vasten.
- V5: tunniste luodaan V3:sta alkaen puhelimessa mutta jokaisella tallennusyrityksellä uudelleen, joten lisäyksen kaksoiskappaleriski (V2:n katselmointi) on ennallaan. Jos kaksoiskappaleita ilmenee, tunniste voidaan pitää samana koko lomakkeen ajan ja käsitellä pääavainvirhe tallennettuna.
- V5 (VR-18): koko varmuuskopio on puhelimen muistissa (noin 45 Mt 100 kuvallisella reseptillä). Satojen kuvallisten reseptien muistinkäyttöä ei ole testattu; tarvittaessa vienti jaetaan osiin (päätös 0007).

## Muutosloki

| Päivä | Muutos |
| --- | --- |
| 18.12.2026 | Suunnittelu valmis: vaatimukset, toteutussuunnitelma, CLAUDE.md, code-reviewer ja PROGRESS.md |
| 18.12.2026 | V0: sovelluspohja, kirjautumisnäkymä, SQL 001–003, DEVELOPMENT.md ja päätökset 0001–0002; katselmoitu |
| 19.12.2026 | V0: Supabase-projekti käyttöön, kirjautumaton pääsy estetty (42501), iPhone-testi läpi; V0 hyväksytty |
| 19.12.2026 | V1: jäsennys, skaalaus ja haku testeineen; päätös 0003; katselmoitu; V1 hyväksytty |
| 19.12.2026 | V2: lista, reseptinäkymä, lisäys ja muokkaus, luonnokset, ristiriitatarkistus, asetusnäkymä ja manuaalinen päivitys; päätös 0004; katselmoitu; iPhone-testi läpi; V2 hyväksytty ja käytössä (0.2.0) |
| 19.12.2026 | V3: kuvat (pakkaus, tallennusjärjestys, vaihto ja poisto, välimuisti, luonnoksen kuva); päätös 0005; katselmoitu; iPhone-testi läpi; V3 hyväksytty ja käytössä (0.3.0) |
| 19.12.2026 | V4: hakukenttä, tagivalikko, järjestys, hakutilan säilytys, EV-03:n mittaus sovelluksessa; päätös 0006 (ehdotettu); versio 0.4.0 |
| 19.12.2026 | V4: iPhone-testi läpi (12 kohtaa, EV-03 hitaimmillaan 44 ms); päätös 0006 hyväksytty; V4 hyväksytty ja käytössä (0.4.0) |
| 19.12.2026 | V5: varmuuskopion vienti ja palautus, näyttö päällä, EV-02:n mittaus, EV-06:n viimeistely, README, DEVELOPMENT.md ja B6:n lopputesti; päätös 0007 (ehdotettu); versio 0.5.0 |
| 19.12.2026 | V5 julkaistu (0.5.0), varmuuskopion teko ja palautus onnistuivat iPhonella; B6:n käyttöoikeustarkistukset skriptiksi |
| 19.12.2026 | Ulkoasu- ja navigaatiouudistus suunniteltu: ehdotus, malli, vaatimusmuutokset, vaiheet V6–V9 ja päätös 0008; käyttäjä hyväksyi |
| 19.12.2026 | V6: uudet värit ja fontit, teemavalinta, alavalikko, Koti, kortit ja ruudukko/lista, suodatinarkki, uusi reseptinäkymä; päätös 0009 (ehdotettu); versio 0.6.0 julkaistu ennen V5:n testejä (käyttäjän valinta) |
| 19.12.2026 | V6 hyväksytty ilman täyttä iPhone-testiä (käyttäjän valinta); päätös 0009 hyväksytty |
| 19.12.2026 | V7: kiinteä yläpalkki, ainesrivit (Enter, askelpalautin, liittäminen, merkki), kuva-alue ylhäällä; päätös 0010 (ehdotettu); versio 0.7.0 |
| 19.12.2026 | V7: yläpalkki seuraa näkyvää aluetta näppäimistön ollessa auki (iPhone-testin löydös); versio 0.7.1 |
| 19.12.2026 | V7: 0.7.1:n palkin siirto poistettu (hyppi iPhonella), palkki kuten 0.7.0:ssa, VR-08 tarkennettu; versio 0.7.2 |
| 19.12.2026 | V8: valmistusaika ja kategoriat (SQL 004, ajan tulkinta, lomake, kortit, resepti, kategoriasuodatin, varmuuskopion muoto 2); päätös 0011 (ehdotettu); versio 0.8.0, ei julkaistu |
| 19.12.2026 | V8 julkaistu (0.8.0, SQL 004 ajettu); iPhone-testin pääkohdat toimivat; 0.8.1: Enter aikakentässä sulkee näppäimistön, kappalemäärät ¼:n tarkkuudella (A5 muutettu) |
| 19.12.2026 | V8 hyväksytty (0.8.1); päätös 0011 hyväksytty |
| 19.12.2026 | V9: suosikit (SQL 005, sydän korteissa ja reseptissä, Suosikit-välilehti, Kodin suosikit, varmuuskopion muoto 3, tarkistusskriptin laajennus); päätös 0012 (ehdotettu); versio 0.9.0, ei julkaistu |
| 19.12.2026 | V9 julkaistu (0.9.0, SQL 005 ajettu) |
| 19.12.2026 | V9: iPhone-testi 0.9.0 toimi; päätös 0012 hyväksytty; 0.9.1: vedä alas -päivityksen suuntalukko, ei julkaistu |
| 19.12.2026 | Tarkistusskripti ajettu oikeaa Supabasea vasten: kaikki OK (V9:n suosikit sekä B6:n TS-01–TS-03); skriptin kysymykset ja virheilmoitukset selkeämmiksi |
| 19.12.2026 | 0.9.1 julkaistu: commit `d9a269b`, Actions-ajo onnistui, julkaistu `sw.js` näyttää version 0.9.1 |
| 20.12.2026 | V9 hyväksytty (iPhone-testi 0.9.1 ok) |
| 21.12.2026 | V10: tagien määrät haun mukaan ja tagin poisto (SQL 006, Muokkaa-tila, tarkistusskriptin laajennus); päätös 0013 (ehdotettu); versio 0.10.0, ei julkaistu |
| 21.12.2026 | V10: SQL 006 ajettu (käyttäjä); julkaisu 0.10.0 käyttäjän luvalla |
| 21.12.2026 | V10: iPhonella toimii (käyttäjän raportti), tarkistusskripti ajamatta (käyttäjän valinta); 0.10.1: Asetukset-kuvake hammasrattaaksi, ei julkaistu |
| 21.12.2026 | V10 hyväksytty (tarkistusskripti ajamatta käyttäjän valinnasta); päätös 0013 hyväksytty; 0.10.1 julkaistaan |
| 21.12.2026 | README englanniksi esittelyksi (käyttäjän pyyntö) ja kuusi esittelykuvaa `docs/screenshots/` ja MIT-lisenssi (`LICENSE`, tekijä Viggum): oikea sovellus kehityspalvelimella Edgessä (390 × 844, mobiili), Supabase korvattu selaimessa valepalvelimella ja keksityillä resepteillä; ei sovelluskoodin muutoksia |
