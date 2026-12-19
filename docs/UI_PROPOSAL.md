# Ulkoasu- ja navigaatiouudistus: ehdotus (V6–V9)

- Päivä: 2026-12-19
- Tila: **Hyväksytty** 2026-12-19. Käyttäjä hyväksyi kohdan 7 suositukset ja muutti kahta asiaa: vaalea teema on oletus, ja ainesrivit ovat yksirivisiä (kohta 7).
- Malli: [design/mockup/index.html](../design/mockup/index.html). Avaa selaimessa; keksityt reseptit, kuvat ovat piirrettyjä paikkamerkkejä.
- Lähtökohta: käyttäjän referenssikuvat ja muistiinpanot (`design/references/`, vain käyttäjän koneella)

Ehdotus on viety vaatimuksiin (`REQUIREMENTS.md`, muutoshistoria), suunnitelmaan (`IMPLEMENTATION_PLAN.md`, vaiheet V6–V9) ja päätökseen [0008](decisions/0008-ui-and-navigation.md).

## 1. Mitä referensseistä otetaan ja mitä ei

Käyttäjän toiveet: kuvalliset kortit (kuva, nimi, valmistusaika, annokset, tagit haaleina ja "+N"), alavalikko (Koti, Reseptit, Suosikit, Asetukset), hakukenttä suodatinpainikkeella, kotinäkymässä suosikit ja viimeksi katsotut, pääkategoriat, käyttäjäkohtaiset suosikit, lomakkeen kiinteä Peruuta/Tallenna-palkki, kirjoitettava valmistusaika, automaattisesti lisääntyvät ainesrivit ja lista/ruudukko-valinta.

Arvio sen perusteella, mikä toimii sovelluksissa yleisesti:

| Ratkaisu | Otetaan | Miksi |
| --- | --- | --- |
| Kuva kortin yläosassa | Kyllä | Ruokasovelluksessa kuva tunnistetaan nopeammin kuin nimi. |
| Kuvattoman reseptin oma ruutu | Kyllä, **oma lisäys** | Referensseissä kaikilla on kuva. Oikeassa reseptikirjassa monella ei ole, ja tyhjä harmaa laatikko tekee ruudukosta rikkinäisen näköisen. Ratkaisu: reseptin alkukirjain isolla serif-kirjaimella kategorian sävyllä ja kategorian nimi. Tämä on uuden ilmeen tunnistettavin yksityiskohta. |
| Alavalikko | Kyllä | iOS:n vakiomalli ja peukalon ulottuvilla (EV-06, yksi käsi). Neljä välilehteä on selkeä; viisi on yläraja. |
| Kelluva +-painike oikeassa alakulmassa | Kyllä (referensseissä yläkulmassa) | Isolla puhelimella yläkulma on yhdellä kädellä vaikea tavoittaa. |
| Hakukenttä + suodatinpainike, suodattimet alas avautuvassa arkissa | Kyllä | Lista näkyy heti. Painikkeen merkki kertoo aktiivisten suodattimien määrän, ja valitut tagit näkyvät edelleen listan yläpuolella (HS-05). |
| Kategoriat | Vaakasuunnassa vieritettävinä painikkeina, ei ikoniruudukkona | Ikoniruudukko vie puoli näyttöä ja vaatii ikonin jokaiselle kategorialle. |
| Lomakkeen kiinteä yläpalkki (Peruuta, otsikko, Tallenna) | Kyllä | iOS:n tapa: tallennus on aina näkyvissä, eikä lomaketta tarvitse vierittää loppuun. |
| Ainesosat riveinä | Kyllä, mutta **yksi tekstikenttä riviä kohden** | Referenssien erilliset määrä/yksikkö/aine-kentät ovat puhelimella hitaita. Yksi kenttä säilyttää nykyisen jäsennyksen (A5: alkuperäinen rivi tallessa), ja tulkittu määrä näkyy pienenä merkkinä rivin oikeassa reunassa, joten rivi pysyy yhden rivin korkuisena. Usean rivin liittäminen jakaa ne riveiksi, joten valmiin reseptin kopiointi toimii edelleen. |
| Tähtiarviot, vaikeustaso, "Katso resepti" -painike, kuvaus-kenttä, ostoslista, viikkosuunnitelma, tervehdysteksti | Ei | Kahden käyttäjän kirjassa ei arvioida, koko kortti on painike, ja ostoslista ja suunnitelma on rajattu pois (A2). |
| Valmistusajan alasvetovalikko | Ei, kirjoitetaan | Käyttäjän toive; "45 min", "1 h 30 min" tai "90" tulkitaan minuuteiksi. |

## 2. Tyyli

**Teema:** vaalea on oletus. Asetuksissa voi valita Vaalea, Tumma tai Järjestelmä (seuraa puhelimen tilaa). Valinta tallentuu laitteelle (`cookbook:theme`).

