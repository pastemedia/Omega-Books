#!/bin/sh
set -eu
npm run build
npm run check
npm test
node brand.mjs "$1"
node manifest.mjs "$1"
makensis -DRUNTIME="$1" setup.nsi
