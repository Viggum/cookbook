# Reseptikirja – toteutussuunnitelma (B1–B8)

Hyväksytty suunnittelussa 18.12.2026. Vaatimukset: `docs/REQUIREMENTS.md`. Tilanne: `PROGRESS.md`.

## B1 Toteutuksen tavoite

Reseptikirja on molempien käytössä vaiheen V2 jälkeen, ja kaikki ominaisuudet ovat valmiina vaiheen V5 jälkeen. Erillistä prototyyppiä ei tehdä, koska kaikki osat ovat vakiintunutta tekniikkaa: Supabase, PWA ja kuvan pakkaus selaimessa.

Tuotokset:

- sovellus omassa repositoriossa `Viggum/cookbook` PWA-pohjineen (A8)
- tietokannan rakenne ja käyttöoikeudet SQL-tiedostoina (B3)
- ydinlogiikka testeineen: ainesosarivien jäsennys, skaalaus ja haku (A5, A6)
- `docs/DEVELOPMENT.md`, README ja päätösdokumentit (A11)

## B2 Arkkitehtuuri ja teknologiat

Sovellus on staattinen PWA, joka puhuu suoraan Supabaselle. Välissä ei ole omaa palvelinta. Avattaessa sovellus lataa kaikkien reseptien tekstit muistiin, joten haku, suodatus ja skaalaus tehdään puhelimessa. Kuvat ladataan erikseen tarpeen mukaan ja säilytetään laitteen välimuistissa.

```text
GitHub Pages ──(sovelluksen tiedostot)──► iPhone: Reseptikirja-PWA
                                           ├─ Käyttöliittymä (TypeScript, 5 näkymää)
                                           ├─ Ydinlogiikka (jäsennys, skaalaus, haku muistissa)
                                           ├─ Kuvien pakkaus (1600 px ja 400 px JPEG)
                                           └─ Kuvavälimuisti (ladatut kuvat laitteella)
                                                   │
          ┌────────────────────────────────────────┘
          ▼
Supabase (EU-alue)
  ├─ Auth: sähköposti ja salasana, ei rekisteröitymistä
  ├─ Tietokanta: recipes, members — RLS: vain jäsenet
  └─ Tallennustila: recipe-images, yksityinen — RLS: vain jäsenet
```

Kaikki pääsy resepteihin ja kuviin kulkee Supabasen käyttöoikeussääntöjen kautta.

### Teknologiat

| Osa | Valinta | Peruste |
| --- | --- | --- |
| Kieli ja koonti | TypeScript, Vite | Sama kuin `pwa-apps`-repositoriossa |
| Käyttöliittymä | Ei kehystä (TypeScript ja DOM) | Sama ratkaisu kuin kuittilaskurissa. Tarvittavat apufunktiot kopioidaan `pwa-apps`-repositoriosta, eikä uusia riippuvuuksia tule. |
| Reititys | Oma pieni #-reititin | Muutama näkymä; toimii GitHub Pagesissa ilman lisäasetuksia |
| Taustapalvelu | `@supabase/supabase-js` v2 | Kirjautuminen, tietokanta ja kuvat samalla kirjastolla |
| Kuvankäsittely | Selaimen `createImageBitmap` ja canvas → JPEG | Ei lisäkirjastoja; kääntää kuvan oikein päin ja lukee iPhonen kuvamuodot |
| Varmuuskopio | `fflate` (ZIP) | Pieni kirjasto ZIP-tiedoston tekoon ja lukemiseen (V5) |
| Näyttö päällä | Screen Wake Lock -rajapinta | VR-07 ilman lisäkirjastoja |
| Testit | Vitest, fast-check | Esimerkki- ja ominaisuustestit (A5) |
| Julkaisu | GitHub Actions → GitHub Pages | Push päähaaraan julkaisee automaattisesti |

**Tallennuksen kulku.** Kuva pakataan puhelimessa kahteen kokoon ja lähetetään uudella, yksilöllisellä nimellä. Sen jälkeen reseptitietue tallennetaan. Muokkaus tallentuu vain, jos tietueen muokkausaika on sama kuin muokkausta aloitettaessa, muuten näytetään VR-15:n valinta. Vaihdettu tai poistettu kuva poistetaan tallennustilasta vasta onnistuneen tallennuksen jälkeen.

## B3 Tietokanta ja käyttöoikeudet

Tietokannassa on kaksi taulua ja yksi kuvasäiliö. Ainesosat ja tagit ovat reseptitaulun sisällä, koska ne luetaan ja tallennetaan aina yhdessä reseptin kanssa. Kaikki oikeudet riippuvat yhdestä tarkistuksesta: onko kirjautunut käyttäjä jäsenluettelossa.

