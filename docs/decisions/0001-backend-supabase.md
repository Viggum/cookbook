# 0001 Taustapalvelu: Supabase Free

- Päivä: 2026-12-18
- Tila: Hyväksytty 2026-12-18 (suunnittelussa)
- Vaihe: V0
- Vaatimukset: A1, A10, EV-08, EV-09, TS-01–TS-03, TS-09

## Tilanne

Kaksi käyttäjää tarvitsee yhteisen, kirjautumisella suojatun tallennuksen resepteille ja kuville. Kustannusraja on ehdottomasti 0 €, eikä omaa palvelinkoodia haluta (A1, A10, EV-09).

## Päätös

Taustapalveluna on Supabasen ilmaistaso (EU-alue): Auth sähköpostilla ja salasanalla, Postgres-tietokanta ja yksityinen tallennussäiliö. Pääsy rajataan tietokannan RLS-säännöillä jäsenluettelon (`members`) perusteella. Sovellus puhuu Supabaselle suoraan kirjastolla `@supabase/supabase-js`.

## Vaihtoehdot

| Vaihtoehto | Hyödyt | Haitat |
| --- | --- | --- |
| **Valittu:** Supabase Free | Kirjautuminen, tietokanta ja kuvat samassa palvelussa ilman maksukorttia; pääsy rajataan tietokannassa | Projekti pysähtyy viikon käyttämättömyyden jälkeen |
| Firebase | Ei pysähtymistä | Cloud Storage for Firebase vaatii maksullisen Blaze-tason ja laskutustilin; Blazen budjetti ei pysäytä kuluja |
| Cloudflare Workers + D1 | Ei pysähtymistä | Eniten omaa palvelinkoodia |

## Perusteet

Valinta tehtiin suunnittelussa 18.12.2026 (REQUIREMENTS A10). Pysähtyminen hyväksyttiin ilman hereillä pitoa (A2, EV-08): data säilyy, ja projekti herätetään käsin.

Tarkistettu V0:ssa Supabasen ohjeista 18.12.2026:

- Uusissa projekteissa `public`-skeeman tauluja ei enää avata Data API:in automaattisesti, vaan oikeudet annetaan `grant`-lauseilla ([securing-your-api](https://supabase.com/docs/guides/api/securing-your-api)). Siksi `001_schema.sql` antaa oikeudet vain roolille `authenticated`.
- `createClient` hyväksyy julkisen avaimen (`sb_publishable_…`) ([api-keys](https://supabase.com/docs/guides/api/api-keys)).
- Ilmaisprojekti pysähtyy 7 päivän vähäisen käytön jälkeen, ja sen voi palauttaa vuoden ajan ([free-project-pausing](https://supabase.com/docs/guides/platform/free-project-pausing)). Suunnitelman riskitaulukko (B7) päivitettiin vastaamaan tätä.

## Seuraukset

- Käyttäjä tekee projektin asetukset hallintapaneelissa (`docs/DEVELOPMENT.md`).
- Tietokannan rakenne on SQL-tiedostoina hakemistossa `supabase/migrations/`, ja ne ajetaan SQL-editorissa.
- Sovelluksessa on vain projektin osoite ja julkinen avain (TS-04).
