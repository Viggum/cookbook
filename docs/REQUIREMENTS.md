# Reseptikirja – vaatimusmäärittely (A1–A11)

Hyväksytty suunnittelussa 18.12.2026. Tunnisteisiin (esim. VR-07, HS-03, EV-01, TS-02) viitataan toteutussuunnitelmassa ja `PROGRESS.md`:ssä. Vaatimuksia ei muuteta ilman käyttäjän lupaa; muutokset kirjataan tiedoston loppuun.

## A1 Tausta ja tavoitteet

Reseptikirja on henkilökohtainen PWA-sovellus, johon minä ja yksi valitsemani henkilö tallennamme reseptejä ja niiden kuvia. Molemmat näkevät ja voivat muokata kaikkia reseptejä, ja toisen lisäämä resepti näkyy heti myös toiselle. Reseptejä haetaan tekstihaulla ja suodatetaan tageilla, ja ainesosien määrät skaalautuvat valitulle annosmäärälle.

Tavoitteet tärkeysjärjestyksessä:

1. Reseptit ovat tallessa ja yhteisiä: mitään ei katoa, ja molemmat näkevät saman sisällön.
2. Nopea käyttöönotto: käyttökelpoinen versio mahdollisimman pienellä työllä.
3. Täydellinen maksuttomuus (0 €).
4. Sujuva käyttö iPhonella, myös keittiössä kesken ruoanlaiton.
5. Mahdollisimman vähäinen ylläpitotarve.
6. Mahdollisimman yksinkertainen arkkitehtuuri.

Nopeus ja yksinkertaisuus ratkaisevat valinnat, kun ne ovat ristiriidassa viimeistelyn kanssa.

## A2 Rajaukset

Ensimmäiseen versioon ei toteuteta:

- offline-käyttöä (sovellus saa vaatia verkkoyhteyden)
- reseptien tuontia verkkosivulta tai vanhoista tiedostoista
- paperireseptin tai kirjan sivun tunnistusta kuvasta tekstiksi
- useampaa kuin yhtä kuvaa reseptiä kohden
- julkista jakamista, kommentteja tai arvosteluja (käyttäjäkohtaiset suosikit lisättiin 19.12.2026, VR-24)
- ateriasuunnittelua, ostoslistaa tai ravintoarvolaskentaa
- yksikkömuunnoksia (esim. dl → g); skaalaus vain kertoo määrät
- reseptien versiohistoriaa tai poistettujen palautusta
- Supabase-projektin hereillä pitämistä tai automaattista herätystä (A10)
- käyttäjien hallintaa sovelluksessa; tilit luodaan Supabasen hallintapaneelista

## A3 Käyttäjät ja käyttöympäristö

| Ominaisuus | Arvo | Merkitys suunnittelulle |
| --- | --- | --- |
| Käyttäjät | Kaksi, samat oikeudet | Ei rooleja; molemmat lisäävät, muokkaavat ja poistavat kaikkia reseptejä |
| Laitteet | Kaksi iPhonea, iOS 26 (toinen iPhone 11 Pro Max) | Vanhin laite määrää suorituskyvyn; kuvat pakataan ennen lähetystä |
| Käyttötapa | Kotinäytölle asennettu PWA | Kirjautumisen on säilyttävä kotinäytön sovelluksessa käyttökertojen välillä |
| Verkko | Verkkoyhteys vaaditaan | Ei offline-tilaa; selkeä virheilmoitus, jos taustapalvelu ei vastaa |
| Kieli ja ulkoasu | Suomi, iOS-henkinen, oma väri- ja fonttilinja ([UI_PROPOSAL.md](UI_PROPOSAL.md)); vaalea tila oletuksena, tumma valittavissa (VR-25) | Isot kosketusalueet ja luettava teksti keittiökäyttöön |
| Kehityskone | Windows, VS Code, Claude Code | Safarin etävianetsintä vaatii Macin; iPhonen virheet näytetään sovelluksessa |

## A4 Toiminnalliset vaatimukset

