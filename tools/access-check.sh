#!/usr/bin/env bash
# B6 "Rekisteröityminen on estetty" ja "Ulkopuolinen ei näe tietoja" (TS-01–TS-03).
# Kysyy Supabasen rajapinnalta sovelluksen ohi, ettei kukaan muu kuin jäsen saa
# reseptejä tai kuvia. Ohje: docs/DEVELOPMENT.md, V5:n hyväksymistesti, kohta 8.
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
json_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }

# Salasana kulkee curlille syötteenä, ei komentorivillä.
sign_in() { # $1 = sähköposti, $2 = salasana → access token tai tyhjä
  printf '{"email":"%s","password":"%s"}' "$(json_escape "$1")" "$(json_escape "$2")" |
    curl -s -X POST "$URL/auth/v1/token?grant_type=password" -H "apikey: $KEY" \
      -H "Content-Type: application/json" --data-binary @- |
    grep -o '"access_token":"[^"]*"' | cut -d'"' -f4
}
rest() { # $1 = token (tyhjä = kirjautumaton), $2 = polku
  if [ -n "$1" ]; then curl -s "$URL/rest/v1/$2" -H "apikey: $KEY" -H "Authorization: Bearer $1"
  else curl -s "$URL/rest/v1/$2" -H "apikey: $KEY"; fi
}
image_status() { # $1 = token (tyhjä = kirjautumaton), $2 = polku → HTTP-tila
  if [ -n "$1" ]; then curl -s -o /dev/null -w "%{http_code}" "$URL/storage/v1/object/$2" -H "apikey: $KEY" -H "Authorization: Bearer $1"
  else curl -s -o /dev/null -w "%{http_code}" "$URL/storage/v1/object/$2" -H "apikey: $KEY"; fi
}
image_list() { # $1 = token (tyhjä = kirjautumaton), $2 = kansio
  local body="{\"prefix\":\"$2\"}"
  if [ -n "$1" ]; then curl -s -X POST "$URL/storage/v1/object/list/recipe-images" -H "apikey: $KEY" -H "Authorization: Bearer $1" -H "Content-Type: application/json" -d "$body"
  else curl -s -X POST "$URL/storage/v1/object/list/recipe-images" -H "apikey: $KEY" -H "Content-Type: application/json" -d "$body"; fi
}

echo "Projekti: $URL"
echo
read -r -p "Oma sähköposti (jäsen): " member_email
read -r -s -p "Oma salasana: " member_password; echo
read -r -p "Testitunnuksen sähköposti (EI jäsen): " test_email
read -r -s -p "Testitunnuksen salasana: " test_password; echo
echo

# --- Vertailu: jäsen saa tiedot, joten alla olevat kiellot eivät johdu väärästä kyselystä.
member=$(sign_in "$member_email" "$member_password")
unset member_password
if [ -z "$member" ]; then
  echo "Kirjautuminen omalla tunnuksella ei onnistunut: väärä sähköposti tai salasana, tai ei verkkoyhteyttä. Aja uudelleen."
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

# --- TS-01: uutta tiliä ei voi luoda. Testitunnus on jo olemassa, joten tiliä ei synny missään tapauksessa.
signup=$(printf '{"email":"%s","password":"Rekisteroitymistesti-%s"}' "$(json_escape "$test_email")" "$RANDOM$RANDOM" |
  curl -s -X POST "$URL/auth/v1/signup" -H "apikey: $KEY" -H "Content-Type: application/json" --data-binary @-)
expect "Rekisteröityminen on estetty (signup_disabled)" "$signup" "signup_disabled"

# --- TS-02, TS-03: kirjautumaton.
expect "Kirjautumaton ei saa reseptejä (42501)" "$(rest "" "recipes?select=id")" "42501"
if [ -n "$image_path" ]; then
  refused_status "Kirjautumaton ei saa kuvaa" "$(image_status "" "recipe-images/$image_path")"
  refused_status "Kuvalla ei ole julkista osoitetta" "$(image_status "" "public/recipe-images/$image_path")"
  refused_rows "Kirjautumaton ei näe kuvakansiota" "$(image_list "" "$folder/")"
fi

# --- TS-02, TS-03: kirjautunut, mutta ei jäsen.
outsider=$(sign_in "$test_email" "$test_password")
unset test_password
if [ -z "$outsider" ]; then
  result 1 "Testitunnuksella kirjautuminen (tarkista tunnus, salasana ja Auto Confirm User)" "ei access tokenia"
else
  answer=$(rest "$outsider" "recipes?select=id")
  [ "$answer" = "[]" ] && result 0 "Testitunnus ei saa reseptejä ([])" || result 1 "Testitunnus ei saa reseptejä ([])" "$answer"
  answer=$(rest "$outsider" "members?select=user_id")
  [ "$answer" = "[]" ] && result 0 "Testitunnus ei näe jäsenluetteloa ([])" || result 1 "Testitunnus ei näe jäsenluetteloa ([])" "$answer"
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