Alla oleva SQL on luonnos, jonka Claude Code viimeistelee vaiheessa V0. Käyttäjä ajaa tiedostot Supabasen SQL-editorissa.

```sql
-- supabase/migrations/001_schema.sql
create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 200),
  servings int not null default 4 check (servings between 1 and 99),
  ingredients jsonb not null default '[]',
  instructions text not null default '',
  tags text[] not null default '{}',
  source text,
  image_path text,
  thumb_path text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now()
);

create function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where user_id = auth.uid()) $$;

create function public.touch_recipe() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger recipes_touch before update on public.recipes
for each row execute function public.touch_recipe();

alter table public.members enable row level security;
alter table public.recipes enable row level security;

create policy members_read on public.members
  for select to authenticated using (public.is_member());

create policy recipes_all on public.recipes
  for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- supabase/migrations/002_storage.sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 1048576, array['image/jpeg']);

create policy images_read on storage.objects for select to authenticated
  using (bucket_id = 'recipe-images' and public.is_member());
create policy images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images' and public.is_member());
create policy images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images' and public.is_member());

-- supabase/migrations/003_members.sql: repositoriossa vain tämä pohja.
-- Oikeat arvot ajetaan SQL-editorissa, eikä niitä commitoida.
insert into public.members (user_id, display_name) values
  ('<käyttäjän 1 uuid>', '<nimi>'),
  ('<käyttäjän 2 uuid>', '<nimi>');
```

- Kuvatiedostoja ei koskaan korvata: vaihdettu kuva saa uuden nimen (`<resepti-id>/<uuid>.jpg` ja `<resepti-id>/<uuid>_thumb.jpg`). Siksi päivitysoikeutta ei tarvita, eikä laitteen välimuistia tarvitse tyhjentää.
- Ristiriitatarkistus (VR-15) tehdään ehdollisella päivityksellä: `update … where id = :id and updated_at = :ladattu`. Jos yksikään rivi ei muutu, toinen käyttäjä on ehtinyt tallentaa ensin.
- `members`-tauluun lisätään rivejä vain SQL-editorissa; sovelluksella ei ole siihen kirjoitusoikeutta.

**Uudistuksen lisäykset (V8 ja V9, päätös 0008).** Luonnos, jonka Claude Code viimeistelee vaiheessaan:

```sql
-- supabase/migrations/004_time_and_category.sql (V8)
alter table public.recipes
  add column total_minutes int check (total_minutes between 1 and 10080),
  add column category text check (category in ('aamupala', 'keitot', 'paaruoat',
    'salaatit', 'lisukkeet', 'leivonta', 'jalkiruoat', 'juomat'));

-- supabase/migrations/005_favorites.sql (V9)
create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
alter table public.favorites enable row level security;
create policy favorites_own on public.favorites
  for all to authenticated
  using (public.is_member() and user_id = auth.uid())
  with check (public.is_member() and user_id = auth.uid());
```

- Vahvistettu V8:ssa (päätös 0011): ajan yläraja on 10080 min (7 vrk, käyttäjän valinta, luonnoksessa 1440 min), ja kategorioiden tunnisteet ovat luonnoksen mukaiset. Näytettävät nimet (VR-23) ovat sovelluksen JSON-luettelossa `src/core/categories.json`. Lopullinen SQL: `supabase/migrations/004_time_and_category.sql`.
- Suosikit ovat ainoa taulu, jossa rivit rajataan käyttäjään eikä vain jäsenyyteen. `tools/access-check.sh` laajennetaan V9:ssä tarkistamaan, ettei toisen jäsenen suosikkeja näy.
- Vahvistettu V9:ssä (päätös 0012): taulu ja sääntö luonnoksen mukaiset. Oikeuksina vain `select`, `insert` ja `delete` roolille `authenticated`, koska suosikkia ei muuteta. Lopullinen SQL: `supabase/migrations/005_favorites.sql`.
- V10 (päätös 0013): `supabase/migrations/006_remove_tag.sql` lisää funktion `remove_tag(tag_name)`, joka poistaa tagin kaikista resepteistä yhdessä transaktiossa ja palauttaa muuttuneet rivit. Se toimii kutsujan oikeuksin (RLS `recipes_all`), hylkää muun kuin jäsenen koodilla 42501, ja vain roolilla `authenticated` on suoritusoikeus.

## B4 Näkymät

