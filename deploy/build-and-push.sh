#!/usr/bin/env bash
# Releases a version of direct-manager as Docker images in Nexus (same flow as hospital's deploy/build-and-push.sh).
#
#   docker login 87.248.145.157:18082          # once
#   deploy/build-and-push.sh                   # release the version in backend/pom.xml as it is (first release, or a retry)
#   deploy/build-and-push.sh patch             # 0.1.0 -> 0.1.1   (fixes)
#   deploy/build-and-push.sh minor             # 0.1.0 -> 0.2.0   (new features)
#   deploy/build-and-push.sh major             # 0.1.0 -> 1.0.0   (breaking changes)
#
# Steps: newest PMS workspace releases (deploy/update-pms.sh) -> version into backend/pom.xml + frontend/package.json ->
# commit + git tag v<version> -> images <registry>/direct-manager-{backend,frontend}:<version> and :latest.
# The version is what goes into APP_TAG on the server (deploy/direct-manager/.env).
# NEXUS_USER / NEXUS_PASSWORD come from the environment or .env.
set -euo pipefail

cd "$(dirname "$0")/.."
if [ -f .env ]; then set -a; . <(sed 's/\r$//' .env); set +a; fi   # tolerate Windows line endings
# PUSH_REGISTRY, not REGISTRY: .env may set REGISTRY=local for plain local builds
export REGISTRY="${PUSH_REGISTRY:-87.248.145.157:18082}"
: "${NEXUS_USER:?set NEXUS_USER (Nexus account for the PMS packages)}"
: "${NEXUS_PASSWORD:?set NEXUS_PASSWORD}"
bump="${1:-}"
case "$bump" in ""|patch|minor|major) ;; *) echo "usage: $0 [patch|minor|major]" >&2; exit 2 ;; esac

dirty() { [ -n "$(git status --porcelain --untracked-files=no)" ]; }
# project version = the <version> right after <artifactId>direct-manager</artifactId> in backend/pom.xml
pom_version() { sed -n '/<artifactId>direct-manager<\/artifactId>/{n;s:.*<version>\(.*\)</version>.*:\1:p;}' backend/pom.xml; }
# package.json, and the lock file once there is one
frontend_files() { ls frontend/package.json frontend/package-lock.json 2>/dev/null; }

if dirty; then
  echo "Uncommitted changes: commit first, so the version names exactly the code in the image." >&2
  exit 1
fi

echo "==> newest PMS workspace releases"
deploy/update-pms.sh
if dirty; then
  pms="$(sed -n 's:.*<pms-workspace.version>\(.*\)</pms-workspace.version>.*:\1:p' backend/pom.xml)"
  git add backend/pom.xml $(frontend_files)
  git commit -q -m "chore(deps): PMS workspace modules and UI packages $pms"
  echo "committed the update ($pms)"
fi

# --- version -------------------------------------------------------------------------------------------------------------
current="$(pom_version)"
base="${current%-SNAPSHOT}"
[[ "$base" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] || { echo "backend/pom.xml version '$current' is not MAJOR.MINOR.PATCH" >&2; exit 1; }
major="${BASH_REMATCH[1]}" minor="${BASH_REMATCH[2]}" patch="${BASH_REMATCH[3]}"
case "$bump" in
  major) version="$((major + 1)).0.0" ;;
  minor) version="$major.$((minor + 1)).0" ;;
  patch) version="$major.$minor.$((patch + 1))" ;;
  "")    version="$base" ;;
esac

# a released version is never rebuilt from other code
if git rev-parse -q --verify "refs/tags/v$version" > /dev/null; then
  if [ "$(git rev-list -n 1 "v$version")" != "$(git rev-parse HEAD)" ]; then
    echo "Version $version was already released from another commit (tag v$version)." >&2
    echo "Release the new code as a new version: $0 patch | minor | major" >&2
    exit 1
  fi
else
  sed -i "/<artifactId>direct-manager<\/artifactId>/{n;s:<version>.*</version>:<version>$version</version>:;}" backend/pom.xml
  node -e '
    const fs = require("fs"), v = process.argv[1];
    for (const f of process.argv.slice(2)) {
      const j = JSON.parse(fs.readFileSync(f, "utf8"));
      j.version = v;
      if (j.packages && j.packages[""]) j.packages[""].version = v;
      fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
    }' "$version" $(frontend_files)
  [ "$(pom_version)" = "$version" ] || { echo "could not write version $version into backend/pom.xml" >&2; exit 1; }
  if dirty; then
    git add backend/pom.xml $(frontend_files)
    git diff --cached --quiet || git commit -q -m "chore(release): $version"
  fi
  git tag -a "v$version" -m "Release $version"
  echo "==> version $version (tag v$version)"
fi
export APP_TAG="$version"

# --- images --------------------------------------------------------------------------------------------------------------
echo "==> building $REGISTRY/direct-manager-{backend,frontend}:$APP_TAG"
docker compose build backend frontend

echo "==> pushing"
for image in direct-manager-backend direct-manager-frontend; do
  docker push "$REGISTRY/$image:$APP_TAG"
  docker tag "$REGISTRY/$image:$APP_TAG" "$REGISTRY/$image:latest"
  docker push "$REGISTRY/$image:latest"
done

cat <<EOF

Released $APP_TAG.
  Publish the commit and tag:   git push origin HEAD --follow-tags
  On the server (deploy/direct-manager):
    sed -i 's/^APP_TAG=.*/APP_TAG=$APP_TAG/' .env && docker compose pull && docker compose up -d
EOF
