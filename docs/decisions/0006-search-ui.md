# 0006 Haun ja suodatuksen käyttöliittymä

- Päivä: 2026-12-19
- Tila: Hyväksytty (käyttäjä 19.12.2026). V6 muutti kohtaa 1 (valitut tagit jäävät suodatinarkkiin valittuina) ja korvasi kohdan 5 (Tagit-osio → suodatinarkki): päätös [0009](0009-v6-layout-and-navigation.md). V10 muutti kohtaa 1 (määrät näkyvistä resepteistä, nollatagit himmennettyinä): päätös [0013](0013-v10-tags.md)
- Vaihe: V4
- Vaatimukset: VR-03, HS-01–HS-09, EV-03

## Tilanne

Haun säännöt on toteutettu puhtaina funktioina V1:ssä (päätös 0003). V4 lisää niille käyttöliittymän. Auki jäivät seuraavat kysymykset:

- Lasketaanko tagivalikon määrät kaikista vai näkyvistä resepteistä (HS-08, päätös 0003 jätti tämän V4:lle)?
- Säilyykö haku vain reseptiin siirryttäessä (HS-09) vai myös sovelluksen sulkemisen yli, ja säilyykö järjestyksen valinta?
- Mitä Tyhjennä-painike nollaa?
- Miten EV-03 (alle 100 ms 500 reseptillä) mitataan iPhonella, kun tietokannassa ei ole 500:aa reseptiä?

## Päätös

1. **Tagivalikon määrät lasketaan kaikista resepteistä** (käyttäjän valinta 19.12.2026). Valikossa ovat kaikki käytössä olevat tagit. Ne ovat käyttömäärän mukaisessa järjestyksessä, eniten käytetty ensin ja tasatilanteessa aakkosjärjestyksessä, ja jokaisen kohdalla on niiden reseptien määrä, jotka käyttävät tagia. Haku ja valinnat eivät muuta valikkoa. Valitut tagit eivät ole valikossa, vaan ne näkyvät listan yläpuolella poistettavina (HS-05). Tagien yhdistelmä voi tuottaa tyhjän tuloksen, jolloin lista näyttää "Ei osumia".
2. **Hakutila on muistissa** sovelluksen ollessa käynnissä: hakusana, valitut tagit ja järjestys säilyvät, kun resepti avataan ja palataan listaan (HS-09). Myös listan vierityskohta säilyy (V2:sta lähtien). Tilaa ei tallenneta laitteelle, joten kun iOS sulkee sovelluksen, lista avautuu taas kokonaisena ja uusimmat ensin (VR-03:n oletus). Uloskirjautuminen nollaa tilan.
3. **Tyhjennä poistaa hakusanan ja valitut tagit**, mutta valittu järjestys säilyy, koska se ei rajaa listaa. Painike näkyy vain, kun hakusana tai tagi on valittuna.
4. **Lista päivittyy jokaisella näppäilyllä ilman viivettä** (HS-07). Hakuindeksi rakennetaan uudelleen vain, kun reseptit muuttuvat (lataus, tallennus, poisto), ja näppäily vain hakee indeksistä ja piirtää listan uudelleen. Hakunäppäin sulkee näppäimistön.
5. **Tagivalikko on suljettu kokoontaitettava osio** ("Tagit"), jotta lista näkyy heti. Osion auki- tai kiinni-tila säilyy, kun resepti avataan ja palataan listaan. Järjestyksen valinta ("Uusimmat" / "A–Ö") ja osumien määrä ovat samalla rivillä listan yläpuolella.
6. **EV-03 mitataan sovelluksessa** (Asetukset → Haun nopeus). Mittaus luo muistiin 500 keksittyä reseptiä (`src/core/sample-recipes.ts`). Ne näyttävät tavallisilta resepteiltä: 6–14 ainesosariviä, 3–7 vaihetta, 1–4 tagia ja pikkukuva. Kaikkien pikkukuvana on sama puhelimessa piirretty 400 × 300 px:n JPEG. Reseptejä ei tallenneta, eikä mitään ladata tai lähetetä. Mittaus käy läpi 14 listan päivitystä kolmesti: "kana peru" kirjain kerrallaan, kahden tagin valinta, järjestyksen vaihto ja tyhjennys, jolloin koko 500 reseptin lista piirretään uudelleen. Jokainen päivitys tekee saman työn kuin oikea lista: haku, tagivalikon laskenta, korttien ja pikkukuvien rakennus samalla koodilla (`recipeCard`) ja asettelu. Testilista peittää mittauksen ajan koko näytön, joten näytöllinen kortteja piirretään kuten oikeassa listassa. Kuten oikeassa listassa, näytön lähellä oleva kortti lataa kuvansa (ensimmäinen kierros), ja ladattu kuva näytetään heti muistista (myöhemmät kierrokset). Lisäksi mitataan aika siihen asti, kun selain on piirtänyt seuraavan ruudun. **Kriteeri:** hitain päivitys on näkyvissä alle 100 ms:ssa.

