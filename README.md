# direct-manager

Host app for the PMS workspace modules (from `pms.backend`, released to Nexus). Installed: **direct** (Telegram/Instagram
auto-reply, inbox, stats, publish), **auth** (login), **settings** (users) + **host-defaults**. Version: `4.2.0`.

## Run (development)

```powershell
docker compose up -d mysql                # MySQL 8 (utf8mb4) on localhost:3307
cd backend; .\mvnw spring-boot:run        # :8080, modules create their tables (Flyway) on start
```

First start creates user `admin` / password `123456` (must be changed at first login). Admins see every Direct screen.
For real Telegram/Instagram traffic set `DIRECT_PUBLIC_BASE_URL`, `DIRECT_SECRET_KEY` and the `META_*` variables
(`.env.example`; details in `pms.backend/docs/workspace-modules/direct-module.md`).

Packages come from Nexus: set `NEXUS_USER`, `NEXUS_PASSWORD` (Maven) and `NEXUS_NPM_AUTH` (npm, base64 of `user:password`).
`backend/.mvn/maven.config` loads `.mvn/settings.xml` as global settings so the plain-HTTP Nexus is allowed.

Tests: `.\mvnw test` runs the workspace conformance suite (`DirectManagerConformanceTest`).

## Docker

Same images and flow as the hospital project: `backend/Dockerfile` (Spring Boot, layered) and `frontend/Dockerfile`
(nginx serving the SPA and proxying `/api/` to the backend; built from the repository root because the build checks
the frontend against `backend/`). Nexus credentials are build secrets, never image layers.

```powershell
$env:NEXUS_USER = '...'; $env:NEXUS_PASSWORD = '...'
docker compose up -d --build              # MySQL + backend + frontend on http://localhost/
```

## Release & deploy

Build machine (Git Bash on Windows; Docker must allow the plain-HTTP registry, see hospital `deploy/nexus/README.md`):

```bash
docker login 87.248.145.157:18082           # once
deploy/build-and-push.sh patch              # or minor | major | nothing (release the version in backend/pom.xml)
git push origin HEAD --follow-tags
```

It updates the PMS modules (`deploy/update-pms.sh`), writes the version into `backend/pom.xml` + `frontend/package.json`,
commits, tags `v<version>` and pushes `direct-manager-{backend,frontend}:<version>` and `:latest`.

Server 155.117.13.90 (replaces hospital there; uses the server's existing `mysql` container on `shared_network`):

1. `/etc/docker/daemon.json`: `{ "insecure-registries": ["87.248.145.157:18082"] }`, `sudo systemctl restart docker`,
   `docker login 87.248.145.157:18082`.
2. Stop hospital: in its `deploy/hospital` folder `docker compose down` (no `-v`: its data stays).
3. Copy `deploy/direct-manager/` to the server; `cp .env.example .env` and set `APP_TAG`, `DB_PASSWORD`,
   `DIRECT_SECRET_KEY`, `META_*`; create the signing keys (commands at the top of its `docker-compose.yml`).
4. `docker compose pull && docker compose up -d` (database `direct_manager` is created on the first start).
5. Host nginx: install `nginx-direct-manager.conf` instead of the hospital site (commands at its top).
6. Open `http://155.117.13.90/`, log in `admin` / `123456`, change the password.

Upgrade: `sed -i 's/^APP_TAG=.*/APP_TAG=<version>/' .env && docker compose pull && docker compose up -d`.
Telegram/Instagram webhooks need a public **https** domain in `DIRECT_PUBLIC_BASE_URL`; set `AUTH_COOKIE_SECURE=true`
once the site is on https.

## Adding a module

1. `backend/pom.xml`: add `<dependency><groupId>org.strategy.workspace</groupId><artifactId>pms-workspace-X</artifactId></dependency>` (no version, the BOM sets it).
2. `frontend`: `npm i @apta/pms-ui-X@<same version>` and import its `styles.css`; add its menu items and container to the shell.
3. Check `pms.backend/docs/workspace-modules/04-add-a-module-to-another-project.md` for extra beans or properties of that module.

Upgrading: change `pms-workspace.version` in `backend/pom.xml` and every `@apta/pms-ui-*` to the same version.
