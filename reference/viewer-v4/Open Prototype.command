#!/bin/zsh
cd "$(dirname "$0")"
# Already running? Just open it.
if curl -s -o /dev/null http://localhost:8850/season.js; then open http://localhost:8850; exit 0; fi
(sleep 1; open http://localhost:8850) &
node serve.js 8850
