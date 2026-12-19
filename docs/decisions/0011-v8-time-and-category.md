# 0011 V8:n toteutustarkennukset: valmistusaika, kategoriat ja varmuuskopion muoto 2

- Päivä: 2026-12-19
- Tila: Hyväksytty 2026-12-19 (aikaraja 7 vrk käyttäjän päätös)
- Vaihe: V8
- Vaatimukset: VR-03, VR-05, VR-08, VR-16, VR-18, VR-22, VR-23, HS-07, HS-09, HS-10

## Tilanne

Päätös [0008](0008-ui-and-navigation.md) määrää yhden kokonaisvalmistusajan minuutteina ja yhden pääkategorian kahdeksasta. B3:n SQL-luonnos jätti ajan ylärajan (1440 min) ja kategorioiden tekniset tunnisteet vahvistettaviksi tässä vaiheessa. Lisäksi piti ratkaista ajan tulkintasäännöt, kategoriasuodattimen toiminta yhdessä haun ja tagien kanssa, kahdeksan kategorian sävyt kuuden sävyn paletista, vanhojen luonnosten ja varmuuskopioiden lukeminen sekä julkaisujärjestys.

## Päätös

1. **Sarakkeet** (`supabase/migrations/004_time_and_category.sql`): `total_minutes int` välillä 1–10080 ja `category text` kahdeksasta tunnisteesta: `aamupala`, `keitot`, `paaruoat`, `salaatit`, `lisukkeet`, `leivonta`, `jalkiruoat`, `juomat`. Molemmat ovat valinnaisia, joten vanhoilla resepteillä ne ovat tyhjiä. Nykyiset oikeudet ja RLS-sääntö koskevat uusia sarakkeita sellaisinaan, joten käyttöoikeuksia ei muuteta.
2. **Ajan yläraja on 7 vuorokautta** (käyttäjän valinta 19.12.2026). Luonnoksen 24 tuntia ei riittäisi esimerkiksi simaan tai graavilohelle.
3. **Ajan tulkinta** (`parseCookTime`, `src/core/cook-time.ts`) on puhdas funktio:
    - Tulkitaan muodot `45 min`, `1 h 30 min`, `1 h ja 30 min`, `1h30`, `1,5 h`, `1:30`, `2 vrk` ja pelkkä luku (`90` = minuutteja). Yksiköt: min/m/minuutti(a), h/t/tunti(a), vrk/pv/päivä(ä)/vuorokausi/vuorokautta. Kirjainkoko ja välilyönnit eivät vaikuta.
    - Yksiköt ovat suurimmasta pienimpään, ja kukin on mukana enintään kerran. Yksikötön luku on minuutteja, kun se on ainoa luku tai tulee heti tuntien jälkeen (`1 h 30`).
    - Desimaalit hyväksytään vain tunneille ja vuorokausille ja vain viimeiselle luvulle. `1,5 min`, pelkkä `1,5` ja `1,5 h 30` ovat todennäköisemmin kirjoitusvirheitä, joten ne hylätään. Tulos pyöristetään kokonaisiksi minuuteiksi.
    - Pienempi yksikkö suuremman jälkeen on kokonaisluku, joka on pienempi kuin suurempi yksikkö: `1 h 75 min` ja `1 vrk 24 h` hylätään. Lukujen perässä oleva piste tai pilkku ohitetaan (`90.`, `1 h, 30 min`).
    - **Väli hylätään** (`30–40 min`, myös `30 min – 40 min` ja `1h-2h`) omalla ilmoituksellaan: "Kirjoita yksi aika, ei väliä". Hylätään myös aika, joka ei ole välillä 1 min – 7 vrk, sekä muu teksti. Ilmoitus näkyy kentän alla, eikä reseptiä tallenneta, kuten annosmäärän virheessä.
    - Tyhjä kenttä tarkoittaa, ettei aikaa ole.
4. **Ajan näyttö** (`formatCookTime`): `45 min`, `1 h`, `1 h 30 min`, `25 h`, ja tasavuorokaudet muodossa `2 vrk`. Näytetty teksti tulkitaan takaisin samaksi minuuttimääräksi (ominaisuustesti), joten lomake avautuu muuttumattomana. Lomakkeessa aika näkyy tässä muodossa, vaikka se olisi kirjoitettu toisin. Korteissa aika on kellon kanssa ennen annosmäärää, ja reseptinäkymässä se on annosvalitsimen vieressä. Ruudunlukija lukee "valmistusaika 40 min". Tyhjää aikaa ei näytetä (VR-22).
5. **Kategoriat** ovat tiedostossa `src/core/categories.json` (tunniste ja nimi) VR-23:n järjestyksessä. Testi varmistaa, että tunnisteet ovat samat kuin SQL 004:n tarkistuksessa.
    - Lomakkeessa kategoria valitaan alasvetovalikosta, jonka ensimmäinen vaihtoehto on "Ei kategoriaa". Annokset ja valmistusaika ovat rinnakkain, kuten mallissa.
    - Reseptinäkymässä kategoria on tagirivin alussa ("Keitot · arki, kala").
    - Kuvattomassa ruudussa näkyvät kategorian nimi ja sävy. Reseptinäkymän isossa ruudussa nimeä ei näytetä, koska painikkeet ovat sen kohdalla ja nimi näkyy otsikon alla.
