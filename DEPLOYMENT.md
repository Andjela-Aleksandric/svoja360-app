# Puštanje u rad

## Kontrolna lista za lansiranje

### Tokom razvoja

- [ ] Koristimo Supabase Free i Vercel Hobby samo za razvoj. Nalozi, zdravstveni odgovori i fotografije su sintetički. Test mejlove šaljemo preko podrazumevanog Supabase SMTP-a, na test adrese koje taj servis dozvoljava.
- [ ] Zadržavamo postojeći Supabase Free projekat u Irskoj, `eu-west-1`. Vercel funkcije su podešene na Dublin, `dub1`.
- [ ] Proveravamo instalaciju i offline trening u avionskom režimu na fizičkom iPhone-u i Androidu. Anđela i Natalija na sintetičkim nalozima prolaze i ulogu klijentkinje i ulogu trenera, uz slanje i odgovor na check-in.
- [ ] Kad biramo produkcioni hosting, proveravamo Workers u odvojenom okruženju. Test pokriva Supabase sesiju i kolačiće, SSR, server actions, prijavu, potpisane linkove i offline trening.

### Pre prve klijentkinje

- [ ] Prelazimo na Supabase Pro u Irskoj. Proveravamo da su dnevne rezervne kopije aktivne, da projekat ne podleže pauziranju Free plana i da imamo zaseban plan oporavka fotografija u Storage-u. Probno vraćanje radimo u odvojenom okruženju.
- [ ] Biramo Vercel Pro u Dablinu, `dub1` ili Workers prema testu i zahtevima obrade podataka. Beležimo potvrđene lokacije baze, Storage-a, kopija, aplikacije, logova i slanja mejlova.
- [ ] Za prijavu prolaze pozivnica, jednokratni magic link, rezervni kod i MFA za Anđelu i Nataliju. Proveravamo šta se dogodi kad klijent za mejl prethodno otvori link.
- [ ] Registrujemo domen pošiljaoca i potvrđujemo pristup njegovom DNS-u. Domen još nemamo.
- [ ] Posle registracije povezujemo Scaleway Transactional Email Essential. Objavljujemo SPF i DKIM prema zapisima iz Scaleway konzole, uz DMARC. Proveravamo `Authentication-Results` zaglavlje primljene poruke i testiramo link i kod sa dve spoljne adrese.
- [ ] [Nacrt uslova korišćenja i politike privatnosti](PRIVACY_DRAFT.md) prolazi pravnu proveru. Odobrene uslove i politiku privatnosti objavljujemo kao jednu verziju koju klijentkinja prihvata pri prvom ulasku. Pravni osnov za obradu podataka o zdravlju potvrđuje pravnik pre rada sa stvarnim podacima.
- [ ] Na ekranu `/uslovi` (`src/app/(auth)/uslovi/page.tsx`) zamenjujemo razvojni tekst odobrenim. Brišemo napomenu „Nacrt za pravnu proveru. Namenjeno sintetičkim nalozima tokom razvoja.“ i, ako se tekst menja posle objave, podižemo `TERMS_VERSION` u aplikaciji i dozvoljenu verziju u `accept_client_terms` u bazi.
- [ ] Produkcioni push i deploy čekaju Anđelino odobrenje.

