#!/usr/bin/env bash
# B6 "Rekisteröityminen on estetty" ja "Ulkopuolinen ei näe tietoja" (TS-01–TS-03)
# sekä V9:n suosikit (VR-24) ja V10:n tagin poisto (VR-17): kysyy Supabasen
# rajapinnalta sovelluksen ohi, ettei kukaan muu kuin jäsen saa reseptejä tai
# kuvia tai poista tageja, eikä jäsen näe tai muuta toisen jäsenen suosikkeja.
# Ohje: docs/DEVELOPMENT.md, V5:n hyväksymistesti, kohta 8, sekä V9:n ja V10:n
# hyväksymistestit. Mikään tarkistus ei muuta reseptejä: tagin poistoa kutsutaan
# tagilla, jota millään reseptillä ei ole.
#
# Aja Git Bashissa repositorion juuresta:  bash tools/access-check.sh
# Projektin osoite ja julkinen avain luetaan tiedostosta src/config.ts.
# Salasanat kysytään piilotettuina; niitä ei tallenneta eikä näytetä.
set -u
cd "$(dirname "$0")/.." || exit 1

URL=$(grep -o "https://[a-z0-9]*\.supabase\.co" src/config.ts | head -1)
KEY=$(grep -o "sb_publishable_[A-Za-z0-9_-]*" src/config.ts | head -1)
if [ -z "$URL" ] || [ -z "$KEY" ]; then
  echo "Tiedostosta src/config.ts ei löytynyt projektin osoitetta ja julkista avainta."
  exit 1
fi

ok=0
bad=0
result() { # $1 = 0 (OK) tai 1 (VIRHE), $2 = tarkistus, $3 = vastaus virheen selitykseksi
  if [ "$1" = 0 ]; then
    echo "OK     $2"
    ok=$((ok + 1))
  else
    echo "VIRHE  $2"
    echo "       vastaus: ${3:0:300}"
    bad=$((bad + 1))
  fi
}
expect() { # $1 = tarkistus, $2 = vastaus, $3 = haettava teksti
  case "$2" in *"$3"*) result 0 "$1" ;; *) result 1 "$1" "$2" ;; esac
}
# A refusal is 4xx (000 = no answer, which proves nothing).
refused_status() { # $1 = tarkistus, $2 = HTTP-tila
  case "$2" in 4??) result 0 "$1 (HTTP $2)" ;; *) result 1 "$1" "HTTP $2" ;; esac
}
# No rows: exactly [] or an error answer; an empty answer (no connection) proves nothing.
refused_rows() { # $1 = tarkistus, $2 = vastaus
  case "$2" in '[]' | *'"error"'* | *'"statusCode"'*) result 0 "$1" ;; *) result 1 "$1" "${2:-(ei vastausta)}" ;; esac
}
# Piilotetussa kentässä nuolinäppäin tai väärin tulkittu askelpalautin jää salasanaan
# ohjausmerkkinä, jota ei näe ja joka rikkoo kirjautumisen (bad_json). Kysytään silloin uudelleen.
read_password() { # $1 = kysymys → muuttuja password (välilyönnit reunoilla säilyvät)
  while true; do
    IFS= read -r -s -p "$1 (ei näy kirjoitettaessa, lopuksi Enter): " password || { echo; return; } # syöte loppui
    echo
    if [ -z "$password" ]; then
      echo "  Salasana jäi tyhjäksi. Kirjoita se ja paina lopuksi Enter."
    elif printf '%s' "$password" | LC_ALL=C grep -q '[[:cntrl:]]'; then
      echo "  Salasanaan tuli näkymätön ohjausmerkki (nuolinäppäin, askelpalautin tai sarkain). Kirjoita se uudelleen korjaamatta tai liitä se."
    elif command -v iconv >/dev/null && ! printf '%s' "$password" | iconv -f UTF-8 -t UTF-8 >/dev/null 2>&1; then
      echo "  Salasanan merkit eivät ole UTF-8:aa (esimerkiksi ä tai ö väärässä merkistössä). Liitä salasana tai vaihda terminaaliksi VS Coden Git Bash."
    else
      return
    fi
  done
}
json_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }

