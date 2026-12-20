# Tekniset päätökset

Merkittävät tekniset päätökset kirjataan tähän hakemistoon lyhyinä päätösdokumentteina. Suunnitteluvaiheen päätökset ovat myös `docs/REQUIREMENTS.md`- ja `docs/IMPLEMENTATION_PLAN.md`-tiedostoissa sekä `PROGRESS.md`:n päätöstaulukossa.

Nimeäminen: `NNNN-lyhyt-kuvaus.md`. Numerot juoksevat, eikä vanhoja päätöksiä poisteta: korvattu päätös merkitään tilaan "Korvattu" ja siihen viitataan uudesta.

| Nro | Päätös | Tila |
| --- | --- | --- |
| [0001](0001-backend-supabase.md) | Taustapalvelu: Supabase Free | Hyväksytty |
| [0002](0002-repository-and-pwa-structure.md) | Oma repositorio ja PWA-rakenne | Hyväksytty |
| [0003](0003-parsing-scaling-search-details.md) | Jäsennyksen, skaalauksen ja haun tarkennukset | Hyväksytty |
| [0004](0004-editing-drafts-conflicts.md) | Muokkaus, luonnokset ja ristiriidat | Hyväksytty |
| [0005](0005-images.md) | Kuvat: tallennus, välimuisti ja luonnos | Hyväksytty |
| [0006](0006-search-ui.md) | Haun ja suodatuksen käyttöliittymä | Hyväksytty |
| [0007](0007-backup-and-finishing.md) | Varmuuskopio, näytön päällä pito ja V5:n testaus | Ehdotettu |
| [0008](0008-ui-and-navigation.md) | Ulkoasu- ja navigaatiouudistus (V6–V9) | Hyväksytty |
| [0009](0009-v6-layout-and-navigation.md) | V6:n toteutustarkennukset: navigaatio, teema, suodatinarkki, reseptinäkymä | Hyväksytty |
| [0010](0010-v7-form.md) | V7:n toteutustarkennukset: lomakkeen yläpalkki, ainesrivit ja kuva-alue | Hyväksytty |
| [0011](0011-v8-time-and-category.md) | V8:n toteutustarkennukset: valmistusaika, kategoriat ja varmuuskopion muoto 2 | Hyväksytty |
| [0012](0012-v9-favorites.md) | V9:n toteutustarkennukset: suosikit ja varmuuskopion muoto 3 | Hyväksytty |
| [0013](0013-v10-tags.md) | V10: tagien määrät haun mukaan ja tagin poisto | Hyväksytty |

## Pohja

```markdown
# NNNN Otsikko

- Päivä: VVVV-KK-PP
- Tila: Ehdotettu | Hyväksytty | Korvattu (→ NNNN)
- Vaihe: V0–V5
- Vaatimukset: esim. VR-01, TS-04

## Tilanne
## Päätös
## Vaihtoehdot
| Vaihtoehto | Hyödyt | Haitat |
| --- | --- | --- |
## Perusteet
## Seuraukset
```