[Supabase regioni](https://supabase.com/docs/guides/platform/regions) · [Supabase planovi](https://supabase.com/pricing) · [Supabase kopije](https://supabase.com/docs/guides/platform/backups) · [Vercel uslovi](https://vercel.com/legal/terms)

## 1. Supabase projekat

1. Na [supabase.com](https://supabase.com) otvorite postojeći projekat **West EU (Ireland)**, `eu-west-1`.
2. **SQL Editor → New query**. Otvorite fajlove iz `supabase/migrations/` redom i svaki pokrenite (Run):
   1. `20261117000001_schema.sql`
   2. `20261117000002_security.sql`
   3. `20261117000003_reference_data.sql`
   4. `20261117000004_app_functions.sql`
   5. `20261117000005_strength.sql`
   6. `20261117000006_running_nutrition.sql`
   7. `20261121000007_running_week_minutes.sql`
   8. `20261121000008_food_log.sql`

   Migracije `20261207000009_coach_permissions.sql` i `20261208000010_checkin_v2.sql` se ovde ne pokreću. One idu tek u koraku 4.4, kada oba trenera imaju potvrđen TOTP.
3. U istom SQL editoru upišite mejlove trenera (pre nego što se prvi put prijave):

   ```sql
   insert into public.coach_allowlist (email) values ('mejl.andjele@primer.com'), ('mejl.natalije@primer.com');
   ```

   Svaki nalog čiji je mejl na ovoj listi dobija ulogu trenera. Svi ostali su klijenti.

## 2. Podešavanja prijave (Authentication)

1. **Authentication → Sign In / Providers → Email**: uključeno. **Allow new users to sign up: isključeno.**
   Klijenti ulaze samo preko pozivnice trenera, treneri preko pozivnice iz Supabase-a (korak 4).
2. **Authentication → URL Configuration**:
   - Site URL: adresa aplikacije, npr. `https://svoja360.vercel.app`
   - Redirect URLs: dodajte `https://svoja360.vercel.app/**` (i `http://localhost:3000/**` za razvoj)
3. U **Authentication → Email Templates** testiramo pozivnicu i magic link. Za rezervni kod šablon mora da sadrži `{{ .Token }}`. Za otpornost na automatski pregled linka koristimo `{{ .TokenHash }}` koji se proverava tek posle potvrde na stranici aplikacije. Ako razvojni projekat ograničava podešavanje šablona, rezervni kod proveravamo lokalno i potvrđujemo isporuku pre lansiranja.

   **Invite user**

   ```html
   <p>Pozvani ste u SVOJA 360.</p>
   <p><a href="{{ .SiteURL }}/potvrdi-prijavu?token_hash={{ .TokenHash }}&amp;type=invite">Otvorite pozivnicu</a></p>
   <p>Jednokratni kod za prijavu je <strong>{{ .Token }}</strong>.</p>
   ```

   **Magic link**

   ```html
   <p><a href="{{ .SiteURL }}/potvrdi-prijavu?token_hash={{ .TokenHash }}&amp;type=email">Potvrdite prijavu</a></p>
   <p>Jednokratni kod za prijavu je <strong>{{ .Token }}</strong>.</p>
   <p>Ako niste zatražili prijavu, zanemarite ovu poruku.</p>
   ```

4. Podrazumevani Supabase SMTP koristimo za sintetičke razvojne naloge. Scaleway podešavamo nakon registracije domena. Produkcioni izbor je **Scaleway Transactional Email Essential**. Obrada i čuvanje sadržaja, metapodataka, logova i kopija su u Francuskoj. Cenovnik uključuje 300 besplatnih poruka mesečno po organizaciji, bez pretplate. Slanje preko te kvote se naplaćuje.
   - U Scaleway dodajemo potvrđeni domen pošiljaoca. Iz konzole preuzimamo tačne vrednosti za SPF, DKIM i ostale zapise koje traži verifikacija. Ako domen već ima SPF, dopunjujemo postojeći zapis uz očuvanje ostalih pošiljalaca. Jedno DNS ime ima jedan SPF zapis.
   - U Supabase SMTP Settings unosimo `smtp.tem.scaleway.com`, port `587`, Project ID kao korisničko ime i ključ ovlašćen za slanje kao lozinku. Tajne unosimo direktno u podešavanja, a mejlom šaljemo samo pozivnicu ili podatke za jednokratnu prijavu.
   - Isključujemo praćenje klikova i proveravamo SPF, DKIM i DMARC u `Authentication-Results` zaglavlju primljene poruke. Proveravamo validaciju domena pre slanja sa prave adrese.

[Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Scaleway cenovnik](https://www.scaleway.com/fr/tarifs/managed-services/#transactional-email) · [Scaleway obrada podataka](https://www.scaleway.com/en/docs/transactional-email/reference-content/data-privacy/) · [Scaleway DNS](https://www.scaleway.com/en/docs/transactional-email/how-to/authenticate-domain/) · [Scaleway SMTP](https://www.scaleway.com/en/docs/transactional-email/reference-content/smtp-configuration/)

## 3. GitHub i Vercel

1. Kod je u privatnom GitHub repozitorijumu.
2. Na [vercel.com](https://vercel.com) (prijava preko GitHub-a) → **Add New → Project** → izaberite repozitorijum.
3. Framework se prepoznaje sam (Next.js). Pre prvog deploy-a otvorite **Environment Variables** i dodajte
   četiri promenljive iz `ENVIRONMENT.md` (vrednosti iz Supabase → Project Settings → API / API Keys):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (adresa koju dobijete od Vercel-a, npr. `https://svoja360.vercel.app`)
4. **Deploy.** Ako se adresa promeni (npr. sopstveni domen), ažurirajte `NEXT_PUBLIC_SITE_URL` u Vercel-u i
   Site URL / Redirect URLs u Supabase-u, pa pokrenite **Redeploy**.

## 4. Prvi treneri

1. Supabase → **Authentication → Users → Add user → Send invitation**, za svaki trenerski mejl iz koraka 1.3.
2. Trener otvara pozivnicu i potvrđuje prijavu. Pri prvom ulasku povezuje aplikaciju za autentifikaciju i potvrđuje prvi TOTP kod. Pri narednim prijavama unosi svež TOTP kod.
3. U aplikaciji: **Podešavanja** → upišite ime i broj telefona (klijenti ga vide kao WhatsApp kontakt)
   i proverite rok za nedeljni izveštaj.
4. Kada oba trenera imaju potvrđen TOTP, u **SQL Editor** redom pokrenite:
   9. `20261207000009_coach_permissions.sql`
   10. `20261208000010_checkin_v2.sql`

   Migracija 09 traži MFA i na nivou baze. Trener koji nije podesio TOTP posle nje ne vidi nijedan podatak. Klijentkinje posle nje jednom prihvataju uslove korišćenja. Migracija 10 dodaje novi nedeljni izveštaj i pokreće se posle migracije 09.

## 5. Prvi klijent

**Klijenti → Dodaj klijenta** → ostavite uključeno „Pošalji pozivnicu na mejl”. Klijentkinja otvara jednokratni link ili unosi kod iz mejla i ulazi u aplikaciju.

## Instalacija na telefon

- iPhone: Safari → Deli → „Dodaj na početni ekran”.
- Android: Chrome → meni → „Instaliraj aplikaciju”.

Pri prvom ulasku u browser aplikacija prikazuje korake i preporučuje instalaciju za pouzdaniji offline trening. WebKit navodi da Safari može da obriše IndexedDB, Local Storage, service worker registraciju i njegov keš posle sedam dana korišćenja Safarija bez interakcije sa sajtom. Za prvi domen aplikacije otvorene sa početnog ekrana važi izuzetak od tog ITP ograničenja.

[WebKit Tracking Prevention](https://webkit.org/tracking-prevention/#7-day-cap-on-all-script-writeable-storage)

## Kasnije izmene baze

Nove migracije se dodaju kao novi fajlovi u `supabase/migrations/` i pokreću u SQL editoru istim redom.
Postojeće migracije se ne menjaju posle puštanja u rad. Migracija `20261207000009_coach_permissions.sql` uvodi MFA za trenere, prihvatanje uslova i prag zdravstvenih signala. Pre nje oba trenera moraju da imaju potvrđen TOTP, inače posle primene ne vide nijedan podatak. Kada se pravno odobri tekst, objaviti odobrenu verziju u aplikaciji i uskladiti oznaku verzije u aplikaciji i bazi.

## Rezervne kopije

Free služi za sintetičke podatke i može da se pauzira posle nedelju dana neaktivnosti. Za Pro proveravamo dnevne kopije baze i probno vraćanje. Kopija baze pokriva metapodatke Storage-a, a fajlovi zahtevaju zaseban oporavak. Izvoz klijentkinje iz aplikacije služi za njen zahtev za pristup podacima.

[Supabase kopije](https://supabase.com/docs/guides/platform/backups)