# Salasana kulkee curlille syötteenä, ei komentorivillä.
# Asettaa muuttujat token (tyhjä, jos kirjautuminen ei onnistunut) ja login_error (Supabasen virhekoodi).
sign_in() { # $1 = sähköposti, $2 = salasana
  local answer
  answer=$(printf '{"email":"%s","password":"%s"}' "$(json_escape "$1")" "$(json_escape "$2")" |
    curl -s -X POST "$URL/auth/v1/token?grant_type=password" -H "apikey: $KEY" \
      -H "Content-Type: application/json" --data-binary @-)
  token=$(printf '%s' "$answer" | grep -o '"access_token":"[^"]*"' | cut -d'"' -f4)
  login_error=""
  [ -n "$token" ] && return
  login_error=$(printf '%s' "$answer" | grep -o '"error_code":"[^"]*"' | head -1 | cut -d'"' -f4)
  case "$login_error" in
    invalid_credentials) login_error="invalid_credentials: väärä sähköposti tai salasana, tai tunnusta ei ole" ;;
    email_not_confirmed) login_error="email_not_confirmed: tunnusta ei ole vahvistettu (Auto Confirm User)" ;;
    bad_json) login_error="bad_json: Supabase ei pystynyt lukemaan kirjautumista (salasanassa erikoismerkki?)" ;;
    '') [ -n "$answer" ] && login_error="ei access tokenia" || login_error="ei vastausta (verkkoyhteys?)" ;;
  esac
}
rest() { # $1 = token (tyhjä = kirjautumaton), $2 = polku
  if [ -n "$1" ]; then curl -s "$URL/rest/v1/$2" -H "apikey: $KEY" -H "Authorization: Bearer $1"
  else curl -s "$URL/rest/v1/$2" -H "apikey: $KEY"; fi
}
# Kirjoitus palauttaa muuttuneet rivit, joten tyhjä [] tarkoittaa, ettei mikään muuttunut.
rest_write() { # $1 = token, $2 = POST/PATCH/DELETE, $3 = polku, $4 = JSON (tyhjä = ei runkoa)
  if [ -n "$4" ]; then
    curl -s -X "$2" "$URL/rest/v1/$3" -H "apikey: $KEY" -H "Authorization: Bearer $1" \
      -H "Content-Type: application/json" -H "Prefer: return=representation" -d "$4"
  else
    curl -s -X "$2" "$URL/rest/v1/$3" -H "apikey: $KEY" -H "Authorization: Bearer $1" -H "Prefer: return=representation"
  fi
}
user_id() { # $1 = token → kirjautuneen käyttäjän tunniste
  curl -s "$URL/auth/v1/user" -H "apikey: $KEY" -H "Authorization: Bearer $1" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4
}
image_status() { # $1 = token (tyhjä = kirjautumaton), $2 = polku → HTTP-tila
  if [ -n "$1" ]; then curl -s -o /dev/null -w "%{http_code}" "$URL/storage/v1/object/$2" -H "apikey: $KEY" -H "Authorization: Bearer $1"
  else curl -s -o /dev/null -w "%{http_code}" "$URL/storage/v1/object/$2" -H "apikey: $KEY"; fi
}
# VR-17 (SQL 006): tagin poisto tagille, jota ei ole, joten mitään ei muutu.
NO_TAG='{"tag_name":"cookbook-access-check-ei-tagia"}'
remove_tag() { # $1 = token (tyhjä = kirjautumaton)
  if [ -n "$1" ]; then curl -s -X POST "$URL/rest/v1/rpc/remove_tag" -H "apikey: $KEY" -H "Authorization: Bearer $1" -H "Content-Type: application/json" -d "$NO_TAG"
  else curl -s -X POST "$URL/rest/v1/rpc/remove_tag" -H "apikey: $KEY" -H "Content-Type: application/json" -d "$NO_TAG"; fi
}
image_list() { # $1 = token (tyhjä = kirjautumaton), $2 = kansio
  local body="{\"prefix\":\"$2\"}"
  if [ -n "$1" ]; then curl -s -X POST "$URL/storage/v1/object/list/recipe-images" -H "apikey: $KEY" -H "Authorization: Bearer $1" -H "Content-Type: application/json" -d "$body"
  else curl -s -X POST "$URL/storage/v1/object/list/recipe-images" -H "apikey: $KEY" -H "Content-Type: application/json" -d "$body"; fi
}

echo "Projekti: $URL"
echo
read -r -p "Oma sähköposti (jäsen): " member_email
read_password "Oma salasana"; member_password=$password
read -r -p "Testitunnuksen sähköposti (Supabasessa luotu tunnus, jota ei ole members-taulussa; ohje: docs/DEVELOPMENT.md, V5:n kohta 8.1): " test_email
read_password "Testitunnuksen salasana"; test_password=$password
echo "Suosikkien tarkistus on vahvin, kun toinen jäsen kirjautuu myös (hänellä pitää olla"
echo "vähintään yksi suosikki). Toinen jäsen voi kirjoittaa salasanansa itse. Enter ohittaa."
read -r -p "Toisen jäsenen sähköposti (Enter = ohita): " second_email
second_password=""
[ -n "$second_email" ] && { read_password "Toisen jäsenen salasana"; second_password=$password; }
unset password
echo

