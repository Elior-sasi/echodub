#!/bin/sh
# Vercel's "ignored build step": exit 0 skips the deploy, exit 1 builds.
# Compares with the last deployed commit (not just the one before), so a push of several commits
# where the last one is data-only still deploys the code in the earlier ones.
# Skip commits that only touch things the site reads live from GitHub (admin edits, photos)
# or never serves (update scripts, caches, workflows) - the free plan allows 100 deploys a day.
git diff --quiet "${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}" HEAD -- . \
  ':(exclude)public/overrides.json' ':(exclude)public/photos.json' ':(exclude)public/photos' ':(exclude)public/logos.json' ':(exclude)public/logos' ':(exclude)public/charauto.json' ':(exclude)public/charimgs.json' ':(exclude)public/charpick.json' ':(exclude)public/charimgs' ':(exclude)public/facts.json' \
  ':(exclude)data' ':(exclude)scripts/update.py' ':(exclude)scripts/probe_anime.py' \
  ':(exclude)scripts/probe_ishim.py' ':(exclude)scripts/ishim_dates.py' ':(exclude).github'
