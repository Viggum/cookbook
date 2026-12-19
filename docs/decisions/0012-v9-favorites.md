# 0012 V9:n toteutustarkennukset: suosikit ja varmuuskopion muoto 3

- Päivä: 2026-12-19
- Tila: Hyväksytty 2026-12-19 (myös VR-24:n tulkinta: varmuuskopiossa ovat sen tekijän suosikit)
- Vaihe: V9
- Vaatimukset: VR-18, VR-19, VR-20, VR-21, VR-24, TS-02, EV-06

## Tilanne

Päätös [0008](0008-ui-and-navigation.md) määrää käyttäjäkohtaiset suosikit tietokantaan (taulu `favorites`, RLS rajaa omiin riveihin), sydämen korteissa ja reseptissä, Suosikit-välilehden ja Kodin suosikit. B3:ssa on SQL 005:n luonnos. Päätöksessä [0011](0011-v8-time-and-category.md) (kohta 10) jätettiin V9:ään päätettäväksi, korotetaanko varmuuskopion muoto kolmoseen. Lisäksi piti ratkaista suosikkien järjestys, napautuksen tallennus ja virheet, se, kenelle varmuuskopion suosikit palautetaan, sekä tarkistusskriptin todistusvoima.

## Päätös

1. **Taulu ja oikeudet** (`supabase/migrations/005_favorites.sql`) B3:n luonnoksen mukaan: `favorites (user_id, recipe_id, created_at)`, pääavain `(user_id, recipe_id)`, `user_id` oletuksena `auth.uid()`. Sääntö `favorites_own` sallii rivin vain, jos käyttäjä on jäsen ja rivi on hänen omansa (sekä `using` että `with check`). Roolille `authenticated` annetaan vain `select`, `insert` ja `delete`. Suosikkia ei muuteta, joten `update`-oikeutta ei ole. Roolilla `anon` ei ole oikeuksia, kuten 001:ssä.
2. **Poistettu resepti poistaa suosikit** (`on delete cascade`). Viite-eheyden toiminnot eivät ole RLS:n alaisia, joten myös toisen jäsenen suosikkirivi poistuu. Kun käyttäjä poistetaan Supabasesta, hänen suosikkinsa poistuvat (`auth.users`, `on delete cascade`).
3. **Sovellus ei koskaan nimeä käyttäjää.** Se lähettää vain `recipe_id`:n ja lukee `select recipe_id` ilman käyttäjäsuodatinta. Rajauksen tekee tietokanta, ja `tools/access-check.sh` tarkistaa sen.
4. **Lataus:** suosikit ladataan samassa päivityksessä kuin reseptit ja nimet (VR-04). Jos lataus epäonnistuu, näkyy sama virhe kuin reseptien latauksessa (VR-19). Siksi SQL 005 ajetaan ennen version 0.9.0 julkaisua.
5. **Napautus näkyy heti**, ja tallennus tehdään taustalla. Jos tallennus epäonnistuu, sydän palaa siihen tilaan, joka tietokannassa on, ja ruudun alareunaan tulee 6 sekunnin ilmoitus "Suosikkia ei tallennettu. <syy>". Ilmoitus on yhteinen kaikille näkymille, koska sydäntä voi napauttaa missä tahansa.
    - Saman reseptin napautukset tallennetaan yksi kerrallaan, ja tallennuksen aikana tehty napautus tallennetaan sen jälkeen. Viimeinen napautus jää voimaan. Jos tallennuksen aikana tehdyt napautukset kumoavat toisensa, uutta pyyntöä ei lähetetä.
    - Jo olemassa oleva suosikki (lisätty toisella laitteella, Postgres 23505) ja jo poistettu luetaan onnistumisiksi.
    - Jos toinen käyttäjä on poistanut reseptin juuri ennen napautusta (Postgres 23503), ilmoitus kertoo sen.
    - Taustapäivitys ei kumoa tallennusta: jos lataus luki rivit ennen tallennusta tai tallennus on kesken, tallennettu tai valittu tila jää voimaan.