| ID | Alue | Vaatimus |
| --- | --- | --- |
| VR-01 | Kirjautuminen | Kirjautuminen sähköpostilla ja salasanalla. Uusien tilien luonti sovelluksesta on estetty. |
| VR-02 | Kirjautuminen | Kirjautuminen säilyy kotinäytön sovelluksessa käyttökertojen välillä. Uloskirjautuminen löytyy asetuksista. |
| VR-03 | Lista | Reseptit-välilehdellä ovat kaikki reseptit kortteina: kuva (tai kuvaton ruutu reseptin alkukirjaimella ja kategorialla), nimi, valmistusaika, annosmäärä ja tagit. Näkymä on ruudukko tai lista; oletus on ruudukko, ja valinta muistetaan laitteella. Oletusjärjestys on uusimmat ensin, vaihtoehtona aakkosjärjestys. |
| VR-04 | Lista | Listan voi päivittää vetämällä alas; lista päivittyy myös aina, kun sovellus avataan tai palataan taustalta. |
| VR-05 | Resepti | Reseptinäkymässä on kuva, nimi, annosmäärä, ainesosat, ohje, tagit, lähde sekä viimeisin muokkaaja ja muokkausaika. |
| VR-06 | Resepti | Annosmäärää voi muuttaa painikkeilla tai syöttämällä luvun, jolloin ainesosien määrät skaalautuvat A5:n sääntöjen mukaan. Skaalaus ei muuta tallennettua reseptiä. |
| VR-07 | Resepti | Reseptinäkymä pitää näytön päällä, kun resepti on auki (näytön lukituksen esto). |
| VR-08 | Lisäys | Reseptiin syötetään nimi (pakollinen), annosmäärä (pakollinen, oletus 4), valmistusaika, kategoria, ainesosat, ohje, tagit, kuva ja lähde (vapaa teksti tai linkki). Lomakkeen yläpalkissa ovat aina näkyvissä Peruuta ja Tallenna; näppäimistön ollessa auki palkki saa olla piilossa (päätös 0010). |
| VR-09 | Lisäys | Ainesosat syötetään tekstinä rivi kerrallaan (esim. "2 dl maitoa"), ja sovellus jäsentää rivit määräksi, yksiköksi ja aineeksi A5:n mukaan. Jäsennetyn tuloksen näkee ennen tallennusta, ja rivin voi korjata. |
| VR-10 | Lisäys | Ainesosat voi jakaa ryhmiin väliotsikoilla (esim. "Taikina:", "Täyte:"). |
| VR-11 | Lisäys | Ohje kirjoitetaan vapaana tekstinä; tyhjällä rivillä erotetut kappaleet näytetään numeroituina vaiheina. |
| VR-12 | Kuva | Kuvan voi ottaa kameralla tai valita kuvakirjastosta. Kuva pienennetään ja pakataan puhelimessa ennen lähetystä (EV-04). |
| VR-13 | Kuva | Kuvan voi vaihtaa tai poistaa. Vanha kuvatiedosto poistetaan tallennustilasta. |
| VR-14 | Muokkaus | Kumpi tahansa käyttäjä voi muokata ja poistaa minkä tahansa reseptin. Poisto vahvistetaan erikseen. |
| VR-15 | Muokkaus | Jos toinen käyttäjä on tallentanut reseptin muokkauksen aloittamisen jälkeen, tallennus pysähtyy ja käyttäjä valitsee, korvataanko toisen muutos vai peruutetaanko. |
| VR-16 | Muokkaus | Keskeneräinen lomake ei katoa tallennusvirheessä, ja se säilyy laitteella, jos iOS sulkee sovelluksen kesken muokkauksen. |
| VR-17 | Tagit | Tagit ovat yhteisiä. Uusi tagi syntyy kirjoittamalla, ja olemassa olevia tageja ehdotetaan kirjoitettaessa. Tagi katoaa listalta, kun mikään resepti ei enää käytä sitä. Tagin voi poistaa kerralla kaikista resepteistä suodatinarkin Muokkaa-tilassa vahvistuksen jälkeen; reseptit säilyvät (päätös 0013). |
| VR-18 | Varmuuskopio | Kaikki reseptit ja kuvat voi viedä yhteen ZIP-tiedostoon (reseptit JSON-muodossa). Tiedostosta voi palauttaa reseptit tyhjään tietokantaan. |
| VR-19 | Virheet | Jos taustapalvelu ei vastaa tai istunto on vanhentunut, näytetään selkeä suomenkielinen virheilmoitus, ei tyhjää listaa. |
| VR-20 | Navigaatio | Alavalikossa ovat Koti, Reseptit, Suosikit ja Asetukset. Uusi resepti lisätään kelluvalla +-painikkeella. |
| VR-21 | Koti | Kotinäkymässä ovat hakukenttä, omat suosikit, viimeksi katsotut (tällä laitteella) ja uusimmat reseptit. |
| VR-22 | Valmistusaika | Reseptillä on valinnainen kokonaisvalmistusaika minuutteina. Se kirjoitetaan vapaasti ("45 min", "1 h 30 min", "90"), ja tulkinta on puhdas funktio testeineen. Tyhjää aikaa ei näytetä. |
| VR-23 | Kategoria | Reseptillä on valinnainen pääkategoria kiinteästä luettelosta: Aamupala, Keitot, Pääruoat, Salaatit, Lisukkeet, Leivonta, Jälkiruoat, Juomat. Yksi kategoria reseptiä kohden. |
| VR-24 | Suosikit | Kumpikin käyttäjä voi merkitä reseptejä suosikiksi. Suosikit ovat käyttäjäkohtaisia, tallentuvat tietokantaan ja ovat mukana varmuuskopiossa; toinen käyttäjä ei näe niitä. Suosikit-välilehdellä ovat omat suosikit. |
| VR-25 | Ulkoasu | Vaalea tila on oletus. Asetuksista voi valita Vaalea, Tumma tai Järjestelmä (seuraa puhelimen tilaa), ja valinta muistetaan laitteella. |

