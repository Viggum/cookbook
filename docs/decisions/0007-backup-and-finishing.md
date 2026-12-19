# 0007 Varmuuskopio, näytön päällä pito ja V5:n testaus

- Päivä: 2026-12-19
- Tila: Ehdotettu
- Vaihe: V5
- Vaatimukset: VR-07, VR-18, EV-01, EV-02, EV-06, B6, B7, B8

## Tilanne

VR-18 vaatii, että kaikki reseptit ja kuvat voi viedä yhteen ZIP-tiedostoon ja palauttaa tyhjään tietokantaan. Lisäksi B8:n mukaan poistetun reseptin voi palauttaa vain varmuuskopiosta. Auki olivat seuraavat kysymykset:

- Mitä palautus tekee, jos tietokannassa on jo reseptejä?
- Säilyvätkö tunnisteet, ajat ja tekijät, kun `created_by` ja `updated_by` viittaavat projektin omiin käyttäjiin (`auth.users`)?
- Miten tiedosto tallennetaan iPhonella kotinäytön sovelluksesta?
- Miten B6:n kriteerit "Varmuuskopio toimii" ja "Nopeus" (EV-02, 200 reseptiä) todennetaan iPhonella?

## Päätös

1. **Tiedosto.** ZIP-tiedosto `reseptikirja-VVVV-KK-PP.zip`, jossa on kaksi osaa:
    - `recipes.json` sisältää kentät `format` (`cookbook-backup`), `version` (1), `exported_at`, `app_version`, `members` (käyttäjätunniste ja näyttönimi) ja `recipes`. Reseptit ovat tietokannan rivejä sellaisinaan, eli sarakkeiden nimet ovat samat kuin taulussa ja ainesosarivit alkuperäisine teksteineen.
    - `images/<image_path>` sisältää JPEG-kuvat pakkaamattomina, koska ne on jo pakattu. JSON-osa pakataan.

    Muoto on tavallista JSONia ja JPEG-kuvia (B7). Tiedosto tehdään ja luetaan `fflate`-kirjastolla (0.8.4, MIT, ei riippuvuuksia, suunnitelmassa hyväksytty) puhelimen muistissa ilman workeria, koska CSP ei salli `blob:`-workereita.
2. **Vienti** lukee reseptit uudelleen tietokannasta eikä käytä muistissa olevaa listaa. Kuvat se hakee laitteen välimuistista ja Supabasesta, ja ladatut kuvat jäävät välimuistiin (EV-05). Mikä tahansa virhe keskeyttää viennin. Vienti vaatii kaksi napautusta: ensin **Tee varmuuskopio** ja sitten **Tallenna varmuuskopio**. iOS avaa jakovalikon vain heti napautuksen jälkeen, ja kuvien haku kestää kauemmin. Jakovalikosta valitaan "Tallenna tiedostoihin". Jos selain ei osaa jakaa tiedostoja, se lataa tiedoston.
3. **Palautus lisää vain puuttuvat reseptit** (käyttäjän valinta 19.12.2026). Palautettavia ovat tiedoston reseptit, joiden tunnistetta ei ole tietokannassa. Muihin ei kirjoiteta. Ennen kirjoittamista kysytään vahvistus määrineen. Tunniste, luontiaika ja muokkausaika säilyvät, koska lisäys ei käynnistä `touch_recipe`-triggeriä. Kuvat lähetetään samoille poluille, ja jo olemassa oleva tiedosto kelpaa, koska nimiä ei koskaan käytetä toiselle kuvalle (B3). Palautus toimii kuten tallennus (EV-01): kuvat ensin ja rivi sitten. Jos rivin tallennus epäonnistuu, sen kuvat poistetaan vain, kun tietokanta vahvistaa, ettei rivi käytä niitä (päätös 0005, kohta 4). Ensimmäinen virhe pysäyttää palautuksen, ja saman tiedoston palautus uudelleen jatkaa siitä, koska jo palautetut ohitetaan.
4. **Käyttäjätunnisteet.** Tunniste säilyy, jos se kuuluu tämän projektin jäsenelle. Muuten käytetään jäsentä, jolla on sama näyttönimi (vain jos nimi on yksiselitteinen). Muussa tapauksessa tekijäksi tulee palauttava käyttäjä. Uuteen projektiin palautettaessa jäsenille annetaan siis samat näyttönimet kuin vanhassa.
5. **Tiedosto on epäluotettava syöte.** Palautus tarkistaa seuraavat asiat:
    - muoto ja versio
    - UUID-muotoiset tunnisteet
    - nimen pituus 1–200 merkkiä ja annosmäärä 1–99
    - aikaleimat
    - kuvapolut: polku on reseptin omassa kansiossa ja pikkukuva kuuluu samaan kuvaan

    Tiedostosta puretaan vain `recipes.json` ja enintään 1 MiB:n `.jpg`-tiedostot, ja kuvan JPEG-muoto tarkistetaan alkutavuista. Virheellinen resepti ohitetaan, ja ohitettujen määrä kerrotaan. Jos reseptin kuva puuttuu tiedostosta, resepti palautetaan ilman kuvaa, ja siitäkin kerrotaan.