## Vaihtoehdot

| Kysymys | Valittu | Hylätty | Syy |
| --- | --- | --- | --- |
| Tagien määrät (HS-08) | Kaikista resepteistä | Näkyvistä resepteistä (luku = osumien määrä, jos tagi valitaan) | Käyttömäärä tarkoittaa luontevimmin tagin käyttöä koko reseptikirjassa (katselmoinnin havainto). Valikko pysyy samana haun aikana. Näkyvistä lasketut luvut olisivat estäneet tyhjät yhdistelmät, mutta valikko olisi muuttunut joka näppäilyllä. Käyttäjä valitsi kaikista lasketut määrät. |
| Haun säilyminen | Muistissa sovelluksen käynnissä ollessa | Laitteelle (`localStorage`) | HS-09 koskee vain reseptiin siirtymistä. Laitteelle tallennettu haku näyttäisi seuraavalla avauksella rajatun listan, mikä voi hämätä ("missä reseptit ovat?"). |
| Järjestyksen säilyminen | Muistissa, oletus Uusimmat | Laitteelle tallennettu valinta | VR-03 määrittelee oletukseksi "uusimmat ensin". Muutos on helppo tehdä, jos A–Ö halutaan pysyväksi. |
| Päivitys kirjoitettaessa | Jokaisella näppäilyllä | Viive (esim. 150 ms) | Haku 500 reseptillä kestää tietokoneella alle 2 ms, ja viive tekisi listasta hitaamman tuntuisen. Mittaus (kohta 6) näyttää, riittääkö nopeus iPhonella. |
| EV-03:n mittaus | Mittaustyökalu sovelluksessa, keksityt reseptit muistissa | 500 testireseptiä Supabaseen | Testireseptit sekoittaisivat yhteisen reseptikirjan ja vaatisivat siivouksen. Tietokoneen mittaus ei kerro iPhonen nopeutta. |

## Perusteet

Tietokoneella (Node, Vitest) haku ja tagivalikon laskenta 500 keksityllä reseptillä kestää hitaimmillaan noin 1,5 ms, ja hakuindeksin rakennus noin 17 ms kerran latauksen jälkeen. Listan päivityksessä laskentaa raskaampaa on korttien piirto, joten mittaus tehdään iPhonella oikeilla tyyleillä.

iPhonella (käyttäjän mittaus 19.12.2026, kaksi ajoa) hitain päivitys oli näkyvissä 44 ms:ssa molemmilla kerroilla, eli alle EV-03:n 100 ms:n rajan. Näkyviin kuluneen ajan mediaani oli 29 ja 28 ms. Haun ja listan rakennuksen mediaani oli 27 ja 26 ms ja hitain 36 ja 38 ms. Hakuindeksin rakennus kesti 6 ja 9 ms. Viivettä tai korttien uudelleenkäyttöä ei siis tarvita.

## Seuraukset

- Mittaus ei sisällä verkosta tai laitteen välimuistista latausta. Ne tapahtuvat oikeassa listassa päivityksen jälkeen erikseen (päätös 0005, kohta 7). Tagivalikon painikkeita (enintään tagien määrä) ei rakenneta mittauksessa.
- iOS:n virransäästötila rajoittaa ruudunpäivitykset 30:een sekunnissa, mikä lisää näkyviin kuluvaa aikaa. Mittaus tehdään siksi virransäästötila pois päältä.
- Mittaustyökalu jää asetuksiin. Se voidaan poistaa V5:ssä, jos sitä ei enää tarvita.
- Jos iPhonen mittaus ylittää rajan, ensimmäinen keino on piirtää osumien kortit uudelleenkäyttäen jo rakennettuja kortteja, ei viive.