## A5 Tietomalli ja annosskaalaus

Resepti on yksi tietue, jossa ainesosat ja tagit ovat mukana. Jäsennys ja skaalaus tehdään ohjelmakoodissa puhtaina funktioina, ja ne testataan alla olevilla esimerkeillä. Alkuperäinen ainesosarivi tallennetaan aina sellaisenaan, joten jäsennysvirhe ei koskaan hävitä tietoa.

### Reseptin tiedot

| Kenttä | Sisältö |
| --- | --- |
| Nimi | Teksti, pakollinen |
| Annosmäärä | Kokonaisluku 1–99, pakollinen |
| Valmistusaika | Kokonaisluku minuutteina tai tyhjä (VR-22) |
| Kategoria | Yksi VR-23:n luettelosta tai tyhjä |
| Ainesosat | Järjestetty lista rivejä (rakenne alla) |
| Ohje | Vapaa teksti; tyhjä rivi erottaa vaiheet |
| Tagit | Lista tekstejä, tallennetaan pienillä kirjaimilla |
| Lähde | Vapaa teksti tai linkki, valinnainen |
| Kuva | Viittaus kuvatiedostoon ja sen pikkukuvaan, valinnainen |
| Metatiedot | Lisääjä, lisäysaika, viimeisin muokkaaja, muokkausaika |

**Ainesosarivi:** alkuperäinen teksti, ryhmä (väliotsikko tai tyhjä), määrä (luku tai tyhjä), määrän yläraja (väleille), yksikkö (tai tyhjä) ja aine.

### Jäsennyssäännöt

1. Kaksoispisteeseen päättyvä rivi on ryhmän väliotsikko, ja se koskee seuraavia rivejä.
2. Rivin alussa oleva määrä voi olla kokonaisluku, desimaaliluku pilkulla tai pisteellä, murtoluku (1/2), sekaluku (1 1/2), merkkimurtoluku (½ ¼ ¾ ⅓ ⅔) tai väli (2-3 tai 2–3).
3. Määrää seuraava sana on yksikkö, jos se on yksikköluettelossa: g, kg, ml, cl, dl, l, tl, rkl, mm (maustemitta), kpl, prk, pss, pkt, rs, tlk, ripaus. Luettelo on JSON-tiedostossa, ja sitä voi täydentää.
4. Loput rivistä on aine, myös huomautukset (esim. "hienonnettuna") ja sulkeissa olevat lisämäärät.
5. Rivi ilman tunnistettavaa määrää tallennetaan ilman määrää, eikä sitä skaalata.