6. **Kategoriasuodatin (HS-10).** Hakukentän alla on vaakasuunnassa vieritettävä rivi: Kaikki ja kaikki kahdeksan kategoriaa, myös ne, joissa ei vielä ole reseptejä (malli). Yksi kategoria kerrallaan. Valitun napautus uudelleen tai Kaikki näyttää kaikki. Kategoria toimii yhdessä haun ja tagien kanssa ja säilyy kuten haku (HS-09). Kategoriaa ei haeta tekstinä.
    - Listan yläpuolen **Tyhjennä poistaa myös kategorian**, koska HS-07:n mukaan se palauttaa koko listan. Suodatinarkin Tyhjennä poistaa vain tagit, kuten ennenkin.
    - Suodatinpainikkeen merkki ei laske kategoriaa, koska valinta näkyy omalla rivillään.
    - Arkin tagimäärät lasketaan edelleen kaikista resepteistä (päätös 0006).
    - Painikkeet tehdään kerran, jotta rivin vierityskohta säilyy kirjoitettaessa.
7. **Sävyt:** mallin kuusi sävyä kahdeksalle kategorialle. Pääruoilla ja lisukkeilla on vihreä, keitoilla okra, leivonnalla leivänruskea, jälkiruoilla puolukka, salaateilla ja juomilla sininen ja aamupalalla luumu. Kategoriattomalla reseptillä on korostusvärin vaalea sävy, kuten V6:ssa. Sävyt valitaan `data-category`-attribuutilla, koska CSP ei salli tyyliattribuutteja.
8. **Tuntemattomat arvot.** Jos rivin tai varmuuskopion aika tai kategoria ei kelpaa tietokannalle (esimerkiksi käsin muokattu tiedosto), se luetaan tyhjäksi. Resepti säilyy, eikä kelpaamatonta arvoa koskaan kirjoiteta takaisin. Luonnoksen tuntematon kategoria avautuu tilana "Ei kategoriaa".
9. **Luonnokset:** V7:n ja vanhemmat luonnokset, joissa ei ole aikaa eikä kategoriaa, avautuvat näiden kenttien osalta tyhjinä (VR-16).
10. **Varmuuskopion muoto 2:** rivit sisältävät `total_minutes`- ja `category`-sarakkeet. Palautus lukee muodot 1 ja 2. Muodon 1 resepteillä ei ole aikaa eikä kategoriaa. Uudempi muoto pyytää päivittämään sovelluksen. Suosikit (V9) muuttavat muotoa uudelleen. Silloin päätetään, korotetaanko versio kolmoseen (V9: korotetaan, päätös [0012](0012-v9-favorites.md)).
11. **Julkaisujärjestys:** käyttäjä ajaa SQL 004:n ennen version 0.8.0 julkaisua, koska 0.8.0 kirjoittaa uudet sarakkeet jokaisessa tallennuksessa. Vanha versio (0.7.2) toimii SQL 004:n jälkeenkin: se ei lähetä uusia sarakkeita, joten sen tallennus ei poista aikaa eikä kategoriaa. Sen tekemä varmuuskopio jää kuitenkin muotoon 1, eikä siinä ole aikoja eikä kategorioita.

## Vaihtoehdot

| Kysymys | Valittu | Hylätty | Syy |
| --- | --- | --- | --- |
| Ajan yläraja | 7 vrk | 24 h (luonnos), 48 h | Käyttäjän valinta. Raja torjuu kirjoitusvirheitä, mutta yön yli tai viikon valmistuvat reseptit mahtuvat. |
| Aikaväli "30–40 min" | Hylätään ilmoituksella | Yläraja, keskiarvo | Sarakkeessa on yksi luku. Hiljainen valinta muuttaisi käyttäjän kirjoittamaa. Ilmoitus neuvoo kirjoittamaan yhden ajan. |
| Pelkkä luku | Minuutteja | Tunteja, kun luku on pieni | VR-22:n esimerkki "90". Sääntö on yksinkertainen ja ennustettava. |
| Kategoriarivi | Kaikki kahdeksan aina | Vain käytössä olevat | Malli. Rivin järjestys ja paikat pysyvät samoina. |
| Listan Tyhjennä | Poistaa myös kategorian | Säilyttää kategorian | HS-07: Tyhjennä palauttaa koko listan. |
| Kategoria merkissä | Ei | Lasketaan | Valinta näkyy jo omalla rivillään. Merkki kertoo arkin sisällöstä. |
| Kahdeksan kategoriaa, kuusi sävyä | Kaksi sävyä yhteisiä | Kaksi uutta sävyä | Hyväksytty paletti (UI_PROPOSAL). Ruudussa lukee kategorian nimi, joten yhteinen sävy ei sekoita. |
| Kelpaamaton arvo luettaessa | Tyhjäksi | Koko resepti kelpaamattomaksi | Resepti on arvokkaampi kuin yksi kenttä. Tietokanta hyväksyy tyhjän aina. |

## Perusteet

- Tulkinta ja näyttö ovat puhtaita funktioita, ja ominaisuustestit varmistavat, että tulos on aina sallituissa rajoissa tai hylätty ja että näytetty aika tulkitaan takaisin samaksi.
- Kategorialuettelo on yhdessä paikassa, ja testi pitää sen samana kuin tietokannan tarkistus.
- Vanhat rivit, luonnokset ja varmuuskopiot toimivat ilman muuntamista.

## Seuraukset

- SQL 004 ajetaan Supabasen SQL-editorissa ennen julkaisua (`docs/DEVELOPMENT.md`). Uuteen projektiin palautettaessa ajetaan 001–004.
- Uuden kategorian lisääminen vaatii sekä JSON-luettelon että tietokannan tarkistuksen muutoksen (uusi SQL-tiedosto). Uutta kategoriaa saa käyttää vasta, kun molemmat puhelimet on päivitetty: vanha versio lukee tuntemattoman kategorian tyhjäksi ja kirjoittaa muokatessa tyhjän sen päälle (kohta 8).
- V8:n hyväksymistesti on `docs/DEVELOPMENT.md`:ssä.