6. **Sydän** on vaihtopainike (`aria-pressed`). Sen nimi pysyy samana, kun se on painettuna. Korteissa nimi on "Suosikki: <reseptin nimi>" ja reseptinäkymässä "Suosikki". Kortti on linkki, joten sydän on linkin vieressä samassa listan rivissä, ei linkin sisällä. Ruudukkokortissa sydän on kuvan oikeassa yläkulmassa vaalealla pohjalla, listarivillä rivin lopussa ja reseptinäkymässä kuvan päällä muokkauspainikkeen vasemmalla puolella (malli). Kuvan päällä oleva valittu sydän on molemmissa teemoissa tummanpunainen (`#C4161C`, 6,0:1 valkoista vasten), koska pohja on aina vaalea. Kun kortit piirretään napautuksen jälkeen uudelleen, VoiceOverin ja näppäimistön kohdistus palaa samaan sydämeen. Jos kortti poistui (sydän poistettu Suosikeissa tai Kodin suosikkiriviltä), kohdistus siirtyy sydämeen, joka tuli sen paikalle, ja jos kortteja ei enää ole, kohdistus jää selaimen päätettäväksi.
7. **Järjestys A–Ö** Suosikit-välilehdellä ja Kodissa, samalla vertailulla kuin Reseptit-välilehden A–Ö. Lisäysjärjestys vaatisi `created_at`-sarakkeen lukemisen ja olisi vaikeampi selata.
8. **Suosikit-välilehti** on alavalikossa kolmantena (VR-20). Siinä ovat johdanto "Omat suosikkisi. Toinen käyttäjä näkee vain omansa." ja ruudukko (VR-24, malli), ei lista/ruudukko-valintaa. Tyhjänä: "Ei vielä suosikkeja. Napauta reseptin sydäntä." Sydämen poisto vie kortin heti pois. Välilehdellä toimivat vedä alas -päivitys ja vierityskohdan muistaminen, ja siltä avatun reseptin paluu palaa Suosikkeihin. Kelluvaa +-painiketta ei ole (malli).
9. **Koti:** "Suosikkisi" on hakukentän jälkeen ensimmäisenä osiona (VR-21) vaakasuunnassa vieritettävinä ruudukkokortteina ja Kaikki-linkillä Suosikit-välilehdelle. Osio näytetään vasta, kun suosikkeja on. Kaikki suosikit näytetään, koska määrälle ei ole sovittu rajaa ja pikkukuvat latautuvat vasta näkyviin tullessa (EV-05).
10. **Varmuuskopion muoto 3.** Tiedostossa ovat `exported_by` (viejän käyttäjätunniste) ja `favorites` (viejän suosikkireseptien tunnisteet tiedoston resepteistä). Tietokanta näyttää kullekin vain omat suosikit, joten varmuuskopiossa ovat viejän suosikit. Versio korotetaan, jotta vanha sovellus (0.8.x) ei hiljaa ohita suosikkeja vaan pyytää päivittämään. Muodot 1 ja 2 luetaan edelleen, eikä niissä ole suosikkeja.
11. **Palautus:**
    - Suosikit palautetaan vain viejälle itselleen: sama käyttäjätunniste tai uudessa projektissa ainoa jäsen, jolla on sama näyttönimi. Palauttajaan ei koskaan oleteta (toisin kuin reseptin tekijässä), jotta jäsen ei saa toisen suosikkeja. Jos tiedoston suosikit ovat toisen käyttäjän, tilarivi kertoo, ettei niitä palautettu.
    - Suosikki palautetaan vain reseptille, joka palautetaan nyt. Reseptikirjassa jo olevien reseptien sydämiin ei kosketa, koska ne ovat käyttäjän nykyinen valinta (vrt. päätös 0007: olemassa olevia ei muuteta). Näin vahingossa poistettu resepti palaa sydämineen.
    - Suosikin tallennusvirhe ei keskeytä palautusta. Tilarivi kertoo, montako jäi palauttamatta. Palauttamaton suosikki merkitään uudelleen sydämellä, koska resepti on jo palautettu, eikä uusi palautus käsittele sitä.
12. **Tarkistusskripti** (`tools/access-check.sh`) tarkistaa jäsenen tunnuksella, että toisen suosikkeja ei näy (`user_id=neq.<oma>` palauttaa `[]`), suosikkia ei voi lisätä toisen nimiin, suosikkia ei voi muuttaa, ja toisen suosikkeja ei voi poistaa. Lisäksi se tarkistaa, ettei kirjautumaton saa suosikkeja eikä testitunnus näe tai lisää niitä. Näkymättömyys todistaa vain, jos toisella on suosikki. Siksi skripti kysyy valinnaisesti toisen jäsenen tunnuksen (hän voi kirjoittaa salasanansa itse). Silloin skripti todentaa, että toisella on suosikkeja ja että ne ovat ennallaan kieltojen jälkeen. Ilman toista tunnusta skripti huomauttaa, että näkymättömyys- ja poistotarkistus todistavat vain, jos toisella on suosikki. Poistoyritys rajataan yhteen reseptiin (toisen suosikkiin, jos hän kirjautui), joten rikkinäinen sääntö poistaisi enintään yhden suosikin. Rikkinäinen sääntö voisi myös lisätä yhden suosikin toisen nimiin. Molemmat näkyisivät VIRHE-rivinä.