| Syöte | Määrä | Yksikkö | Aine |
| --- | --- | --- | --- |
| 2 dl maitoa | 2 | dl | maitoa |
| 1 1/2 dl sokeria | 1,5 | dl | sokeria |
| ½ tl kardemummaa | 0,5 | tl | kardemummaa |
| 2–3 rkl öljyä | 2–3 | rkl | öljyä |
| 0,5 l kermaa | 0,5 | l | kermaa |
| 3 kananmunaa | 3 | – | kananmunaa |
| 1 prk (200 g) ranskankermaa | 1 | prk | (200 g) ranskankermaa |
| suolaa ja pippuria | – | – | suolaa ja pippuria |
| Taikina: | ryhmän väliotsikko | | |

### Skaalaussäännöt

Kerroin k = valittu annosmäärä / reseptin annosmäärä. Jokainen määrä kerrotaan k:lla, ja tulos pyöristetään yksikön tyypin mukaan näytettävään muotoon. Puolikkaat pyöristetään ylöspäin.

| Yksikön tyyppi | Yksiköt | Pyöristys ja näyttö |
| --- | --- | --- |
| Lusikka- ja desimitat | tl, rkl, mm, dl, ripaus | Lähimpään ¼; näytetään murtolukuna (¾, 1¼) |
| Kappalemäärät | kpl, prk, pss, pkt, rs, tlk, ei yksikköä | Lähimpään ¼; näytetään murtolukuna (¾, 1½) |
| Paino ja tilavuus | g, kg, ml, cl, l | Alle 10: yksi desimaali; 10–100: kokonaisluku; yli 100: lähimpään 5 |

- Kertoimella 1 näytetään alkuperäinen rivi sellaisenaan.
- Nollaa suurempi määrä ei koskaan pyöristy nollaksi, vaan näytetään yksikön pienin askel (¼, painolla ja tilavuudella 0,1). Pyöristys tehdään niin, ettei liukulukuvirhe muuta tulosta (esim. 2,25 → 2,3).
- Välin molemmat päät skaalataan.
- Aineen nimeä ei taivuteta, eikä sulkeissa olevaa lisämäärää skaalata.
- Desimaalierotin on pilkku, ja turha ",0" jätetään pois.

### Esimerkit (testitapauksia)

| Rivi | Annokset | Näytetään |
| --- | --- | --- |
| 2 dl maitoa | 4 → 6 | 3 dl maitoa |
| 1 tl suolaa | 4 → 2 | ½ tl suolaa |
| 1 rkl voita | 4 → 3 | ¾ rkl voita |
| 0,5 dl kermaa | 4 → 6 | ¾ dl kermaa |
| 3 kananmunaa | 4 → 6 | 4½ kananmunaa |
| 1 kpl sipulia | 4 → 1 | ¼ kpl sipulia |
| 1 kpl sipulia | 4 → 3 | ¾ kpl sipulia |
| 2–3 valkosipulinkynttä | 2 → 4 | 4–6 valkosipulinkynttä |
| 250 g jauhelihaa | 4 → 6 | 375 g jauhelihaa |
| 400 g perunoita | 4 → 3 | 300 g perunoita |
| 1,5 l vettä | 4 → 6 | 2,3 l vettä |
| suolaa | 4 → 8 | suolaa |

**Pakolliset ominaisuustestit** (satunnaisilla syötteillä): kertoimella 1 tulos on alkuperäinen rivi; määrättömät rivit eivät muutu; nollaa suurempi määrä ei skaalaudu nollaksi; suurempi annosmäärä ei koskaan anna pienempää määrää; jäsennetty ja uudelleen muotoiltu rivi jäsentyy samaksi.

## A6 Haku ja suodatus

Haku tehdään puhelimessa kaikkien reseptien tekstitiedoista, jotka ladataan sovellusta avattaessa. Erillistä hakupalvelua tai tietokantahakua ei tarvita.

