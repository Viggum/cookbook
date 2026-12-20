# 0009 V6:n toteutustarkennukset: navigaatio, teema, suodatinarkki ja reseptinäkymä

- Päivä: 2026-12-19
- Tila: Hyväksytty 2026-12-19 (V6 hyväksyttiin ilman täyttä iPhone-testiä, ks. PROGRESS.md). V10 muutti kohdan 3 määrät näkyvistä resepteistä laskettaviksi ja lisäsi arkkiin tagin poiston: päätös [0013](0013-v10-tags.md)
- Vaihe: V6
- Vaatimukset: VR-03, VR-05–VR-07, VR-20, VR-21, VR-25, HS-05, HS-07–HS-09, EV-02, EV-03

## Tilanne

Päätös [0008](0008-ui-and-navigation.md) ja [UI_PROPOSAL.md](../UI_PROPOSAL.md) linjaavat uudistuksen ja malli näyttää näkymät. Toteutuksessa piti ratkaista asioita, joita kumpikaan ei määrää: osoitteet, paluu reseptistä, teeman tekninen toteutus, suodatinarkin painikkeiden merkitys, kuvattoman reseptin sävy ennen kategorioita (V8), Kodin osioiden pituus, kuvan rajaus ja EV-02:n mittauskohta. Tämä päätös kirjaa ratkaisut. Osa muuttaa päätöksen [0006](0006-search-ui.md) kohtia 1 ja 5.

## Päätös

1. **Osoitteet ja paluu.** Koti on `#/` ja Reseptit `#/reseptit`. Tuntematon osoite avaa Kodin. Reseptin paluupainike vie siihen välilehteen, josta resepti avattiin, ja uuden reseptin Peruuta sekä poisto palaavat samaan. Kodin ja Reseptien vierityskohta muistetaan (HS-09 laajenee välilehtien vaihtoon). Jo avoimen välilehden napautus vierittää sen alkuun.
2. **Teema.** Värit määritellään kerran CSS:n `light-dark()`-funktiolla. Valinta asettaa `<html>`-elementille `data-theme`-arvon, joka valitsee `color-scheme`-arvon: vaalea, tumma tai molemmat (Järjestelmä). Tallennusavain on `cookbook:theme`, ja tunnistamaton arvo luetaan vaaleaksi. Selaimen teemaväri (`theme-color`) asetetaan sivun taustan mukaan. Manifestin väri on vaalea tausta `#F1F3EF`.
3. **Suodatinarkki** on `<dialog>`. Arkissa ovat järjestys ja kaikki tagit määrineen (HS-08). **Valittu tagi jää paikalleen valittuna**, ja sen saa pois uudella napautuksella. Se näkyy myös listan yläpuolella poistettavana (HS-05). Tämä muuttaa päätöksen 0006 kohtaa 1, jonka mukaan valitut tagit poistuivat valikosta. Arkin Tyhjennä poistaa valitut tagit, ja järjestys säilyy. Listan yläpuolen Tyhjennä näkyy haettaessa ja poistaa hakusanan ja tagit (0006 kohta 3 ennallaan). Suodatinpainikkeen merkissä on valittujen tagien määrä, ja A–Ö lasketaan siihen yhtenä, kuten mallissa. Alapainike kertoo tulosten määrän ("Näytä 5 reseptiä") ja sulkee arkin. Arkki sulkeutuu myös tummennettua aluetta napauttamalla. Tämä korvaa päätöksen 0006 kohdan 5 kokoontaitettavan Tagit-osion.
4. **Kortit.** Ruudukko on kaksipalstainen. Kortissa ovat kuva, nimi, annosmäärä ja kaksi ensimmäistä tagia sekä "+N". Valmistusaika tulee V8:ssa. Listamuodossa on sama tieto pienen kuvan vieressä. Kuvaton resepti näyttää alkukirjaimensa isolla serif-kirjaimella. Ennen kategorioita (V8) ja kategoriattomalla reseptillä ruudun sävy on korostusvärin vaalea sävy (`--tint-none`). Valinta on laitteella avaimella `cookbook:view`.
5. **Koti** näyttää 3 viimeksi katsottua ja 3 uusinta reseptiä, kuten hyväksytty malli. Laitteelle (`cookbook:recent`) säilytetään 10 viimeksi avattua tunnistetta, jotta poistettu resepti ei lyhennä osiota. Poistetut ohitetaan. Hakukenttä on painike, joka avaa Reseptit-välilehden ja näppäimistön samalla napautuksella (iOS avaa näppäimistön vain napautuksen aikana). Tallentamattomat muokkaukset ja latausvirhe näkyvät sekä Kodissa että Resepteissä, ja vetämällä alas voi päivittää kummassakin.
6. **Reseptinäkymä.** Kuva rajataan 4:3-muotoon (`object-fit: cover`). Korkeus on enintään 60 % näytöstä, ja kuva ulottuu näytön yläreunaan asti. Kuvaton resepti näyttää 180 px:n alkukirjainruudun. Ainesten määrät ja yksiköt ovat omassa sarakkeessaan. Sarake on ryhmän leveimmän määrän levyinen, ja määrättömän rivin sarake jää tyhjäksi. Jako tehdään puhtaalla funktiolla `scaleIngredientParts` (`src/core/scale.ts`). Kertoimella 1 sarakkeessa on rivin alku sellaisena kuin se kirjoitettiin, joten A5:n "alkuperäinen rivi sellaisenaan" säilyy. Annosmäärän voi edelleen kirjoittaa, ja Alkuperäinen-painike säilyy (VR-06). Tagit ovat tekstirivinä nimen alla.
7. **Asetukset.** Ulkoasu-osio on ylimpänä. Muu sisältö on ennallaan ryhmiteltynä, ilman mallin alasivuja.
8. **Mittaukset.** EV-02 mitataan ensimmäiseen reseptit näyttävään näkymään asti, eli V6:sta lähtien Kotiin, ja teksti on "reseptit näkyivät … s". Koti piirtää vain muutaman kortin. Siksi myös Reseptit-välilehden ensimmäinen piirto ajastetaan erikseen napautuksesta valmiisiin kortteihin ("Reseptit-välilehden piirto: … s"). **2 sekunnin raja koskee kumpaakin erikseen** (käyttäjä hyväksyi 19.12.2026), ja EV-02:n sanamuoto on päivitetty. Hylätyt vaihtoehdot olivat raja vain Kodille sekä raja Kodin ajalle ja välilehden piirrolle yhteensä. Käyttäjän mukaan raja ei ole kriittinen. EV-03:n mittaus piirtää Reseptit-välilehden oletusnäkymän ruudukkokortit samalla koodilla kuin oikea lista.
9. **Lomake** sai V6:ssa vain uudet värit ja fontit. Rakenne uudistetaan V7:ssä.

