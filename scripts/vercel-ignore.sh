#!/bin/sh
# Vercel's "ignored build step": exit 0 skips the deploy, exit 1 builds.
# Compares with the last deployed commit (not just the one before), so a push of several commits
# where the last one is data-only still deploys the code in the earlier ones.
# Skip commits that only touch things the site reads live from GitHub (admin edits, photos)
# or never serves (update scripts, caches, workflows) - the free plan allows 100 deploys a day.
# Vercel clones shallowly, so the last deployed commit may be missing: fetch it, and if it still
# can't be found, build (never fail or skip on a comparison that couldn't be made).
base="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -n "$base" ] && ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  git fetch -q --depth=100 origin "$base" 2>/dev/null || git fetch -q --deepen=100 2>/dev/null || true
fi
[ -z "$base" ] && base="HEAD^"
git cat-file -e "$base^{commit}" 2>/dev/null || exit 1
git diff --quiet "$base" HEAD -- . \
  ':(exclude)public/overrides.json' ':(exclude)public/photos.json' ':(exclude)public/photos' ':(exclude)public/logos.json' ':(exclude)public/logos' ':(exclude)public/charauto.json' ':(exclude)public/charimgs.json' ':(exclude)public/charpick.json' ':(exclude)public/charimgs' ':(exclude)public/facts.json' ':(exclude)public/pfacts.json' ':(exclude)public/quality.json' ':(exclude)scripts/quality.py' \
  ':(exclude)data' ':(exclude)scripts/update.py' ':(exclude)scripts/import_drive_chars.py' ':(exclude)scripts/probe_anime.py' \
  ':(exclude)scripts/probe_ishim.py' ':(exclude)scripts/ishim_dates.py' ':(exclude).github'
[ $? -eq 0 ] && exit 0 || exit 1