6. **Näyttö päällä (VR-07)** pidetään Screen Wake Lock -rajapinnalla vain reseptinäkymässä. Selain vapauttaa lukon, kun sovellus menee taustalle, joten lukkoa pyydetään uudelleen sovelluksen palatessa. Jos rajapinta puuttuu tai selain kieltäytyy, näyttö lukittuu tavalliseen tapaan, eikä virheilmoitusta näytetä.
7. **EV-02 mitataan sovelluksessa** (käyttäjän valinta). Kun sovellus avataan suljetusta tilasta tallennetulla istunnolla, se mittaa ajan avaamisesta (`performance.now()`) siihen, kun ensimmäinen ladattu lista on piirretty. Tulos näkyy kohdassa Asetukset → Nopeus. Testiä varten SQL-editorissa lisätään 200 tekstireseptiä tagilla `ev02-testi`, ja ne poistetaan mittauksen jälkeen (`docs/DEVELOPMENT.md`).
8. **B6:n "Varmuuskopio toimii" todennetaan iPhonella oikeassa projektissa** (käyttäjän valinta 19.12.2026): vienti, testireseptien poisto ja palautus. Tyhjään testiprojektiin palautusta ei tehdä. Tyhjään kantaan palautus ja käyttäjätunnisteiden vastaavuus testataan tietokoneella korvikerajapinnalla (**T**). Valinta on poikkeama B6:sta, ja se on kirjattu B6:een.
9. **V4:n hakumittaus säilyy** asetuksissa (käyttäjän valinta).
10. **Ulkoasu (EV-06).** Punainen vaihdetaan iOS:n saavutettavaan punaiseen (`#d70015`, tummassa tilassa tekstinä `#ff6961`), jolloin kontrasti on vähintään 4,5:1. Näppäimistöllä liikuttaessa kohdistus näkyy, ja "Vähennä liikettä" -asetus poistaa siirtymäanimaation. iOS:n sininen (`#007aff`, valkoista vasten 4,0:1) säilyy, koska vaatimus on iOS-henkinen ulkoasu (A3).

## Vaihtoehdot