V5:een asti sovelluksessa oli viisi näkymää, ja etusivu oli reseptilista. Uudistuksessa (V6–V9, [UI_PROPOSAL.md](UI_PROPOSAL.md), päätös 0008) näkymät ovat alla olevat, ja niiden välillä liikutaan alavalikolla. Muokkaus ja lisäys käyttävät samaa lomaketta. Malli: [design/mockup/index.html](../design/mockup/index.html).

| Näkymä | Sisältö | Vaatimukset |
| --- | --- | --- |
| Kirjautuminen | Sähköposti, salasana, Kirjaudu | VR-01, VR-02 |
| Koti | Hakukenttä, omat suosikit, viimeksi katsotut, uusimmat | VR-20, VR-21 |
| Reseptit | Hakukenttä ja suodatinpainike, kategoriat, valitut tagit, osumien määrä, ruudukko/lista, kortit; suodatinarkissa järjestys ja tagit määrineen | VR-03, VR-04, A6 |
| Suosikit | Omat suosikit ruudukkona | VR-24 |
| Resepti | Kuva, nimi, kategoria, tagit, valmistusaika, annosvalitsin, ainesosat ryhmittäin, numeroidut vaiheet, lähde, muokkaustiedot, suosikki- ja Muokkaa-painike | VR-05–VR-07, VR-22–VR-24 |
| Muokkaus ja lisäys | Kiinteä yläpalkki (Peruuta, Tallenna), kuva, nimi, annokset, valmistusaika, kategoria, ainesrivit (yksi kenttä riviä kohden, tulkittu määrä rivin oikeassa reunassa), ohje, tagit ehdotuksineen, lähde, Poista | VR-08–VR-17, VR-22, VR-23 |
| Asetukset | Ulkoasu, kirjautunut käyttäjä, uloskirjautuminen, varmuuskopion vienti ja palautus, sovelluksen versio, nopeus | VR-02, VR-18, VR-25 |

## B5 Toteutusvaiheet

Sovellus otetaan käyttöön heti V2:n jälkeen, ja V3–V5 tuovat lisää sen päälle. Jokainen vaihe päättyy tarkistettavaan lopputulokseen, code-reviewer-katselmointiin ja käyttäjän hyväksyntään.

1. **V0 Supabase ja sovelluspohja.**
    - Claude Code: PWA-pohja kopioituna `pwa-apps`-repositoriosta (manifest, kuvakkeet, service worker, CSP, PWA- ja CSP-testit, GitHub Actions -julkaisu), base-polku `/cookbook/`, #-reititin, kirjautumisnäkymä, Supabase-asiakas (`storageKey` alkaa `cookbook`), SQL-tiedostot 001–003, `docs/DEVELOPMENT.md`, linkki portaaliin (`pwa-apps`-repositorioon tehtävä muutos vasta käyttäjän luvalla).
    - Käyttäjä: Supabase-projekti EU-alueelle, rekisteröitymisen esto, salasanan vähimmäispituus, kaksi käyttäjää, SQL-tiedostojen ajo, osoite ja julkinen avain asetustiedostoon, GitHub Pagesin lähde "GitHub Actions".
    - Valmis, kun: molemmat kirjautuvat kotinäytölle asennetussa sovelluksessa, kirjautuminen säilyy sovelluksen sulkemisen yli, ja kirjautumaton pyyntö ei palauta tietoja.
2. **V1 Ydinlogiikka.** Ainesosarivien jäsennys, skaalaus ja haku puhtaina funktioina A5:n ja A6:n esimerkki- ja ominaisuustesteineen.
    - Valmis, kun: kaikki testit menevät läpi.
3. **V2 Reseptit ilman kuvia.** Lista, reseptinäkymä skaalauksineen, lisäys, muokkaus, poisto, tagit, ristiriitatarkistus, keskeneräisen lomakkeen säilytys ja virheilmoitukset.
    - Valmis, kun: toisen lisäämä resepti näkyy toiselle. Sovellus otetaan tässä vaiheessa käyttöön.
4. **V3 Kuvat.** Kamera ja kuvakirjasto, pakkaus kahteen kokoon, tallennusjärjestys (EV-01), kuvan vaihto ja poisto, laiska lataus ja välimuisti.
    - Valmis, kun: iPhonella otettu kuva näkyy molemmilla ja kuvakoot ovat EV-04:n rajoissa.
5. **V4 Haku ja suodatus.** Hakukenttä, tagivalikko, järjestyksen valinta ja hakutilan säilytys (A6).
    - Valmis, kun: HS-01–HS-09 on testattu iPhonella.