**Suunta:** rauhallinen, iOS:n omilla rakenteilla tehty sovellus, jonka oma tunnistettavuus tulee kahdesta asiasta: serif-otsikoista (reseptikirjan tuntu) ja kuusenvihreästä korostusväristä. Värit ovat taustalla, jotta ruokakuvat erottuvat. Referenssien kermanvalkoinen tausta vaihdetaan hieman vihertävään harmaanvalkoiseen, joka sopii vihreään eikä kellastuta kuvia.

| Rooli | Vaalea | Tumma | Kontrasti (laskettu) |
| --- | --- | --- | --- |
| Tausta | `#F1F3EF` | `#111412` | |
| Pinta (kortit, kentät) | `#FFFFFF` | `#1C211E` | |
| Teksti | `#1B201C` | `#E9EDE8` | 14,8 / 15,7 |
| Toissijainen teksti | `#58625A` | `#A2ACA4` | 5,7 / 7,0 |
| Korostus (linkit, valittu) | `#2E5E47` | `#86C29F` | 7,5 / 8,0 |
| Painikkeen tausta (valkoinen teksti) | `#2E5E47` | `#3E7A5C` | 7,5 / 5,1 |
| Punainen (poisto, suosikkisydän) | `#C4161C` | `#FF6961` | 6,0 / 5,8 |

Kategoriasävyt kuvattomille resepteille: kuusi hillittyä sävyä (vihreä, okra, leivänruskea, puolukka, sininen, luumu), joissa teksti on yli 11:1.

**Fontit:** ei ladattavia fonttitiedostoja (CSP ja nopeus).

- Otsikot: iPhonen oma serif "New York" (`ui-serif`). Käytössä isoissa otsikoissa, reseptien nimissä ja vaiheiden numeroissa. Windowsilla mallissa näkyy Georgia.
- Muu teksti: iPhonen San Francisco.
- Koot: iso otsikko 34 pt, reseptin nimi 30 pt, korttien nimet 17 pt, reseptin teksti 17 pt (EV-06).

**Muodot:** kortit 16 px pyöristys, kentät 12 px, tagit ja kategoriat täysin pyöreät. Varjo vain vaaleassa tilassa; tummassa kortit erottuvat ohuella reunalla.

## 3. Näkymät

- **Koti:** iso otsikko "Reseptikirja", hakukenttä (vie Reseptit-välilehdelle), Suosikkisi vaakasuunnassa vieritettävinä kortteina, Viimeksi katsotut (tällä laitteella) ja Uusimmat. Uusimmista näkee, mitä toinen on lisännyt.
- **Reseptit:** hakukenttä ja suodatinpainike, kategoriat, osumien määrä, ruudukko/lista-valinta (muistetaan laitteella) ja kortit. Suodatinarkissa ovat järjestys (Uusimmat / A–Ö) ja tagit määrineen (HS-08), Tyhjennä ja "Näytä N reseptiä". Hakusäännöt HS-01–HS-09 säilyvät.
- **Suosikit:** omat suosikit ruudukkona; tyhjänä ohje "Napauta reseptin sydäntä".
- **Asetukset:** ulkoasun valinta (Vaalea / Tumma / Järjestelmä) ja nykyinen sisältö (tunnus, varmuuskopio, versio, nopeus) listamuodossa.
- **Resepti:** kuva koko leveydellä, sen päällä takaisin-, suosikki- ja muokkauspainike; nimi serif-kirjaimin, kategoria ja tagit, aika ja annosvalitsin, Ainekset ryhmittäin (määrät omassa sarakkeessaan), Ohje numeroituina vaiheina, lähde ja muokkaustiedot. Näyttö pysyy päällä (VR-07).
- **Lomake:** kiinteä yläpalkki, kuva-alue ylimpänä, nimi, annokset ja valmistusaika rinnakkain, kategoria, ainesrivit, ohje, tagit ja lähde. Luonnos ja ristiriitatarkistus toimivat kuten nyt (VR-15, VR-16).

## 4. Tietomallin muutokset

| Muutos | Tallennus | Huomiot |
| --- | --- | --- |
| Valmistusaika | Sarake `total_minutes` (kokonaisluku tai tyhjä), SQL 004 | Tulkinta puhtaana funktiona testeineen. Vanhoilla resepteillä tyhjä; tyhjää ei näytetä. |
| Pääkategoria | Sarake `category` (kiinteästä luettelosta tai tyhjä), SQL 004 | Luettelo on JSON-tiedostona kuten yksiköt. Kuvaton ruutu käyttää kategorian sävyä. |
| Suosikit | Taulu `favorites (user_id, recipe_id)`, SQL 005. RLS: jäsen näkee ja muuttaa vain omat rivinsä. | Käyttäjäkohtaiset: toisen suosikit eivät näy. Seuraavat omalle uudelle puhelimelle. |
| Viimeksi katsotut | Laitteella (`cookbook:recent`) | Ei tietokantaa; laitekohtainen riittää. |
| Ruudukko/lista-valinta | Laitteella (`cookbook:view`) | |
| Teema | Laitteella (`cookbook:theme`) | Oletus vaalea. |
| Varmuuskopio | Muodon versio 2: aika, kategoria ja suosikit | Palautus lukee myös version 1 tiedostot (V5). |