| Kysymys | Valittu | Hylätty | Syy |
| --- | --- | --- | --- |
| Palautus, kun reseptejä on jo | Lisää puuttuvat, ei korvaa | Vain tyhjään kantaan | Poistetun reseptin palautus (B8) ja keskeytyneen palautuksen jatkaminen toimivat samalla säännöllä. Mitään olemassa olevaa ei voi menettää. |
| Palautus, kun reseptejä on jo | – | Korvaa samalla tunnisteella | Vanha varmuuskopio voisi kumota uudemmat muokkaukset huomaamatta (tavoite 1). |
| Tekijät uudessa projektissa | Jäsen, sitten näyttönimi, sitten palauttaja | Uudet tunnisteet aina palauttajalle | Näyttönimellä muokkaustiedot säilyvät oikeina, ja palautus ei koskaan kaadu viiteeheyteen. |
| Tallennus iPhonella | Jakovalikko (Tallenna tiedostoihin) | Pelkkä `download`-linkki | Kotinäytön sovelluksessa jakovalikko on iOS:n tapa tallentaa tiedosto. Lataus jää muiden selainten varalle. |
| Kuvat ZIPissä | Alkuperäiset polut | Uudet nimet palautuksessa | Sama polku tekee palautuksesta toistettavan, eikä tietueen kuvaviittauksia tarvitse muuttaa. |
| Palautustesti (B6) | iPhone, oikea projekti | Tyhjä Supabase-testiprojekti tietokoneen selaimella | Käyttäjän valinta: testiprojektin luonti ja käyttäjät olisivat erillinen työ, ja iPhonen sovellus on aina kytketty oikeaan projektiin. |

## Perusteet

Tietokoneella (Vitest) korvikerajapinnoilla on todennettu seuraavat asiat:

- vienti ja palautus tyhjään projektiin tuottavat samat rivit (myös aikaleimat mikrosekunnin tarkkuudella) ja tavulleen samat kuvatiedostot
- olemassa olevaan reseptiin ei kirjoiteta
- kuvat tallennetaan ennen riviä
- keskeytynyt palautus jatkuu uudelleen palautettaessa
- kadonneen vastauksen jälkeen kuvat säilyvät
- virheelliset tiedostot ja reseptit hylätään

Testien kyky kaatua on varmistettu 9 tilapäisellä rikkomisella.

## Seuraukset

- Koko ZIP-tiedosto on puhelimen muistissa, sekä viedessä että palauttaessa. Noin 100 kuvallista reseptiä vie noin 45 Mt. Satojen kuvallisten reseptien muistinkäyttöä ei ole testattu. Jos raja tulee vastaan, vienti jaetaan osiin.
- Varmuuskopiossa ovat reseptit, jäsenten näyttönimet ja käyttäjätunnisteet salaamattomina. Se säilytetään omassa iCloud Drivessa tai muussa yksityisessä paikassa, ei koskaan repositoriossa (TS-04; `.gitignore` estää `*.zip`- ja `backups/`-tiedostot).
- Jos kuvatiedosto puuttuu säiliöstä, vienti ei onnistu, ja virheilmoitus nimeää reseptin. Kuvan voi silloin poistaa reseptistä tai vaihtaa. Jos tietokanta hylkää palautettavan rivin, palautus pysähtyy ja nimeää reseptin.
- Reseptit luetaan yhdellä kyselyllä, ja Supabasen rajapinta palauttaa oletuksena enintään 1 000 riviä. Yli 1 000 reseptillä sekä lista että varmuuskopio jäisivät vajaiksi. Raja on kaukana nykyisestä käytöstä, ja B8:n mukaan yli 2 000 reseptillä siirrytään joka tapauksessa tietokantahakuun, joten lukeminen osissa tehdään silloin.
- Jos rivin palautus epäonnistuu, myös kuvatiedostot, jotka olivat jo säiliössä samalla polulla, poistetaan. Ne kuuluvat reseptille, jota ei ole kannassa, joten ne ovat käyttämättömiä. Ainoa poikkeus on se, että molemmat palauttavat saman reseptin täsmälleen yhtä aikaa. Silloin toisen juuri lähettämä kuva voi kadota, ja reseptin palautus toistetaan.
- Palautus ei poista eikä korjaa mitään. Muokatun reseptin vanha versio saadaan takaisin vain poistamalla resepti ensin ja palauttamalla se sitten.
- Uuteen projektiin palautettaessa SQL-tiedostot 001–003 ajetaan ensin, ja jäsenille annetaan samat näyttönimet kuin vanhassa projektissa.