## Vaihtoehdot

| Kysymys | Valittu | Hylätty | Syy |
| --- | --- | --- | --- |
| Teeman värit | `light-dark()` ja `color-scheme` | Kolme erillistä väriluetteloa (vaalea, tumma, järjestelmän tumma) | Jokainen väri on yhdessä paikassa. iOS 26 tukee funktiota (Safari 17.5:stä alkaen), ja lomakekentät seuraavat samaa tilaa. |
| Teeman asetus ennen ensimmäistä piirtoa | Sovelluksen skripti asettaa teeman käynnistyessään | Pieni skripti `<head>`-osassa | CSP kieltää sivun sisäiset skriptit. Tumman valinneella voi välähtää vaalea tausta latauksen ajan (tunnettu rajoite, tarkistetaan iPhonella). |
| Valitut tagit arkissa | Paikallaan valittuina | Pois valikosta (0006) | Arkissa valinta ja poisto tehdään samasta painikkeesta. Tagien järjestys ei hypi valittaessa. |
| Paluu reseptistä | Siihen välilehteen, josta resepti avattiin | Aina Reseptit-välilehteen | Resepti avataan usein Kodista. |
| Kuvan rajaus | 4:3, rajattu | Koko kuva (`contain`, kuten V5) | Malli ja tavalliset ruokasovellukset käyttävät rajattua kuvaa, ja korkea pystykuva veisi koko näytön. Koko kuvaa ei näe. Kuvan napautus koko näytölle lisätään tarvittaessa myöhemmin. |
| Kodin osioiden pituus | 3 + 3 (malli) | 5 + 5 | Malli on hyväksytty. Arvot ovat vakioina `src/views/home.ts`:ssä, joten niitä on helppo muuttaa. |

## Perusteet

- Paluu lähtövälilehteen ja vierityskohdan muistaminen jatkavat HS-09:n periaatetta, jonka mukaan käyttäjä palaa siihen, mistä lähti.
- Arkin painikkeet koskevat vain arkin sisältöä. Listan yläpuolen Tyhjennä toimii kuten V4:ssä.
- Määräsarakkeen jako on puhdas funktio ominaisuustesteineen: osat yhdessä antavat saman rivin kuin skaalaus (A5).

## Seuraukset

- V6:n hyväksymistesti on `docs/DEVELOPMENT.md`:ssä. V4:n testiohje kuvaa vanhaa Tagit-osiota, ja haun uusintatesti tehdään V6:n ohjeella.
- Valmistusaika ja kategoria (V8) lisäävät korttiin ajan sekä kuvattomaan ruutuun kategorian nimen ja sävyn. Suosikit (V9) lisäävät alavalikkoon neljännen välilehden ja Kotiin suosikit.
