# Lokalni Supabase za razvoj i testiranje

Ovo podiže lokalnu kopiju Supabase servisa bez Docker-a: PostgreSQL 16, Supabase Auth (GoTrue),
PostgREST, Supabase Storage i mali gateway na `http://127.0.0.1:54321` (isti oblik URL-a kao pravi Supabase).
Koristi se samo za razvoj i automatske testove. Produkcija koristi Supabase projekat.

## macOS bez Docker-a

Treba vam samo Homebrew: `brew install postgresql@16 postgrest`. Zatim iz korena repozitorijuma:

```bash
scripts/local-supabase/dev-stack.sh start   # prvi put pravi bazu, primenjuje migracije i ubacuje demo podatke
set -a; source .local-supabase/app.env; set +a; npm run dev
scripts/local-supabase/dev-stack.sh stop
scripts/local-supabase/dev-stack.sh reset   # briše lokalnu bazu i fajlove pa sve podiže ispočetka
```

- Pravi Auth i Storage su ovde zamenjeni malim servisima iz ovog foldera (`auth-stub.js`, `storage-stub.js`).
  Svaki poziv ide kroz bazu sa ulogom i JWT-om korisnika, pa RLS radi isto kao na Supabase-u.
- Prijava je kodom `123456` za postojeće naloge `trener@demo.local` i `jelena@demo.local`. Trener odmah dobija
  sesiju sa MFA (aal2). Ekrani za uključivanje MFA i slanje mejlova traže pravi Supabase Auth (Linux uputstvo ispod).
- Storage sluša na portu 54333, jer macOS port 5000 drži za AirPlay. Fajlovi se čuvaju u `.local-supabase/storage`.
- Sve što stack napravi (baza, ključevi, logovi, fajlovi) je u `.local-supabase/`, koji git ignoriše.

## Jednokratna priprema (Linux)

```bash
sudo mkdir -p /opt/sb && cd /opt/sb
curl -sSL https://github.com/PostgREST/postgrest/releases/download/v12.2.3/postgrest-v12.2.3-linux-static-x64.tar.xz | tar xJ
curl -sSL https://github.com/supabase/auth/releases/download/v2.164.0/auth-v2.164.0-x86.tar.gz | tar xz
git clone --depth 1 --branch v1.11.13 https://github.com/supabase/storage.git storage
(cd storage && npm ci --ignore-scripts && npm rebuild fs-xattr --nodedir=<putanja do node headera> && npm run build)
cp <repo>/scripts/local-supabase/* /opt/sb/
```

Zatim napravite `keys.env` sa tri vrednosti: `JWT_SECRET` (nasumičan string od bar 32 znaka) i
`ANON_KEY` / `SERVICE_KEY` (HS256 JWT potpisani tom tajnom, sa `role` = `anon` odnosno `service_role`).
Pokrenite `./up.sh`. `FRESH=1 ./up.sh` briše bazu i ponovo primenjuje sve migracije.

- Mejlovi (pozivnice, nova lozinka) se ne šalju napolje. Čuvaju se kao fajlovi u `/opt/sb/mails`.
- Trenera dodajete ovako: upišite email u `coach_allowlist`, pa `./mkuser.sh <email> <lozinka> "<Ime>"`.
- Posle nove migracije pokrenite `notify pgrst, 'reload schema';` da PostgREST vidi nove funkcije.

`.env.local` za aplikaciju:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY iz keys.env>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_KEY iz keys.env>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```
