# Reseptikirja

Kahden käyttäjän yhteinen reseptikirja iPhonen kotinäytölle asennettavana PWA-sovelluksena. Molemmat lisäävät, muokkaavat ja hakevat samoja reseptejä, ja toisen lisäämä resepti näkyy heti toisellekin.

Sovellus: <https://viggum.github.io/cookbook/> (vaatii tunnuksen; uusia tilejä ei voi luoda sovelluksesta).

## Ominaisuudet

- **Reseptit:** nimi, annosmäärä, ainesosat ryhmittäin, numeroidut vaiheet, tagit, lähde ja kuva.
- **Ainesosarivien jäsennys:** rivi kirjoitetaan tekstinä ("1 1/2 dl sokeria"), ja sovellus tunnistaa määrän, yksikön ja aineen. Alkuperäinen rivi säilyy aina.
- **Annosskaalaus:** määrät lasketaan uudelle annosmäärälle ja pyöristetään keittiöön sopiviksi (¾ tl, 4½ kpl, 375 g).
- **Haku ja tagit:** haku kirjoitettaessa nimestä, ainesosista, ohjeesta, tageista ja lähteestä. Tagisuodatin, jonka määrät seuraavat hakua, ja järjestys uusimmat tai A–Ö. Tagin voi poistaa kerralla kaikista resepteistä.
- **Kuvat:** kamera tai kuvakirjasto. Kuva pakataan puhelimessa, ja ladatut kuvat säilyvät laitteella.
- **Yhteismuokkaus:** jos toinen ehti tallentaa samaa reseptiä, sovellus kysyy ennen kuin hänen muutoksensa korvataan. Keskeneräinen lomake säilyy, vaikka iOS sulkisi sovelluksen.
- **Keittiökäyttö:** näyttö pysyy päällä reseptin ollessa auki, iso teksti ja kosketusalueet, tumma tila järjestelmän mukaan.
- **Suosikit:** kumpikin merkitsee omat suosikkinsa sydämellä. Toinen ei näe niitä, ja ne seuraavat uudelle puhelimelle.
- **Varmuuskopio:** kaikki reseptit ja kuvat yhteen ZIP-tiedostoon (JSON ja JPEG) omine suosikkeineen, ja palautus tiedostosta.

## Toteutus

Staattinen PWA ilman omaa palvelinta: TypeScript ja Vite ilman käyttöliittymäkehystä. Sovellus julkaistaan GitHub Pagesiin GitHub Actionsilla. Taustapalveluna on [Supabase](https://supabase.com/) (ilmaistaso, EU-alue): kirjautuminen, Postgres-tietokanta ja yksityinen kuvasäiliö. Kaikki reseptit ladataan avattaessa muistiin, joten haku, suodatus ja skaalaus tehdään puhelimessa.

Pääsyn rajaa tietokanta, ei sovellus: rivitason käyttöoikeussäännöt (RLS) päästävät resepteihin ja kuviin vain jäsenluettelon käyttäjät, vaikka rajapintaa kutsuttaisiin sovelluksen ohi. Suosikit rajataan lisäksi kunkin omiin riveihin. Sovelluksessa on vain Supabasen julkinen avain. Tietokannan rakenne ja säännöt ovat hakemistossa [supabase/migrations/](supabase/migrations/).

Käyttökustannus on 0 €. Supabasen ilmaisprojekti pysähtyy viikon käyttämättömyyden jälkeen, ja se herätetään hallintapaneelista.

## Dokumentaatio

| Tiedosto | Sisältö |
| --- | --- |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Kehitys, testaus, julkaisu, Supabasen asetukset, varmuuskopio |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Vaatimukset |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Toteutussuunnitelma |
| [docs/decisions/](docs/decisions/) | Tekniset päätökset |
| [PROGRESS.md](PROGRESS.md) | Tilanne |

Pikaohje: `npm ci`, `npm test` ja `npm run dev` → <http://localhost:5173/cookbook/>. Node.js 24 LTS.
