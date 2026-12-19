# 0005 Kuvat: tallennus, välimuisti ja luonnos

- Päivä: 2026-12-19
- Tila: Hyväksytty (käyttäjä 19.12.2026)
- Vaihe: V3
- Vaatimukset: VR-12, VR-13, VR-16, EV-01, EV-04, EV-05, TS-03, TS-06

## Tilanne

B2 ja B3 kertovat kuvien pääratkaisut: pakkaus selaimessa kahteen kokoon, tiedostonimet `<resepti-id>/<uuid>.jpg` ja `<resepti-id>/<uuid>_thumb.jpg` sekä järjestys "kuva ensin, tietue sitten, vanha kuva poistetaan onnistumisen jälkeen". Auki jäivät seuraavat kysymykset:

- Mistä uuden reseptin tunniste saadaan ennen tietueen tallennusta?
- Mitä korvaava tallennus (VR-15) tekee kuvalle, jota käyttäjä ei muuttanut?
- Mistä tiedetään, mitkä vanhat tiedostot poistetaan?
- Miten yksityiset kuvat näytetään ja säilytetään laitteella?
- Säilyykö valittu kuva luonnoksessa?

## Päätös

1. **Uuden reseptin tunniste luodaan puhelimessa** (`crypto.randomUUID()`) ja annetaan lisäyksessä. Tietokannan oletusarvo `gen_random_uuid()` jää varalle. Jos toinen käyttäjä on poistanut reseptin muokkauksen aikana, resepti tallennetaan uudelleen samalla tunnisteella (vrt. päätös 0004, kohta 3).
2. **Kuvasarakkeet kirjoitetaan vain, kun kuva muuttuu.** Kun kuva säilyy ennallaan, päivitys ei koske sarakkeisiin `image_path` ja `thumb_path` lainkaan, ei myöskään korvaavassa tallennuksessa. Muuten korvaus voisi palauttaa viittauksen kuvaan, jonka toinen käyttäjä on jo vaihtanut ja poistanut.
3. **Poistettavat tiedostot luetaan tietokannasta juuri ennen päivitystä.** Kun kuva vaihtuu tai poistetaan, nykyiset polut haetaan juuri ennen ehdollista päivitystä ja korvaavassa tallennuksessa uudelleen juuri ennen korvausta. Tiedostot poistetaan vasta, kun tietokanta on vahvistanut tallennuksen, ja vain jos uusi tietue ei enää käytä niitä. Reseptin poisto palauttaa poistetun rivin polut, ja tiedostot poistetaan niiden perusteella rivin poiston jälkeen. Jos tiedostojen poisto epäonnistuu, tallennus on silti onnistunut, ja säiliöön jää käyttämätön tiedosto.
4. **Lähetetty kuva poistetaan virheen jälkeen vain, kun tiedetään, ettei tietue käytä sitä.** Tietokanta on voinut tallentaa rivin, vaikka vastaus katosi matkalla (esim. verkkokatko tai iOS keskeyttää sovelluksen). Siksi lähetetyt tiedostot poistetaan virheen jälkeen vain, kun uusi luku tietokannasta vahvistaa, ettei rivi viittaa niihin. Jos luku ei onnistu, tiedostot jäävät säiliöön. Peruutetussa ristiriidassa rivi ei muuttunut, joten tiedostot poistetaan aina (katselmoinnin havainto V3).
5. **Kuvat haetaan kirjautuneena ja näytetään `blob:`-osoitteina.** Kuva ladataan supabase-js:n `download`-kutsulla istunnon tunnisteella. Julkisia eikä allekirjoitettuja linkkejä käytetä (TS-03). CSP:n `img-src` on `'self' blob:`, eikä muita kuvalähteitä sallita.
6. **Laitteen välimuisti on sivun Cache API** (välimuisti `cookbook-images`, avaimena kuvan polku). Service worker ei tallenna kuvia, eikä uuden version käyttöönotto tai asetusten "Asenna uusin versio uudelleen" -painike poista tätä välimuistia. Sovelluksen poistaminen kotinäytöltä poistaa sen. Tiedostonimet eivät koskaan muutu, joten tallennettu kopio ei vanhene. Lähettäjä tallentaa lähettämänsä kuvan suoraan välimuistiin, joten sitä ei ladata takaisin. Jokaisen onnistuneen listan latauksen jälkeen välimuistista poistetaan kuvat, joita mikään resepti ei enää käytä.
7. **Listan pikkukuvat ladataan, kun kortti on alle 300 px:n päässä näkyvästä alueesta** (`IntersectionObserver`). Muistissa pidetään kaikki listan pikkukuvat mutta vain kolme viimeisintä täysikokoista kuvaa.
8. **Pakkauksen laatuportaat:** kuvalle JPEG-laadut 0,85 → 0,5 ja pikkukuvalle 0,8 → 0,5. Ensimmäinen raja-arvon alittava laatu valitaan (400 000 tavua ja 40 000 tavua, 1 kt = 1000 tavua). Jos mikään laatu ei alita rajaa, käytetään pienintä tulosta, kunhan se mahtuu säiliön 1 MiB:n rajaan. Lomake näyttää tulokseksi pikselikoot ja kilotavut, ja niistä EV-04 todennetaan iPhonella.
9. **Valittu kuva säilyy luonnoksessa (VR-16).** Pakatut tiedostot tallennetaan välimuistiin `cookbook-draft-images` luonnoksen avaimella, ja tekstiluonnokseen merkitään valinta (`keep`/`remove`/`new`). Kuva poistuu luonnoksen mukana. Jos kuva on kadonnut, lomake kertoo sen ja säilyttää tallennetun kuvan. V2:n luonnos ilman valintaa luetaan muodossa `keep`.