## Vaihtoehdot

| Kysymys | Valittu | Hylätty | Syy |
| --- | --- | --- | --- |
| Napautuksen tallennus | Näkyy heti, palautuu virheessä | Painike lukittuna pyynnön ajan | Napautus tuntuu välittömältä. Virhe näkyy, eikä väärä tila jää. |
| Virheen näyttö | Ilmoitus ruudun alareunassa | Ilmoituskortti listan yläpuolella; kysymysikkuna | Sydäntä voi napauttaa reseptinäkymässä, jossa ilmoituskortteja ei ole. Kysymysikkuna olisi raskas. |
| Järjestys | A–Ö | Viimeksi lisätty ensin | Ennustettava ja helppo selata, ei lisäsaraketta. |
| Kodin suosikit | Kaikki | Rajattu määrä | Rajasta ei ole sovittu. Kuvat latautuvat laiskasti. |
| Varmuuskopion versio | 3 | Pysyy 2:na, uusi kenttä valinnainen | Vanha sovellus pyytää päivitystä eikä hiljaa jätä suosikkeja palauttamatta. |
| Kenelle suosikit palautetaan | Viejälle (tunniste tai nimi) | Palauttajalle aina | Toinen jäsen saisi viejän suosikit omikseen. |
| Mitkä suosikit palautetaan | Palautettavien reseptien | Kaikki puuttuvat | Jo olevien reseptien sydän on nykyinen valinta. Kuukausien takaisen tiedoston palautus ei saa palauttaa poistettuja sydämiä. |
| Toisen jäsenen tunnus skriptissä | Valinnainen | Pakollinen; ei lainkaan | Pakollisena toisen salasana tarvitaan aina. Ilman sitä näkymättömyyttä ei voi todentaa. |

## Perusteet

- Ainoa käyttäjäkohtainen taulu rajataan tietokannassa, ja sovellus ei edes yritä nimetä käyttäjää.
- Tilan logiikka (`src/state/store.ts`), suosikkilistan järjestys (`src/core/favorites.ts`), rajapinta (`src/backend/favorites.ts`) sekä varmuuskopion muoto ja omistaja (`src/core/backup.ts`, `src/backend/backup.ts`) ovat testattuja funktioita.

## Lisäys 0.9.1: vedä alas -päivityksen suunta

iPhone-testissä vedä alas -päivitys alkoi helposti, kun kategoriariviä pyyhkäisi sivuttain. Päivitys laski vain pystysiirtymän, ja ohjeteksti ilmestyi jo pikselin liikkeestä. Nyt kosketuksen suunta päätetään ensimmäisten 10 px:n liikkeestä (`src/core/pull-gesture.ts`). Jos liike on pääosin sivuttain tai ylöspäin, kosketus ei voi päivittää. Päivityksen raja on ennallaan 70 px. Jos sivu vierii kesken kosketuksen, veto keskeytyy. Ohjetekstiä ei näytetä ennen kuin suunta on päätetty.

## Seuraukset

- SQL 005 ajetaan Supabasen SQL-editorissa ennen version 0.9.0 julkaisua (`docs/DEVELOPMENT.md`). Uuteen projektiin palautettaessa ajetaan 001–005.
- Vanha versio (0.8.x) ei näe suosikkeja ja toimii SQL 005:n jälkeenkin. Se ei lue uuden version varmuuskopioita vaan pyytää päivittämään.
- Kun resepti poistetaan ja palautetaan varmuuskopiosta, palauttaja saa sydämensä takaisin. Toisen jäsenen sydän palaa vain hänen omasta varmuuskopiostaan, joten kumpikin tekee omat varmuuskopionsa, jos suosikit halutaan säilyttää.
- V9:n hyväksymistesti on `docs/DEVELOPMENT.md`:ssä.
