#!/bin/sh
# Usage: sh rename.sh "New Name"   (English letters, numbers, spaces, hyphens)
set -eu
export LC_ALL=C
cd "$(dirname "$0")"

die() { printf '%s\n' "$1" >&2; exit 1; }
valid() {
  case $1 in *[!A-Za-z0-9\ -]*) return 1 ;; esac
  case $1 in *[A-Za-z0-9]*) return 0 ;; esac
  return 1
}

[ "$#" -eq 1 ] || die 'Usage: sh rename.sh "New Name"'
new=$1
valid "$new" || die 'Invalid name: use English letters, numbers, spaces and hyphens only.'

old=$(sed -n 's/.*"appName": *"\([^"]*\)".*/\1/p' capacitor.config.json)
valid "$old" || die 'Cannot read the current appName from capacitor.config.json'

set -- capacitor.config.json www/index.html android/app/src/main/res/values/strings.xml ios/App/App/Info.plist
for f in "$@"; do
  [ -f "$f" ] && [ -w "$f" ] || die "Missing or read-only: $f"
  grep -qF -- "$old" "$f" || die "Current name \"$old\" not found in $f"
done

safe=$(printf '%s' "$new" | sed 's/[\/&\\]/\\&/g')
for f in "$@"; do
  sed -i.bak "s/$old/$safe/g" "$f"
  rm "$f.bak"
done
npm run sync