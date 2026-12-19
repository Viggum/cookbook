# 0004 Muokkaus, luonnokset ja ristiriidat

- Päivä: 2026-12-19
- Tila: Hyväksytty (käyttäjä 19.12.2026)
- Vaihe: V2
- Vaatimukset: VR-04, VR-14, VR-15, VR-16, VR-19, EV-01

## Tilanne

Vaatimukset kertovat, mitä muokkauksessa pitää tapahtua, mutta eivät kerro, miten luonnos säilytetään, mitä tapahtuu, jos toinen käyttäjä poistaa reseptin kesken muokkauksen, ja miten lista päivittyy iPhonen kotinäyttösovelluksessa.

## Päätös

1. **Luonnos tallennetaan joka muutoksella.** Luonnos tallentuu laitteen `localStorage`en avaimella `cookbook:draft:<reseptin id | new>`. Mukana tallentuu `updated_at`-arvo siltä hetkeltä, jolloin muokkaus alkoi. Luonnos poistuu, kun tietokanta on vahvistanut tallennuksen, kun käyttäjä hylkää muutokset tai kun lomake on taas alkuperäisen kaltainen. Lista näyttää tallentamattomat luonnokset "Jatka"-painikkeen kanssa.
2. **Ristiriidan tunnistus (VR-15) perustuu luonnoksen `updated_at`-arvoon.** Ehdollinen päivitys tunnistaa ristiriidan myös silloin, kun iOS on sulkenut sovelluksen välillä ja luonnos palautetaan myöhemmin.
3. **Toisen käyttäjän välillä poistama resepti tallennetaan uutena.** Ensin kysytään sama varmistus kuin ristiriidassa ("muuttanut tai poistanut"). Kirjoitettu teksti ei siis katoa.
4. **Vain Tallenna-painike tallentaa.** Näppäimistön "Siirry"-painike ei lähetä lomaketta, ja tagikentässä rivinvaihto lisää tagin.
5. **Lista päivitetään omalla vetoeleellä ja aina, kun sovellus palaa näkyviin** (`visibilitychange`). Kotinäyttösovelluksessa iOS ei tarjoa vetopäivitystä itse.
6. **Muokattavaa lomaketta ei piirretä uudelleen kesken kirjoittamisen.** Tietojen päivittyminen taustalla ei muuta lomaketta, ja ristiriita ratkaistaan vasta tallennettaessa.

## Vaihtoehdot

| Vaihtoehto | Hyödyt | Haitat |
| --- | --- | --- |
| Luonnos `localStorage`en joka muutoksella (valittu) | Säilyy iOS:n sulkiessa sovelluksen; yksinkertainen | Kirjoitus joka näppäilyllä (pieni JSON, ei merkitystä) |
| Luonnos vain `pagehide`/`visibilitychange`-tapahtumassa | Vähemmän kirjoituksia | iOS ei aina lähetä tapahtumaa ennen sulkemista |
| Poistettu resepti: tallennus epäonnistuu | Ei "herätä" poistettua | Kirjoitettu teksti jää vain luonnokseen; käyttäjä ei tiedä mitä tehdä |
| Ristiriita: yhdistetään muutokset | Ei valintaa | Monimutkainen, ei vaadittu (VR-15 pyytää valinnan) |

## Perusteet

Tavoite 1 (reseptit tallessa) painaa eniten. Kirjoitetun tekstin menettäminen on pahempi kuin se, että poistettu resepti palaa käyttäjän vahvistuksen jälkeen.

## Seuraukset

- Luonnoksissa on reseptitekstiä laitteella. Ne ovat saman alkuperän alla `cookbook:`-etuliitteellä, eivätkä ne päädy repositorioon.
- Uloskirjautuminen ei poista luonnoksia. Molemmat käyttäjät näkevät joka tapauksessa kaikki reseptit.