6. **V5 Viimeistely.** Varmuuskopion vienti ja palautus, näytön päällä pito, ulkoasu ja tumma tila, README ja päätösdokumentit.
    - Valmis, kun: kaikki B6:n kriteerit täyttyvät.

**Ulkoasu- ja navigaatiouudistus** (lisätty 19.12.2026, [UI_PROPOSAL.md](UI_PROPOSAL.md), päätös 0008). Jokainen vaihe päättyy testeihin tietokoneella, code-reviewer-katselmointiin, julkaisuun, iPhone-testiin ja käyttäjän hyväksyntään. V5:n iPhone-testit tehdään ennen V6:n julkaisua.

7. **V6 Ulkoasu ja navigaatio.** Uudet värit ja fontit, teemavalinta (vaalea oletuksena), alavalikko (Koti, Reseptit, Asetukset), kelluva +-painike, uudet kortit ja kuvaton ruutu, ruudukko/lista, hakukenttä ja suodatinarkki, uusi reseptinäkymä, Koti (viimeksi katsotut, uusimmat). Ei tietokantamuutoksia.
    - Valmis, kun: iPhonella uudet näkymät toimivat vaaleana ja tummana, teemavalinta säilyy sovelluksen sulkemisen yli, HS-01–HS-09 on testattu lyhyesti uudelleen, ja EV-02 ja EV-03 ovat edelleen rajojen alla.
8. **V7 Lomake.** Kiinteä yläpalkki, ainesrivit (yksi kenttä riviä kohden, uusi rivi itsestään, usean rivin liittäminen jakaa riveiksi, tulkittu määrä rivin oikeassa reunassa, väliotsikot), kuva-alue ylhäällä.
    - Valmis, kun: iPhonella reseptin lisäys ja muokkaus, liittäminen ja luonnoksen säilyminen (VR-16) toimivat, ja ainesrivi on yhden rivin korkuinen.
9. **V8 Valmistusaika ja kategoriat.** SQL 004 (käyttäjä ajaa), ajan tulkinta puhtaana funktiona testeineen, kategoria lomakkeeseen, kortteihin, reseptinäkymään ja Reseptit-näkymään (HS-10), varmuuskopion muoto 2 (lukee myös version 1).
    - Valmis, kun: iPhonella aika ja kategoria tallentuvat ja näkyvät molemmille, kategoriasuodatus toimii, ja varmuuskopion vienti ja palautus onnistuvat.
10. **V9 Suosikit.** SQL 005 (käyttäjä ajaa), sydän korteissa ja reseptissä, Suosikit-välilehti, Kodin suosikit, suosikit varmuuskopioon, `tools/access-check.sh`:n laajennus.
    - Valmis, kun: iPhonella kummankin suosikit näkyvät vain hänelle ja säilyvät sovelluksen sulkemisen yli, ja tarkistusskripti vahvistaa, ettei toisen suosikkeja näy.

**Tagit** (lisätty 21.12.2026 käyttäjän pyynnöstä, päätös 0013). Sama kulku kuin V6–V9:ssä.

11. **V10 Tagit.** Suodatinarkin tagimäärät näkyvistä resepteistä (HS-08), järjestys kaikkien reseptien mukaan ja nollatagit himmennettyinä. Tagin poisto kaikista resepteistä arkin Muokkaa-tilasta vahvistuksen jälkeen (VR-17). SQL 006 (käyttäjä ajaa) ja `tools/access-check.sh`:n laajennus.
    - Valmis, kun: iPhonella tagien luvut muuttuvat haun mukaan, ja poistettu tagi katoaa molempien puhelimista ilman, että reseptit muuttuvat muuten. Lisäksi tarkistusskripti vahvistaa, ettei kirjautumaton tai muu kuin jäsen voi poistaa tagia.

## B6 Hyväksymiskriteerit

Sovellus on valmis, kun kaikki alla olevat kohdat on todennettu molemmilla iPhoneilla.