# --- Vertailu: jäsen saa tiedot, joten alla olevat kiellot eivät johdu väärästä kyselystä.
sign_in "$member_email" "$member_password"
member=$token
unset member_password
if [ -z "$member" ]; then
  echo "Kirjautuminen omalla tunnuksella ei onnistunut ($login_error). Aja uudelleen."
  exit 1
fi
row=$(rest "$member" "recipes?select=id,image_path&image_path=not.is.null&limit=1")
image_path=$(printf '%s' "$row" | grep -o '"image_path":"[^"]*"' | cut -d'"' -f4)
folder=${image_path%%/*}
expect "Vertailu: jäsen saa reseptit" "$(rest "$member" "recipes?select=id&limit=1")" '"id"'
if [ -z "$image_path" ]; then
  result 1 "Vertailu: kuvallinen resepti löytyy (lisää resepti kuvan kanssa ja aja uudelleen)" "$row"
else
  status=$(image_status "$member" "recipe-images/$image_path")
  [ "$status" = 200 ] && result 0 "Vertailu: jäsen saa kuvan" || result 1 "Vertailu: jäsen saa kuvan" "HTTP $status"
  expect "Vertailu: jäsen näkee kuvakansion" "$(image_list "$member" "$folder/")" '"name"'
fi

# --- VR-17: jäsen voi kutsua tagin poistoa (SQL 006); olematon tagi ei muuta mitään.
answer=$(remove_tag "$member")
[ "$answer" = "[]" ] && result 0 "Vertailu: jäsen voi kutsua tagin poistoa ([])" ||
  result 1 "Vertailu: jäsen voi kutsua tagin poistoa ([]; onko SQL 006 ajettu?)" "$answer"

# --- VR-24: suosikit ovat jokaisen omia (SQL 005). Toisen jäsenen tunniste luetaan jäsenluettelosta.
member_id=$(user_id "$member")
other_id=$(rest "$member" "members?select=user_id" | grep -o '"user_id":"[^"]*"' | cut -d'"' -f4 | grep -v "^$member_id$" | head -1)
recipe_id=$(rest "$member" "recipes?select=id&limit=1" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
second=""
if [ -n "$second_email" ]; then
  sign_in "$second_email" "$second_password"
  second=$token
  unset second_password
  [ -z "$second" ] && result 1 "Toisen jäsenen kirjautuminen (tarkista sähköposti ja salasana)" "$login_error"
fi
if [ -z "$member_id" ] || [ -z "$other_id" ] || [ -z "$recipe_id" ]; then
  result 1 "Suosikkien tarkistus: oma tunniste, toinen jäsen ja yksi resepti löytyvät" "oma: ${member_id:-?}, toinen: ${other_id:-?}, resepti: ${recipe_id:-?}"
else
  answer=$(rest "$member" "favorites?select=recipe_id")
  case "$answer" in '['*) result 0 "Vertailu: jäsen saa omat suosikkinsa" ;; *) result 1 "Vertailu: jäsen saa omat suosikkinsa (onko SQL 005 ajettu?)" "$answer" ;; esac
  second_count=""
  if [ -n "$second" ]; then
    [ "$(user_id "$second")" = "$other_id" ] && result 0 "Toinen jäsen on jäsenluettelon toinen käyttäjä" ||
      result 1 "Toinen jäsen on jäsenluettelon toinen käyttäjä (kirjauduitko kahdesti samalla tunnuksella?)" "$(user_id "$second")"
    second_rows=$(rest "$second" "favorites?select=recipe_id")
    second_count=$(printf '%s' "$second_rows" | grep -o '"recipe_id"' | wc -l | tr -d ' ')
    # The delete attempt below targets a favourite the other member really has.
    second_recipe=$(printf '%s' "$second_rows" | grep -o '"recipe_id":"[^"]*"' | head -1 | cut -d'"' -f4)
    [ -n "$second_recipe" ] && recipe_id=$second_recipe
    [ "$second_count" -gt 0 ] && result 0 "Vertailu: toisella jäsenellä on $second_count suosikkia" ||
      result 1 "Vertailu: toisella jäsenellä on suosikki (merkitse sovelluksessa yksi ja aja uudelleen)" "0 suosikkia"
  fi
  answer=$(rest "$member" "favorites?select=user_id&user_id=neq.$member_id")
  [ "$answer" = "[]" ] && result 0 "Jäsen ei näe toisen suosikkeja ([])" || result 1 "Jäsen ei näe toisen suosikkeja ([])" "$answer"
  expect "Jäsen ei voi lisätä suosikkia toisen nimiin (42501)" \
    "$(rest_write "$member" POST "favorites" "{\"user_id\":\"$other_id\",\"recipe_id\":\"$recipe_id\"}")" "42501"
  expect "Suosikkia ei voi muuttaa (42501)" \
    "$(rest_write "$member" PATCH "favorites?user_id=eq.$other_id" "{\"user_id\":\"$member_id\"}")" "42501"
  # One recipe only: if the rule were broken, at most one of the other member's favourites would go.
  refused_rows "Jäsen ei voi poistaa toisen suosikkia" "$(rest_write "$member" DELETE "favorites?user_id=eq.$other_id&recipe_id=eq.$recipe_id" "")"
  [ -z "$second" ] && echo "       (Toinen jäsen ei kirjautunut: näkymättömyys ja poisto todistavat vain, jos hänellä on suosikki. Tarkista se hänen puhelimestaan.)"
  if [ -n "$second_count" ]; then
    after=$(rest "$second" "favorites?select=recipe_id" | grep -o '"recipe_id"' | wc -l | tr -d ' ')
    [ "$after" = "$second_count" ] && result 0 "Toisen jäsenen suosikit ennallaan ($after)" ||
      result 1 "Toisen jäsenen suosikit ennallaan" "ennen $second_count, jälkeen $after"
  fi
  expect "Kirjautumaton ei saa suosikkeja (42501)" "$(rest "" "favorites?select=recipe_id")" "42501"
fi

# --- TS-01: uutta tiliä ei voi luoda. Testitunnus on jo olemassa, joten tiliä ei synny missään tapauksessa.
signup=$(printf '{"email":"%s","password":"Rekisteroitymistesti-%s"}' "$(json_escape "$test_email")" "$RANDOM$RANDOM" |
  curl -s -X POST "$URL/auth/v1/signup" -H "apikey: $KEY" -H "Content-Type: application/json" --data-binary @-)
expect "Rekisteröityminen on estetty (signup_disabled)" "$signup" "signup_disabled"

# --- TS-02, TS-03: kirjautumaton.
expect "Kirjautumaton ei saa reseptejä (42501)" "$(rest "" "recipes?select=id")" "42501"
# 42501 ja funktion nimi: SQL 006 on ottanut suoritusoikeuden anonilta (pelkkä is_member-kielto antaisi myös 42501).
answer=$(remove_tag "")
case "$answer" in *42501*remove_tag*|*remove_tag*42501*) result 0 "Kirjautumaton ei voi poistaa tagia (42501, ei oikeutta funktioon)" ;;
  *) result 1 "Kirjautumaton ei voi poistaa tagia (42501, ei oikeutta funktioon)" "$answer" ;; esac
if [ -n "$image_path" ]; then
  refused_status "Kirjautumaton ei saa kuvaa" "$(image_status "" "recipe-images/$image_path")"
  refused_status "Kuvalla ei ole julkista osoitetta" "$(image_status "" "public/recipe-images/$image_path")"
  refused_rows "Kirjautumaton ei näe kuvakansiota" "$(image_list "" "$folder/")"
fi

# --- TS-02, TS-03: kirjautunut, mutta ei jäsen.
sign_in "$test_email" "$test_password"
outsider=$token
unset test_password
if [ -z "$outsider" ]; then
  result 1 "Testitunnuksella kirjautuminen (tarkista tunnus, salasana ja Auto Confirm User)" "$login_error"
else
  answer=$(rest "$outsider" "recipes?select=id")
  [ "$answer" = "[]" ] && result 0 "Testitunnus ei saa reseptejä ([])" || result 1 "Testitunnus ei saa reseptejä ([])" "$answer"
  answer=$(rest "$outsider" "members?select=user_id")
  [ "$answer" = "[]" ] && result 0 "Testitunnus ei näe jäsenluetteloa ([])" || result 1 "Testitunnus ei näe jäsenluetteloa ([])" "$answer"
  answer=$(rest "$outsider" "favorites?select=recipe_id")
  [ "$answer" = "[]" ] && result 0 "Testitunnus ei näe suosikkeja ([])" || result 1 "Testitunnus ei näe suosikkeja ([])" "$answer"
  expect "Testitunnus ei voi poistaa tagia (42501)" "$(remove_tag "$outsider")" "42501"
  if [ -n "$recipe_id" ]; then
    expect "Testitunnus ei voi lisätä suosikkia (42501)" "$(rest_write "$outsider" POST "favorites" "{\"recipe_id\":\"$recipe_id\"}")" "42501"
  fi
  if [ -n "$image_path" ]; then
    refused_status "Testitunnus ei saa kuvaa" "$(image_status "$outsider" "recipe-images/$image_path")"
    refused_rows "Testitunnus ei näe kuvakansiota" "$(image_list "$outsider" "$folder/")"
  fi
fi

echo
if [ "$bad" = 0 ]; then
  echo "Kaikki $ok tarkistusta OK."
else
  echo "$bad tarkistusta epäonnistui, $ok OK. Lähetä yllä oleva tuloste Claude Codelle."
fi
[ "$bad" = 0 ]