| ID | Vaatimus |
| --- | --- |
| HS-01 | Haku kohdistuu nimeen, ainesosiin, ohjeeseen, tageihin ja lähteeseen. |
| HS-02 | Kirjainkoko ei vaikuta. Ä, Ö ja Å ovat omia kirjaimiaan ("a" ei löydä "ä":tä). Välimerkit ja ylimääräiset välilyönnit ohitetaan. |
| HS-03 | Hakusana löytyy myös sanan sisältä, jotta yhdyssanat löytyvät ("peru" löytää "uuniperunat"). Jos sanoja on useita, jokaisen on löydyttävä reseptistä. |
| HS-04 | Hakutuloksissa nimiosumat ovat ensin, sitten tagi-, ainesosa- ja ohjeosumat. Saman ryhmän sisällä käytetään valittua järjestystä. |
| HS-05 | Tagisuodattimeen voi valita useita tageja, ja reseptillä on oltava ne kaikki. Valitut tagit näkyvät listan yläosassa, ja niistä voi poistaa yksittäisen tagin. |
| HS-06 | Tekstihaku ja tagisuodatus toimivat yhdessä. |
| HS-07 | Tulokset päivittyvät kirjoitettaessa, osumien määrä näytetään, ja Tyhjennä-painike palauttaa koko listan. |
| HS-08 | Tagivalikossa tagit ovat käyttömäärän mukaisessa järjestyksessä (kaikki reseptit), ja jokaisen kohdalla näkyy, monessako nyt näkyvässä reseptissä tagi on (haku, kategoria ja valitut tagit). Tagi, jota yksikään näkyvä resepti ei käytä, näkyy paikallaan himmennettynä eikä ole valittavissa; valitun tagin voi aina poistaa valinnoista (päätös 0013). |
| HS-09 | Haku ja valitut tagit säilyvät, kun avaat reseptin ja palaat listaan. |
| HS-10 | Reseptit-välilehdellä voi rajata yhteen kategoriaan. Kategoria toimii yhdessä haun ja tagien kanssa ja säilyy kuten HS-09. Tagit valitaan suodatinarkista, jossa ovat myös järjestys ja HS-08:n määrät. |

## A7 Ei-toiminnalliset vaatimukset

Nopeusrajat mitataan iPhone 11 Pro Maxilla, kun Supabase on hereillä.

| ID | Alue | Vaatimus |
| --- | --- | --- |
| EV-01 | Tallennus | Tallennus ilmoitetaan onnistuneeksi vasta, kun Supabase on vahvistanut sen. Kuva tallennetaan ensin ja tietue sen jälkeen. Jos tietueen tallennus epäonnistuu, juuri lähetetty kuva poistetaan. |
| EV-02 | Suorituskyky | 200 reseptillä Koti näkyy alle 2 sekunnissa avaamisesta, ja Reseptit-välilehti piirtää kaikki kortit alle 2 sekunnissa (raja erikseen kummallekin, päätös 0009). |
| EV-03 | Suorituskyky | Haku päivittyy alle 100 millisekunnissa 500 reseptillä. |
| EV-04 | Kuvat | Kuvan pidempi sivu on enintään 1600 px ja koko tavoitteena alle 400 kt (JPEG). Pikkukuvan pidempi sivu on 400 px ja koko alle 40 kt. Kumpikin tehdään puhelimessa ennen lähetystä. |
| EV-05 | Kuvat | Listassa ladataan vain pikkukuvat ja vain näkyviin tulevat. Ladatut kuvat säilytetään laitteen välimuistissa, jotta Supabasen kuukausittainen siirtokiintiö ei kulu. |
| EV-06 | Käytettävyys | Kosketusalueet ovat vähintään 44 pt ja reseptin teksti vähintään 17 pt. Sovellusta voi käyttää yhdellä kädellä. |
| EV-07 | Verkko | Sovellus saa vaatia verkkoyhteyden. |
| EV-08 | Saatavuus | Supabasen pysähtyminen viikon käyttämättömyyden jälkeen hyväksytään. Projekti herätetään käsin hallintapaneelista. |
| EV-09 | Ylläpito | Omaa palvelinkoodia ei ole. Sovelluslogiikka on selaimessa, tietosuojaus tietokannan käyttöoikeussäännöissä, ja tietokannan rakenne on SQL-tiedostoina repositoriossa. |

## A8 Repositorio ja sovellusportaali

Reseptikirjalla on oma repositorio `Viggum/cookbook`, ja se julkaistaan osoitteeseen `https://viggum.github.io/cookbook/`. Linjaus: yhteistä koodia jakavat sovellukset ovat samassa repositoriossa, itsenäiset sovellukset omissaan.

