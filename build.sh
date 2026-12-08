#!/bin/sh
# Build the page by joining the files in parts/ in a fixed order:
# all the .html fragments first (head through body, ending right before the
# script tag), then all the .js fragments as one script, with 12-boot.js last
# since its tail is the closing </script></body></html>.
set -e
cd "$(dirname "$0")/parts"
cat \
  01-head.html \
  02-setup.html \
  03-game.html \
  04-results.html \
  10-mp.html \
  13-fx.html \
  05-core.js \
  06-setup.js \
  07-shell.js \
  08-results-modes1.js \
  09-modes2.js \
  10-multi.js \
  11-mp-ui.js \
  13-fx.js \
  14-visuals.js \
  15-landmarks.js \
  16-mapgames.js \
  17-gimkit.js \
  12-boot.js \
  > ../site/index.html
