#!/bin/sh
# Build the page, then a test copy with debug hooks and a local MQTT broker
cd "$(dirname "$0")" && ./build.sh
sed -e 's#^/\* ================= boot ================= \*/#window.__G = () => G; window.__D = D; window.__T = { makeQ, itemsFor, Deck }; window.__MP = () => ({ ROOM, CLIENT });\n&#' \
    -e "s#^const BROKERS = .*#const BROKERS = ['ws://127.0.0.1:9001'];#" \
    -e "s#choices: \[\[3, '3 min'\]#choices: [[0.5, '30 s'], [3, '3 min']#" site/index.html > site/test.html
grep -c "__MP\|127.0.0.1:9001\|30 s'\]" site/test.html