- Omalla repositoriolla on omat julkaisut, riippuvuudet, Claude Coden ohjeet ja GitHub Pagesin tilaraja.
- PWA-pohja kopioidaan `pwa-apps`-repositoriosta: manifest, service worker, CSP, PWA- ja CSP-testit, julkaisutyönkulku ja kehitysohjeet. Viten base-polku on `/cookbook/`.
- Sovelluksella on oma manifest (`id`, `start_url` ja `scope` = `/cookbook/`), kuvakkeet ja service worker.
- Sovellusportaali (`https://viggum.github.io/pwa-apps/`) linkittää reseptikirjaan. Kotinäytölle asennetaan reseptikirjan omalta sivulta.
- Kaikki `viggum.github.io`-sivut jakavat saman alkuperän. Siksi tallennusavaimet ja välimuistien nimet alkavat tunnisteella `cookbook`.
- Näkymien välinen reititys tehdään osoitteen #-osalla (esim. `#/resepti/<id>`), jotta GitHub Pages ei palauta 404-virhettä sivun uudelleenlatauksessa.
- Supabase-projektin osoite ja julkinen avain ovat sovelluksen asetustiedostossa. Ne eivät ole salaisuuksia (TS-04).

## A9 Tietoturva ja tietosuoja

Pääsyn rajaa tietokanta, ei sovellus: Supabasen rivitason käyttöoikeussäännöt (RLS) päästävät tietoihin vain kaksi hyväksyttyä käyttäjää, vaikka joku kutsuisi rajapintaa suoraan sovelluksen ohi.

| ID | Vaatimus |
| --- | --- |
| TS-01 | Uusien käyttäjien rekisteröityminen on poistettu Supabasen kirjautumisasetuksista. Kaksi tiliä luodaan hallintapaneelista. |
| TS-02 | RLS on päällä kaikissa tauluissa. Lukea ja kirjoittaa voivat vain kirjautuneet käyttäjät, jotka ovat jäsenluettelossa (`members`). Ilman kirjautumista rajapinta ei palauta yhtään reseptiä. |
| TS-03 | Kuvat ovat yksityisessä tallennussäiliössä samoilla säännöillä. Kuvat haetaan kirjautuneena, eikä niille tehdä julkisia linkkejä. |
| TS-04 | Sovelluksessa on vain Supabasen julkinen avain (publishable key). Salainen avain ei ole koskaan sovelluksessa eikä repositoriossa. Repositorioon ei myöskään tallenneta käyttäjien sähköposteja, nimiä, käyttäjätunnisteita eikä varmuuskopioita. |
| TS-05 | Reseptien teksti näytetään aina tekstinä, ei HTML:nä. Lähde näytetään linkkinä vain, jos se alkaa `https://` tai `http://`. |
| TS-06 | Sisältöturvakäytäntö (CSP) sallii yhteydet vain omaan Supabase-projektiin, eikä kolmannen osapuolen skriptejä ladata ajon aikana. |
| TS-07 | Kaikki `viggum.github.io`-sivut, myös muiden repositorioiden sovellukset, jakavat saman alkuperän, joten Supabasen istunto on teknisesti myös muiden sovellusten luettavissa. Tämä hyväksytään, koska kaikki sovellukset ovat omaa koodia. Istunnon tallennusavain alkaa tunnisteella `cookbook`. |
| TS-08 | Salasanan vähimmäispituus on 12 merkkiä, ja se asetetaan Supabasen salasanavaatimuksiin. |
| TS-09 | Supabase-projekti luodaan EU-alueelle. |
| TS-10 | Riippuvuudet lukitaan lukkotiedostolla, ja GitHubin tietoturvahälytykset ovat päällä. |

## A10 Kustannukset ja taustapalvelu

Kustannusraja on ehdottomasti 0 €. Supabasen ilmaistasolle ei lisätä maksutapaa, eikä organisaatiota nosteta maksulliseen tasoon.

