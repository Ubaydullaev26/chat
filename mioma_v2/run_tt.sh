#!/bin/bash
# Конвейер «Сколько месяцев?»: дождаться озвучки → звук → рендер → сборка.
set -e
cd "$(dirname "$0")"
until [ -f three/v2/tt/lines.json ]; do sleep 20; done
python3 - <<'PY'
import json
J=json.load(open('three/v2/tt/lines.json')); L=J['lines']; D=J['duration']
json.dump({"anim":[0,D],"real":[0,D],"duration":D,"voice":[[l['start'],l['end']] for l in L]},open('timeline_tt.json','w'))
PY
python3 music_tt.py timeline_tt.json voice_tt.wav mix_tt.wav three/v2/tt/lines.json
EP=tt node render.js toon 2 2 0 "" 2 ru > render_tt.log 2>&1
./build_tt.sh