| Kriteeri | Miten todennetaan |
| --- | --- |
| Kirjautuminen säilyy | Kotinäytön sovellus avataan uudelleen muutaman päivän kuluttua ilman uutta kirjautumista |
| Reseptit ovat yhteisiä | Toisen lisäämä ja muokkaama resepti näkyy toiselle listan päivityksen jälkeen |
| Rekisteröityminen on estetty | Uuden tilin luonti julkisella avaimella palauttaa virheen |
| Ulkopuolinen ei näe tietoja | Kirjautumaton pyyntö ja jäsenluettelon ulkopuolinen testitunnus eivät saa reseptejä eivätkä kuvia; testitunnus poistetaan |
| Laskenta on oikein | A5:n ja A6:n testit menevät 100-prosenttisesti läpi |
| Kuvat toimivat | Kameralla otettu kuva näkyy molemmilla, ja koot ovat EV-04:n rajoissa |
| Ristiriita havaitaan | Kaksi samanaikaista muokkausta: jälkimmäinen tallentaja saa VR-15:n valinnan |
| Varmuuskopio toimii | Vienti ja palautus tyhjään testiprojektiin tuottavat samat reseptit ja kuvat |
| Nopeus | Lista näkyy alle 2 sekunnissa 200 testireseptillä (EV-02) |

Poikkeama (käyttäjän valinta 19.12.2026, päätös 0007): "Varmuuskopio toimii" todennetaan iPhonella oikeassa projektissa (vienti, testireseptien poisto ja palautus). Palautus tyhjään kantaan ja käyttäjätunnisteiden vastaavuus testataan tietokoneella korvikerajapinnalla, ei erillisessä testiprojektissa.

## B7 Riskit

| Riski | Vaikutus | Hallinta |
| --- | --- | --- |
| Projekti pysähtyy viikon käyttämättömyyden jälkeen | Sovellus ei toimi ennen herätystä | Hyväksytty. Supabase lähettää varoituksen sähköpostilla, sovellus näyttää virheilmoituksen (VR-19), ja herätysohje on `docs/DEVELOPMENT.md`:ssä. |
| Pysähtynyttä projektia ei herätetä vuoden kuluessa (Supabasen ohje, tarkistettu 18.12.2026; aiemmin 90 päivää) | Palautus hallintapaneelista ei enää onnistu | Varmuuskopio (VR-18) kuukausittain ja ennen pitkää taukoa; projekti herätetään heti, kun ilmoitus tulee. |
| Ilmaistason ehdot muuttuvat | Rajat pienenevät tai palvelu muuttuu maksulliseksi | Maksutapaa ei lisätä. Varmuuskopio on tavallista JSONia ja JPEG-kuvia, joten tiedot voi siirtää muualle. |
| Ainesosarivi jäsentyy väärin | Väärä määrä skaalatessa | Alkuperäinen rivi säilyy, esikatselu ennen tallennusta, ja rivin voi korjata. |
| Samanaikainen muokkaus | Toisen muutos katoaa | Ehdollinen tallennus ja valinta (VR-15). |
| Kuvan pakkaus epäonnistuu iPhonen kuvamuodolla | Kuvaa ei voi lisätä | Testataan V3:ssa iPhonen omilla kameran ja kuvakirjaston kuvilla. |
| Siirtokiintiö (5 Gt kuukaudessa) täyttyy | Palvelua rajoitetaan | Pikkukuvat listassa, laiska lataus ja laitteen välimuisti (EV-05). |
| Kaikki viggum.github.io-sivut jakavat alkuperän | Muu sovellus voisi lukea istunnon | Hyväksytty, koska kaikki sovellukset ovat omaa koodia (TS-07). |

## B8 Oletukset ja ratkaistut kysymykset

Seuraavat oletukset ovat voimassa, kunnes ne vahvistetaan tai käyttö osoittaa toisin:

- Reseptissä on yksi kuva.
- Molemmat voivat poistaa minkä tahansa reseptin. Poistettua reseptiä ei voi palauttaa muuten kuin varmuuskopiosta.
- Useampi valittu tagi suodattaa JA-logiikalla (reseptillä on oltava kaikki).
- Annosmäärä on pakollinen, oletuksena 4.
- Tagit syntyvät vapaasti käytössä, eikä valmista tagiluetteloa ole.
- Haku tehdään puhelimessa. Tietokantahakuun siirrytään vasta, jos reseptejä on yli 2 000.
- Käyttöliittymä tehdään ilman kehystä kuten kuittilaskurissa. Kehys (esim. Preact) otetaan käyttöön vain, jos lomakkeiden teko osoittautuu hitaaksi.

Ratkaistut kysymykset (18.12.2026):

- Toisen käyttäjän sähköpostiosoite on käyttäjän tiedossa. Se syötetään vain Supabaseen vaiheessa V0, eikä sitä kirjata repositorioon (TS-04).
- Vanhoja reseptejä ei siirretä, joten tuontityökalua ei tehdä.
- Repositorio ja osoite: `Viggum/cookbook`, `https://viggum.github.io/cookbook/`.
