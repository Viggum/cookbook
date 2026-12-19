# 0008 Ulkoasu- ja navigaatiouudistus

- Päivä: 2026-12-19
- Tila: Hyväksytty (käyttäjä hyväksyi suunnan ja kohdat 1–6 19.12.2026; vaiheiden toteutustarkennukset kirjataan omiin päätöksiinsä)
- Vaihe: V6–V9
- Vaatimukset: A2, A3, VR-03, VR-08, VR-20–VR-25, A5, HS-10

## Tilanne

V5:n jälkeen sovellus toimi, mutta ulkoasu oli yksinkertainen lista. Käyttäjä halusi visuaalisen päivityksen ja kokosi referenssikuvia ja muistiinpanoja (vain käyttäjän koneella, `design/references/`, ei repositoriossa). Toiveet: kuvalliset kortit, alavalikko, kotinäkymä, pääkategoriat, käyttäjäkohtaiset suosikit, parempi lisäyslomake ja lista/ruudukko-valinta. Suosikit oli rajattu pois A2:ssa, joten uudistus muuttaa hyväksyttyjä vaatimuksia.

## Päätös

Toteutetaan [UI_PROPOSAL.md](../UI_PROPOSAL.md):n mukainen uudistus vaiheissa V6–V9. Malli on [design/mockup/index.html](../../design/mockup/index.html). Pääkohdat:

1. **Tyyli:** iOS:n omat rakenteet, serif-otsikot (`ui-serif`, iPhonella New York) ja kuusenvihreä korostusväri. Ei ladattavia fontteja. Kuvaton resepti näytetään alkukirjaimena kategorian sävyllä.
2. **Teema:** vaalea on oletus; Asetuksissa Vaalea, Tumma tai Järjestelmä. Valinta laitteella (`cookbook:theme`). Tähän asti teema seurasi järjestelmää.
3. **Navigaatio:** alavalikko Koti, Reseptit, Suosikit, Asetukset ja kelluva +-painike oikeassa alakulmassa.
4. **Kategoriat:** Aamupala, Keitot, Pääruoat, Salaatit, Lisukkeet, Leivonta, Jälkiruoat, Juomat; yksi reseptiä kohden, sarakkeessa `category`.
5. **Valmistusaika:** yksi kokonaisaika minuutteina (`total_minutes`), kirjoitetaan vapaasti ja tulkitaan puhtaalla funktiolla.
6. **Suosikit:** käyttäjäkohtaisesti tietokannassa (taulu `favorites`, RLS rajaa omiin riveihin), mukana varmuuskopiossa.
7. **Koti:** suosikit, viimeksi katsotut (laitteella, `cookbook:recent`) ja uusimmat.
8. **Reseptit:** oletuksena ruudukko, valinta laitteella (`cookbook:view`); tagit, järjestys ja määrät suodatinarkissa.
9. **Lomake:** kiinteä yläpalkki; ainesosat yksi tekstikenttä riviä kohden, ja tulkittu määrä näkyy pienenä merkkinä rivin oikeassa reunassa, jotta rivi pysyy yhden rivin korkuisena.

## Vaihtoehdot

| Vaihtoehto | Hyödyt | Haitat |
| --- | --- | --- |
| Ainesosille erilliset määrä-, yksikkö- ja ainekentät (referenssit) | Ei jäsennystä | Hidas puhelimella; liittäminen ei toimi; rikkoo A5:n "alkuperäinen rivi tallessa" |
| Yksi kenttä, tulkinta rivin alla (mallin ensimmäinen versio) | Tulkinta näkyy kokonaan | Aines näkyy kahdesti ja rivit ovat liian korkeita; käyttäjä hylkäsi |
| **Yksi kenttä, määrä merkkinä rivin reunassa** | Matala rivi, tulkinta silti näkyvissä (VR-09) | Aineen nimen tulkinta ei näy; se on rivin teksti sellaisenaan |
| Suosikit vain laitteella | Ei tietokantamuutosta | Katoavat puhelimen vaihtuessa; eivät ole varmuuskopiossa |
| **Suosikit tietokannassa käyttäjäkohtaisesti** | Säilyvät; varmuuskopioitavat | Uusi taulu ja RLS-sääntö, jonka pitää rajata käyttäjään |
| Useampi kategoria reseptiä kohden | Joustava | Päällekkäinen tagien kanssa; kuvattoman ruudun sävy epäselvä |
| Kategoriat ikoniruudukkona (referenssit) | Näyttävä | Vie puoli näyttöä ja vaatii ikonit |
| Teema järjestelmän mukaan (ennen) | Ei asetusta | Käyttäjä haluaa vaalean oletukseksi |

## Perusteet

- Ruokasovelluksessa kuva tunnistetaan nopeammin kuin nimi, mutta kuvattomia reseptejä on paljon; kuvaton ruutu estää ruudukkoa näyttämästä rikkinäiseltä.
- Alavalikko ja alakulman +-painike ovat yhden käden ulottuvilla (EV-06).
- Uudet kentät ja suosikit ovat omissa vaiheissaan, jotta ulkoasumuutos (V6) ei sekoitu tietokantamuutoksiin, ja jokainen SQL-muutos testataan erikseen.

## Seuraukset

- Uudet SQL-tiedostot 004 (V8) ja 005 (V9), jotka käyttäjä ajaa. Luonnokset ovat B3:ssa.
- Varmuuskopion muoto 2 (V8), joka lukee myös version 1.
- `tools/access-check.sh` laajennetaan V9:ssä suosikkitaulun tarkistuksella.
- Korttien kuvat kasvattavat listan työtä; EV-02 ja EV-03 mitataan uudelleen V6:ssa.
- Teemavalinta korvaa järjestelmän mukaisen tilan oletuksena (A3 muutettu).
