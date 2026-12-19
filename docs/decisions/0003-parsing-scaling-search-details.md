# 0003 Jäsennyksen, skaalauksen ja haun tarkennukset

- Päivä: 2026-12-19
- Tila: Hyväksytty 2026-12-19 (V1:n hyväksynnän yhteydessä)
- Vaihe: V1
- Vaatimukset: A5, A6 (HS-02–HS-04, HS-08). EV-03 (haun nopeus) mitataan iPhonella vaiheessa V4.

## Tilanne

A5 ja A6 määrittelevät säännöt ja esimerkit, mutta toteutuksessa tuli vastaan tapauksia, joita ne eivät ratkaise. Tähän on kirjattu valitut tulkinnat. Vaatimuksia ei ole muutettu.

## Päätös

**Tietomuoto (A5).** Jokainen ei-tyhjä rivi on oma tietueensa: `original`, `heading`, `group`, `amount`, `amountMax`, `unit` ja `name`. Myös väliotsikko on oma tietueensa (`heading: true`, ei määrää eikä nimeä), ja sen teksti ilman kaksoispistettä tallentuu sen omaan ja seuraavien rivien `group`-kenttään. Näin mitään kirjoitettua ei häviä, ei myöskään peräkkäisiä otsikoita tai viimeistä otsikkoa, jonka alla ei ole rivejä. Lomakkeen teksti saadaan takaisin liittämällä alkuperäiset rivit yhteen. Alkuperäinen rivi tallennetaan sellaisenaan, vain alku- ja loppuvälilyönnit poistetaan. Tyhjät rivit ohitetaan.

**Jäsennys (A5).**

- Määrän ja yksikön välissä ei tarvitse olla välilyöntiä (`2dl`, `100g`). Yksikön kirjainkoolla ei ole väliä, ja yksikön perässä voi olla piste tai pilkku (`1 rkl.`, `1 tl,`).
- Välin merkiksi kelpaa myös em-viiva (`2—3`), koska iOS muuttaa kaksi yhdysmerkkiä em-viivaksi.
- Sekaluvun voi kirjoittaa myös merkkimurtoluvulla (`1½`, `1 ½`), koska skaalattu määrä näytetään tässä muodossa.
- Rivi saa määrän vain, kun tulkinta on yksiselitteinen. Muuten rivi on määrätön, se näytetään sellaisenaan eikä sitä skaalata (A5 sääntö 5):
  - numeroon kiinni kirjoitettu sana, joka ei ole yksikkö (`3kananmunaa`)
  - välittömästi numeron perässä oleva muu merkki (`2(…`)
  - määrän perässä ilman yksikköä alkava numero, murtoluku tai murtomerkki (`1/1 ½`, `1 2 dl`, `10 000 g`): uudelleen muotoiltuna tai skaalattuna se yhdistyisi määrään (`10 000 g` → "7½ 000 g"), joten välilyöntiä ei tunnisteta tuhaterottimeksi
  - nollalla jaettu murtoluku
  - vähintään 10^15 suuruinen luku, esimerkiksi tuotekoodi
- Kanoninen muoto, johon jäsennetty rivi muotoillaan: murto-osat ¼ ½ ¾ ⅓ ⅔ merkkeinä, muut desimaalit pilkulla, välit ajatusviivalla (2–3).

**Skaalaus (A5).**

- Pyöristys tehdään kokonaisina askelina (¼, ½, 0,1, 1, 5), ja näytettävä teksti muodostetaan kokonaisluvuista. *Muutettu 19.12.2026 (0.8.1, A5): myös kappalemäärät pyöristetään ¼:aan, joten ½-askelta ei enää käytetä.*
- Puolikkaan ylöspäin pyöristyksessä on pieni toleranssi (1e-9), jottei liukulukuvirhe muuta tulosta. Esimerkiksi `0.35 / 0.1` on liukulukuna 3,4999999999999996, jolloin tulos olisi väärin 0,3 eikä 0,4.
- Painon ja tilavuuden kokoluokka (alle 10, 10–100, yli 100) määräytyy pyöristämättömästä arvosta.
- Nollaa suurempi määrä ei pyöristy nollaksi (A5). A5 nimeää pienimmäksi askeleeksi ¼ tai ½. Paino- ja tilavuusyksiköillä se on 0,1, koska niiden pienin näytettävä tarkkuus on yksi desimaali.
- Välin kumpikin pää skaalataan erikseen. Jos päät pyöristyvät samaksi, molemmat näytetään silti (½–½).

**Haku (A6).**

- HS-02: välimerkit poistetaan välilyönnillä korvaamisen sijaan, jolloin "kanapasta" löytää "Kana-pasta". Teksti muunnetaan ensin NFC-muotoon, jotta kahdesta merkistä koostettu "ä" pysyy ä:nä.
- HS-04: jokainen hakusana lasketaan parhaaseen kenttään, josta se löytyy, ja resepti sijoitetaan heikoimman sanansa mukaan. Kenttien järjestys on nimi, tagit, ainesosat, ohje ja lähde. Lähde ei kuulu HS-04:n luetteloon, joten se on viimeisenä.
- Ainesosahaku kohdistuu alkuperäisiin riveihin ja väliotsikoihin.
- Järjestys: "uusimmat ensin" lisäysajan mukaan ja aakkosjärjestys suomen kielen säännöin (Ä ja Ö Z:n jälkeen, numerot arvon mukaan). Tasatilanteessa ratkaisevat nimi ja sitten tunniste.
- HS-08: tagit lasketaan funktiolle annetuista resepteistä. Vaihe V4 päättää, lasketaanko kaikista vai suodatetuista resepteistä.

## Vaihtoehdot

| Kysymys | Valittu | Hylätty | Syy |
| --- | --- | --- | --- |
| Väliotsikon tallennus | Otsikko omana tietueenaan ja `group` jokaisella rivillä | Pelkkä `group` riveillä | Pelkällä `group`-kentällä peräkkäiset otsikot ja viimeinen otsikko katoaisivat, mikä rikkoisi A5:n periaatetta, ettei tietoa häviä (V1-katselmointi). |
| Välimerkit haussa | Poisto | Korvaus välilyönnillä | Poisto löytää yhdyssanat, joissa on yhdysmerkki. Sanat tarkistetaan erikseen, joten välilyönti ei tuo hyötyä. |
| Liukulukuvirhe | Toleranssi 1e-9 | Rationaaliluvut | Rationaaliluvut olisivat täsmällisiä, mutta tallennettu määrä on joka tapauksessa liukuluku (⅓), joten ne eivät poistaisi ongelmaa. |

## Perusteet

Ominaisuustestit (`fast-check`) löysivät ensimmäisillä ajoilla tapauksen `1/1 ½`, jossa jäsennys ja uudelleen muotoilu eivät täsmänneet. Siitä syntyi yksiselitteisyyssääntö, jota V1-katselmointi laajensi tuhaterottimeen (`10 000 g`). Jokainen sääntö on varmistettu rikkomalla se tilapäisesti: vähintään yksi testi kaatui joka kerta.

## Seuraukset

- `fast-check` 5:ssä `fc.assert` palauttaa lupauksen, joten jokainen ominaisuustesti kirjoitetaan `await fc.assert(...)`. Ilman `await`-sanaa epäonnistunut ominaisuus ei kaada testiä.
- V2 tallentaa ainesosat tässä muodossa `recipes.ingredients`-sarakkeeseen (jsonb).