## 5. Vaiheet

Jokainen vaihe päättyy kuten tähän asti: testit tietokoneella, code-reviewer, julkaisu ja iPhone-testi.

| Vaihe | Sisältö | Valmis, kun | Työmäärä |
| --- | --- | --- | --- |
| **V6 Ulkoasu ja navigaatio** | Uudet värit ja fontit, teemavalinta (vaalea oletuksena), alavalikko (Koti, Reseptit, Asetukset), kelluva +-painike, uudet kortit ja kuvaton ruutu, ruudukko/lista, hakukenttä ja suodatinarkki, uusi reseptinäkymä, Koti (viimeksi katsotut, uusimmat). Ei tietokantamuutoksia. | iPhonella: uudet näkymät vaaleana ja tummana, teemavalinta säilyy sovelluksen sulkemisen yli, HS-01–HS-09 lyhyenä uusintatestinä, EV-02 ja EV-03 edelleen rajojen alla (kortit ovat raskaampia). | Suurin vaihe, 1–2 istuntoa |
| **V7 Lomake** | Kiinteä yläpalkki, ainesrivit (uusi rivi itsestään, liittäminen jakaa riveiksi, tulkittu määrä rivin oikeassa reunassa, rivi pysyy yhden rivin korkuisena, väliotsikot), kuva-alue ylhäällä. | iPhonella: reseptin lisäys ja muokkaus, liittäminen, luonnoksen säilyminen. | 1 istunto |
| **V8 Valmistusaika ja kategoriat** | SQL 004 (käyttäjä ajaa), ajan tulkinta testeineen, kategoriat lomakkeeseen, kortteihin, reseptinäkymään ja Reseptit-näkymän riviin, hakuun; varmuuskopio v2. | iPhonella: aika ja kategoria tallentuvat ja näkyvät molemmilla; kategoriasuodatus; varmuuskopion vienti ja palautus. | 1 istunto |
| **V9 Suosikit** | SQL 005 (käyttäjä ajaa), sydän korteissa ja reseptissä, Suosikit-välilehti, Kodin suosikit; varmuuskopioon; `tools/access-check.sh` tarkistaa, ettei toisen suosikit näy. | iPhonella: kummankin suosikit näkyvät vain hänelle ja säilyvät sovelluksen sulkemisen yli. | 1 istunto |

Järjestyksen perusteet: V6 tuo suurimman näkyvän muutoksen ilman tietokantatyötä. Lomake on oma kokonaisuutensa ja helpompi testata erikseen. Uudet kentät (V8) tulevat ennen suosikkeja, koska ne näkyvät korteissa ja ovat yhteisiä. Suosikit (V9) tarvitsevat ainoana uuden taulun käyttöoikeuksineen.

**V5:n testit** kannattaa tehdä ennen V6:n julkaisua. Muuten mahdollinen vika on vaikeampi paikantaa, kun ulkoasu muuttuu samalla.

## 6. Vaatimusmuutokset (hyväksytty 2026-12-19)

- **A2:** suosikit poistetaan rajauksista (nyt "ei … suosikkeja").
- **A3:** "iOS-henkinen" säilyy; lisätään oma väri- ja fonttilinja (tämä ehdotus).
- **A4:** uudet vaatimukset: alavalikko ja kotinäkymä, kortit ja lista/ruudukko, valmistusaika, pääkategoria, suosikit (käyttäjäkohtaiset), viimeksi katsotut.
- **A5:** reseptin tietoihin valmistusaika ja kategoria.
- **A6:** kategoriasuodatus; tagivalikko siirtyy suodatinarkkiin (HS-05 ja HS-08 säilyvät sisällöltään).
- **B3/B4:** SQL 004–005 ja näkymätaulukko.

## 7. Päätökset (2026-12-19)

1. **Kategoriat:** Aamupala, Keitot, Pääruoat, Salaatit, Lisukkeet, Leivonta, Jälkiruoat, Juomat. Yksi pääkategoria reseptiä kohden; tagit hoitavat loput.
2. **Suosikit:** tietokantaan käyttäjäkohtaisesti.
3. **Valmistusaika:** yksi kokonaisaika.
4. **Oletusnäkymä:** ruudukko.
5. **Uusimmat kotinäkymässä:** pidetään.
6. **Käyttäjän lisäykset:** vaalea teema on oletus ja tumma valittavissa asetuksista. Ainesrivit ovat yksirivisiä: mallin ensimmäisessä versiossa tulkinta näkyi rivin alla, jolloin aines näkyi kahdesti ja rivit olivat liian korkeita.