| Palvelu | Käyttö | Ilmaistason rajat |
| --- | --- | --- |
| GitHub (repositorio, Pages, Actions) | Lähdekoodi, julkaisu, automaattinen koonti | Julkinen repositorio ilmaisella tilillä |
| Supabase Free | Kirjautuminen, tietokanta, kuvat | 500 Mt tietokanta, 1 Gt tiedostotila, 5 Gt siirto kuukaudessa, 2 aktiivista projektia; pysähtyy viikon käyttämättömyyden jälkeen |

**Riittävyys.** Kuva ja pikkukuva vievät noin 440 kt, joten 1 Gt riittää noin 2 300 kuvalliseen reseptiin. Kuvien välimuisti (EV-05) pitää siirtomäärän kaukana kuukausirajasta.

**Taustapalvelun valinta (18.12.2026).** Supabase valittiin, koska siinä ovat kirjautuminen, tietokanta ja oma kuvatallennus yhdessä palvelussa ilman maksukorttia. Firebase hylättiin, koska Cloud Storage for Firebase vaatii maksullisen Blaze-tason ja laskutustilin, eikä Blazen budjetti pysäytä kuluja. Cloudflare Workers + D1 hylättiin, koska se vaatisi eniten omaa palvelinkoodia. Hyväksytty haitta: ilmaisprojekti pysähtyy, jos sitä ei käytetä viikkoon; data säilyy ja projekti herätetään käsin.

## A11 Kehitysympäristö ja dokumentaatio

Kehitys tehdään Windowsilla Visual Studio Codella ja Claude Codella, versionhallintana Git ja GitHub. Supabase-komentorivityökalua ei tarvita. Tietokannan rakenne on numeroituina SQL-tiedostoina hakemistossa `supabase/migrations/`, ja ne ajetaan järjestyksessä Supabasen SQL-editorissa.

Repositoriossa on oltava ohjeet (`docs/DEVELOPMENT.md`, README projektin esittelynä):

- paikallinen kehitys ja testaus tietokoneella
- testaus iPhonella (julkaisu, asennus kotinäytölle)
- julkaisu ja päivitys GitHub Pagesiin
- Supabase-projektin luonti, rekisteröitymisen esto ja kahden käyttäjän lisääminen
- SQL-tiedostojen ajaminen ja asetustiedoston täyttäminen
- pysähtyneen projektin herättäminen hallintapaneelista
- varmuuskopion vienti ja palautus (VR-18)

Taustapalvelun ja repositorion valinnat kirjataan päätösdokumenteiksi hakemistoon `docs/decisions/`.

## Muutoshistoria

| Päivä | Muutos |
| --- | --- |
| 18.12.2026 | Ensimmäinen hyväksytty versio |
| 19.12.2026 | Ulkoasu- ja navigaatiouudistus ([UI_PROPOSAL.md](UI_PROPOSAL.md), päätös 0008): A2 suosikit pois rajauksista; A3 oma tyyli ja vaalea oletus; VR-03 ja VR-08 muutettu; uudet VR-20–VR-25; A5 valmistusaika ja kategoria; uusi HS-10. Käyttäjä hyväksyi. |
| 19.12.2026 | EV-02: sovellus avautuu V6:sta lähtien Kotiin, joten 2 sekunnin raja koskee erikseen Kodin näkymistä ja Reseptit-välilehden piirtoa (päätös 0009, kohta 8). Käyttäjä hyväksyi. |
| 19.12.2026 | VR-08 tarkennettu: yläpalkki saa olla piilossa näppäimistön ollessa auki (V7:n iPhone-testi, päätös 0010). Käyttäjä hyväksyi. |
| 19.12.2026 | A5: kappalemäärät pyöristetään lähimpään ¼:aan (oli ½), jotta esim. 1 kpl neljälle on ¾ kpl kolmelle; esimerkki "1 kpl sipulia 4 → 1" on nyt ¼ kpl (V8:n iPhone-testi, versio 0.8.1). Käyttäjän pyyntö. |
| 21.12.2026 | HS-08: tagien määrät lasketaan nyt näkyvistä resepteistä (oli kaikista, päätös 0006), järjestys pysyy kaikkien reseptien mukaan, ja tagi, jonka määrä on 0, näkyy himmennettynä. VR-17: tagin voi poistaa kaikista resepteistä (V10, päätös 0013). Käyttäjän pyyntö. |