## Vaihtoehdot

| Vaihtoehto | Hyödyt | Haitat |
| --- | --- | --- |
| Tunniste puhelimessa (valittu) | B3:n polku ja EV-01:n järjestys toteutuvat sellaisinaan | Lisäyksessä annetaan tunniste itse |
| Ensin tyhjä tietue, sitten kuva | Tunniste tietokannasta | Rikkoo EV-01:n järjestyksen; keskeytys jättää kuvattoman tietueen |
| Kuvat ilman reseptikansiota | Ei tarvitse tunnistetta | Poikkeaa B3:sta; varmuuskopio ja siivous vaikeampia |
| Allekirjoitetut osoitteet `<img src>`:ssä | Selaimen oma välimuisti, ei `blob:`-sääntöä | Aikarajoitettu julkinen linkki (TS-03), osoite vaihtuu joka kerta, joten selain ei pysty käyttämään välimuistia |
| Service worker välimuistina | Kuvat myös `<img>`-pyynnöille | Service worker tarvitsisi istunnon tunnisteen; monimutkaisempi |
| Vanhat polut muokkauksen alusta | Ei lisäpyyntöä | Väärät polut, jos toinen käyttäjä vaihtoi kuvan välissä |
| Kuva vain muistissa (ei luonnokseen) | Yksinkertaisempi | VR-16 ei täyty kuvan osalta, jos iOS sulkee sovelluksen |

## Perusteet

Tavoite 1 (reseptit tallessa): tallennus ei koskaan jätä tietuetta osoittamaan poistettuun tiedostoon. Pahin seuraus on säiliöön jäävä käyttämätön tiedosto, joka vie vähän tilaa eikä näy käyttäjälle. Tavoite 3 (maksuttomuus): välimuisti ja laiska lataus pitävät siirron kaukana 5 Gt:n kuukausirajasta (EV-05).

## Seuraukset

- Laitteella on kuvia kahdessa `cookbook`-alkuisessa välimuistissa. Uloskirjautuminen vapauttaa kuvat muistista mutta ei poista välimuisteja (vrt. luonnokset, päätös 0004).
- Lisäyksen kaksoiskappaleriski (V2:n katselmointi) ei muutu: tunniste luodaan jokaisella tallennusyrityksellä uudelleen. Kadonneen vastauksen jälkeen ensimmäinen kappale säilyttää kuvansa (kohta 4).
- Jos toinen käyttäjä poisti reseptin muokkauksen aikana ja muokkaus tallennetaan kuva ennallaan, resepti palaa ilman kuvaa, koska poisto vei kuvatiedostot. Käyttäjä on jo vahvistanut tallennuksen kysymyksessä "muuttanut tai poistanut", ja kuvan voi lisätä uudelleen.
- Jo vaihdettujen kuvien muistiosoitteet vapautuvat vasta uloskirjautuessa. Kahden käyttäjän määrillä tällä ei ole merkitystä.
- Kuvan kääntö oikein päin ja iPhonen kuvamuotojen luku riippuvat Safarin `createImageBitmap`-toteutuksesta (B7). Ne todennetaan iPhonella pysty- ja vaakakuvilla.
- Erittäin suurten kuvien (esim. 48 megapikselin kuvat uudemmista iPhoneista) purku vie paljon muistia. Testataan, jos toisella käyttäjällä on sellainen puhelin.
