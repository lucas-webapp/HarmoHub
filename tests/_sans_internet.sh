# À sourcer (run_all_fast.sh, run_cible.sh), depuis tests/ : coupe Internet aux navigateurs des bancs. Le pourquoi est dans _sans_internet.js.
PORT_MUR=$(mktemp)
node _sans_internet.js "$PORT_MUR" &
MUR=$!
trap 'kill $MUR 2>/dev/null; rm -f "$PORT_MUR"' EXIT
for _ in $(seq 50); do [ -s "$PORT_MUR" ] && break; sleep 0.1; done
[ -s "$PORT_MUR" ] || { echo "!! Le mandataire sans Internet n'a pas démarré : balayage annulé (ses rouges ne voudraient rien dire)."; exit 2; }
export HTTPS_PROXY="http://127.0.0.1:$(cat "$PORT_MUR")"
export https_proxy="$HTTPS_PROXY" HTTP_PROXY="$HTTPS_PROXY" http_proxy="$HTTPS_PROXY" NO_PROXY="localhost,127.0.0.1,::1" no_proxy="localhost,127.0.0.1,::1"
