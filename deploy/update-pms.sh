#!/usr/bin/env bash
# Moves the project to the newest PMS workspace releases in Nexus (same as hospital's deploy/update-pms.sh):
#   Maven  org.strategy.workspace (pms-workspace.version in backend/pom.xml)
#   npm    @apta/pms-ui-* (frontend/package.json)
# Asks Nexus itself, so modules installed only in the local ~/.m2 do not count.
# Whether every imported module is declared is checked by `npm run build` (pms-workspace-check).
#
#   deploy/update-pms.sh            # NEXUS_USER / NEXUS_PASSWORD from the environment or .env
# Prints the versions; changes nothing when the project is already up to date.
set -euo pipefail

cd "$(dirname "$0")/.."
if [ -f .env ]; then set -a; . <(sed 's/\r$//' .env); set +a; fi   # tolerate Windows line endings
: "${NEXUS_USER:?set NEXUS_USER}"
: "${NEXUS_PASSWORD:?set NEXUS_PASSWORD}"
NEXUS_URL="${NEXUS_URL:-http://87.248.145.157:18081}"
export NEXUS_NPM_AUTH="$(printf '%s:%s' "$NEXUS_USER" "$NEXUS_PASSWORD" | base64 | tr -d '\n')"
# In WSL, `npm` is often the Windows one, which only sees variables listed in WSLENV (ignored outside WSL).
export WSLENV="${WSLENV:+$WSLENV:}NEXUS_NPM_AUTH"

# --- Maven: newest release of the BOM ------------------------------------------------------------------------------------
metadata="$(curl -fsS -u "$NEXUS_USER:$NEXUS_PASSWORD" \
  "$NEXUS_URL/repository/maven-releases/org/strategy/workspace/pms-workspace-bom/maven-metadata.xml")"
# highest version, not <release>: <release> is whatever was deployed last, e.g. a 3.1.0 backport after 4.0.0
maven_latest="$(sed -n 's:.*<version>\([0-9.]*\)</version>.*:\1:p' <<<"$metadata" | sort -V | tail -n 1)"
[ -n "$maven_latest" ] || { echo "no release versions in the BOM metadata" >&2; exit 1; }
maven_current="$(sed -n 's:.*<pms-workspace.version>\(.*\)</pms-workspace.version>.*:\1:p' backend/pom.xml)"
if [ "$maven_current" != "$maven_latest" ]; then
  sed -i "s:<pms-workspace.version>.*</pms-workspace.version>:<pms-workspace.version>$maven_latest</pms-workspace.version>:" backend/pom.xml
fi
echo "Maven org.strategy.workspace  $maven_current -> $maven_latest"

# --- npm: latest dist-tag of every @apta package the frontend uses ------------------------------------------------------
cd frontend
packages="$(node -p "Object.keys(require('./package.json').dependencies).filter(n => n.startsWith('@apta/')).join(' ')")"
targets=()
for pkg in $packages; do
  latest="$(npm view "$pkg" version)"
  # pinned exact versions in package.json (no lock file yet)
  current="$(node -p "require('./package.json').dependencies['$pkg']")"
  echo "npm   $pkg  $current -> $latest"
  [ "$current" = "$latest" ] || targets+=("$pkg@$latest")
done
if [ "${#targets[@]}" -gt 0 ]; then
  npm install --save-exact --no-audit --no-fund "${targets[@]}"
fi
