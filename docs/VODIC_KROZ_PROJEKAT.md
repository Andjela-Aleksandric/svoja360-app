# Vodič kroz projekat SVOJA 360 / NA FITNESS

Ovaj vodič objašnjava aplikaciju od nule. Namenjen je nekome ko ume da čita kod, ali ovaj projekat vidi prvi put. Svaki stručni pojam je objašnjen kad se prvi put pojavi. Putanje do fajlova su relativne u odnosu na koren repozitorijuma `svoja360-app`.

Stanje opisano ovde odgovara commitu `79769d4` od 8.12.2026.

## Sadržaj

1. Tehnologije i zašto baš one
2. Tok podataka kroz četiri glavna scenarija
3. Baza, RLS i bezbednost na konkretnim primerima
4. Funkcionalnosti i poslovna pravila sa lokacijom u kodu
5. Mapa fajlova za čitanje, od najlakšeg ka najtežem
6. Komande za pokretanje, testove i objavu
7. Trenutno stanje projekta

---

## 1. Tehnologije i zašto baš one

Aplikacija ima dve uloge. **Trener** (Anđela i Natalija) pravi programe, prati klijente i čita izveštaje. **Klijent** beleži treninge, trčanje, ishranu i jednom nedeljno šalje izveštaj. Sve radi na telefonu, a trener najčešće radi sa računara.

Ceo izbor tehnologija vodi jedno ograničenje. Dva trenera bez tima programera moraju da održavaju aplikaciju koja čuva zdravstvene podatke, uz trošak blizu nule. Zato je izabran mali broj alata koji sami rešavaju najteže delove, prijavu, bazu, fajlove i hosting.

### Next.js 15 sa App Router-om

**Next.js** je okvir (framework) nad bibliotekom React. **React** crta interfejs od komponenti, malih delova ekrana koji se slažu kao kocke. Next.js dodaje rutiranje, renderovanje na serveru i način da se iz browsera pozove kod na serveru.

**App Router** je način organizacije gde folder u `src/app` postaje adresa. Folder `src/app/klijent/treninzi` je stranica `/klijent/treninzi`. Fajl `page.tsx` u folderu je sama stranica, a `layout.tsx` je okvir koji se deli među svim stranicama ispod njega.

Zašto Next.js. Jedan projekat sadrži i interfejs i server, pa ne postoji poseban backend koji treba održavati. Vercel ga pokreće bez podešavanja.

**Server Component** je React komponenta koja se izvršava samo na serveru. Ona čita bazu i šalje browseru gotov HTML. Većina stranica u projektu je takva, na primer `src/app/trener/page.tsx`. Prednost je što upiti ka bazi i ključevi nikad ne stižu do telefona.

**Client Component** počinje redom `"use client"` i izvršava se u browseru. Koristi se samo tamo gde treba interakcija, na primer zapisnik treninga `src/components/strength/workout-logger.tsx`.

**Server Actions** su funkcije označene sa `"use server"` koje browser poziva kao običnu funkciju, a one se izvršavaju na serveru. Primer je `logWorkoutAction` u `src/app/actions/workouts.ts`. Tako forma ne mora da zna adresu nekog API-ja. Svaka akcija prvo proverava ko je poziva (`assertCoach` ili `assertClient` iz `src/lib/auth.ts`), pa tek onda radi.

**Middleware** je kod koji se izvršava pre svakog zahteva. Ovde je u `src/middleware.ts` i osvežava sesiju, a neprijavljenog korisnika šalje na `/prijava`.

### TypeScript

**TypeScript** je JavaScript sa tipovima. Tip kaže šta promenljiva sme da sadrži, pa greške kao „prosleđen broj umesto datuma“ pucaju pre pokretanja, a ne kod klijenta. Komanda `npx tsc --noEmit` proverava ceo projekat.

### Tailwind CSS 4, Radix UI, Motion, Recharts

**Tailwind** piše stil kao klase direktno na elementu, na primer `rounded-full px-4`. Nema posebnih CSS fajlova koji se razilaze sa kodom. Boje i teme su u `src/app/globals.css`.

**Radix UI** daje dostupne gradivne delove, dijaloge, padajuće liste i tabove, koji rade sa tastaturom i čitačem ekrana. Projekat ih samo stilizuje u `src/components/ui`.

**Motion** radi animacije, a **Recharts** grafikone telesne mase, obima treninga i trendova.

### Supabase

**Supabase** je usluga koja daje četiri stvari odjednom.

- **PostgreSQL baza** čuva sve podatke. Postgres je zrela relaciona baza, što znači da su podaci u tabelama povezanim ključevima.
- **Supabase Auth** vodi naloge, prijavu kodom iz mejla, pozivnice i MFA.
- **Supabase Storage** čuva fajlove, fotografije napretka, nalaze i GPX fajlove trčanja. Fajlovi su u privatnoj „kanti“ (bucket) `client-files`.
- **PostgREST** pretvara tabele u API, pa kod piše `supabase.from("clients").select(...)` umesto ručnog SQL-a.

Zašto Supabase. Bezbednost se piše jednom, u bazi, kroz RLS. Čak i kad bi neko zaobišao aplikaciju i direktno pozvao API, baza i dalje ne bi pustila tuđe podatke. To je najjači razlog izbora za aplikaciju sa zdravstvenim podacima.

**RLS (Row Level Security)** je pravilo u Postgresu koje za svaki red tabele odlučuje da li ga trenutni korisnik sme da vidi ili menja. Detaljno je objašnjeno u poglavlju 3.

**Migracija** je SQL fajl koji menja šemu baze, odnosno tabele, kolone, funkcije i pravila. Migracije su u `supabase/migrations`, imenovane datumom, i pokreću se redom. Postojeća migracija se nikad ne menja posle objave, nego se dodaje nova.

### Vercel

**Vercel** pokreće Next.js aplikaciju na internetu. Na svaki push na GitHub sam pravi build i daje HTTPS adresu. Funkcije su podešene na Dablin (`vercel.json`, region `dub1`), blizu Supabase baze u Irskoj, da svaki upit ne putuje preko okeana.

### PWA

**PWA (Progressive Web App)** je sajt koji može da se instalira na telefon kao aplikacija, bez App Store-a. Za to trebaju tri stvari.

- **Manifest** (`src/app/manifest.ts`) opisuje ime, boje i ikonice.
- **Service worker** (`public/sw.js`) je skripta koja stoji između aplikacije i mreže. Ovde čuva stranicu „nema interneta“ i današnji trening, pa klijent može da trenira u teretani bez signala.
- **Ikonice**, među njima `apple-touch-icon` od 180×180 piksela za iPhone (`public/icons`).

Zašto PWA umesto prave iOS aplikacije. Nema troška Apple naloga, nema čekanja na odobrenje, a jedna baza koda radi na iPhone-u, Androidu i računaru.

### Zod

**Zod** proverava podatke koji stižu sa forme pre nego što odu u bazu. Primer je `workoutSchema` u `src/app/actions/workouts.ts`, koji odbija težinu veću od 500 kg ili datum u pogrešnom obliku.

### Vitest i SQL testovi

**Vitest** pokreće testove čiste logike, računanje perioda, 1RM procene, tempa i makroa. Fajlovi se završavaju na `.test.ts`.

**SQL testovi** u `supabase/tests` podižu privremenu Postgres bazu, primene sve migracije i proveravaju da klijent ne vidi tuđe podatke, da trener bez MFA ne vidi ništa i slično. Pokreće ih `scripts/test-db.sh`.

---

## 2. Tok podataka kroz četiri glavna scenarija

### Scenario A. Prijava

1. Korisnik otvara `/prijava` i upisuje mejl. Forma je `src/app/(auth)/prijava/sign-in-form.tsx`.
2. Browser poziva `signInWithOtp` sa `shouldCreateUser: false`. **OTP (one-time password)** je jednokratni kod. Opcija znači da se nalog ne pravi sam, pa nepoznat mejl ne može da uđe.
3. Supabase šalje mejl sa linkom i šestocifrenim kodom.
4. Ako korisnik klikne link, stiže na `/potvrdi-prijavu` ili `/auth/callback`, gde `src/app/auth/confirm/route.ts` ili `src/app/auth/callback/route.ts` menja token za sesiju. Ako upiše kod, forma poziva `verifyOtp`.
5. **Sesija** je dokaz da je korisnik prijavljen. Čuva se u kolačiću (cookie), a `src/lib/supabase/middleware.ts` je osvežava na svakom zahtevu.
6. Početna stranica `src/app/page.tsx` čita ulogu i šalje trenera na `/trener`, a klijenta na `/klijent`.
7. **Trener** mora da ima MFA. `requireCoach` u `src/lib/auth.ts` proverava da li je sesija na nivou `aal2` i ako nije, šalje ga na `/mfa`.
8. **Klijent** mora da prihvati uslove korišćenja. `requireClient` ga šalje na `/uslovi` dok ne prihvati verziju `v1`.

**MFA (multi-factor authentication)** znači prijavu sa dva dokaza. Prvi je kod iz mejla, a drugi kod iz aplikacije za autentifikaciju na telefonu (TOTP, kod koji se menja na 30 sekundi).

**AAL (Authenticator Assurance Level)** je nivo pouzdanosti sesije. `aal1` znači samo jedan dokaz, a `aal2` oba. Supabase upisuje nivo u token, a baza ga čita (vidi poglavlje 3).

### Scenario B. Trener dodaje klijenta i dodeljuje mu planove

1. Trener na `/trener/klijenti/novi` popuni formu. Akcija `createClientAction` u `src/app/trener/klijenti/actions.ts` proveri podatke Zod-om i upiše red u tabelu `clients`.
2. Ako je uključena pozivnica, `sendInvite` koristi **service role ključ**. To je ključ koji zaobilazi RLS i postoji samo na serveru (`src/lib/supabase/admin.ts`). Koristi se samo za pozivnicu i trajno brisanje.
3. Klijent otvori pozivnicu. Okidač (trigger) `handle_new_user` u bazi pravi profil sa ulogom `client` i povezuje novi nalog sa već upisanim redom u `clients` po mejlu. **Trigger** je funkcija koju baza sama pokrene posle neke izmene.
4. Trener na profilu klijenta klikne „Dodeli šablon“ (`src/app/trener/klijenti/[id]/assign-templates.tsx`). Bira trening, trčanje i ishranu i jedan datum važenja.
5. `assignTemplatesAction` u `src/app/trener/trening/actions.ts` poziva SQL funkcije `copy_training_program`, `copy_running_program` i `copy_nutrition_plan`. One kopiraju ceo šablon sa nedeljama, danima i vežbama u lični nacrt klijenta.
6. Nacrt (`status = 'draft'`) klijent ne vidi. Kad trener klikne „Objavi“ i izabere datum, `setProgramStatusAction` postavlja `status = 'active'` i `start_date`.
7. Ako je datum u budućnosti, stari plan važi do tog dana. Ko je „na snazi“ računa `pickCurrent` u `src/lib/plans/current.ts`.

### Scenario C. Klijent beleži trening, i bez interneta

1. Klijent otvara `/klijent/treninzi/<id dana>`. Stranica čita program i istoriju vežbi i crta `WorkoutLogger`.
2. Svaka promena serije se odmah čuva u `localStorage` telefona kao nacrt (`saveDraft` u `src/lib/strength/offline-queue.ts`). **localStorage** je mala memorija browsera koja preživi zatvaranje aplikacije.
3. Kad klijent klikne „Završi trening“, trening ide u red za slanje (`enqueue`), pa se šalje na `/klijent/treninzi/sinhronizacija`.
4. Server poziva SQL funkciju `log_workout` (`supabase/migrations/20261117000005_strength.sql`). Ona upisuje sesiju i serije u tabele `workout_sessions` i `workout_sets`.
5. Ako nema interneta, trening ostaje u redu. `src/components/pwa/workout-sync.tsx` ga šalje čim se veza vrati.
6. Isti trening može da stigne dvaput, na primer posle prekida veze. `log_workout` je zato **idempotentna**, što znači da ponovljeni poziv sa istim podacima daje isti rezultat. Ključ je `id` treninga koji pravi telefon, a polje `device_updated_at` sprečava da starija verzija pregazi noviju sa drugog uređaja.
7. Da bi trening radio bez signala, service worker unapred čuva stranice treninga. Spisak dobija sa `/klijent/treninzi/priprema` (`src/app/klijent/treninzi/priprema/route.ts`) i proverava da pripadaju istom korisniku (`X-Workout-Owner`). Na odjavu briše keš, pa sledeća osoba na istom telefonu ne vidi tuđi trening.

### Scenario D. Nedeljni izveštaj

1. Izveštaj pokriva nedelju od ponedeljka do nedelje. Otvara se u nedelju u 18.00, a rok je ponedeljak u 12.00 po beogradskom vremenu. Posle roka ostaje otvoren i označen kao zakasneo, sve do otvaranja sledećeg.
2. Sva računica vremena je u `src/lib/utils/periods.ts`, funkcija `checkinWindow`. Vreme se pretvara u beogradski zidni sat preko `Intl`, pa prelazak na letnje i zimsko vreme ne pomera rok. Vrednosti otvaranja i roka trener menja u podešavanjima, a čuvaju se u tabeli `app_settings` (`checkin_opens`, `checkin_deadline`).
3. Klijent na `/klijent/izvestaji` započne izveštaj. `startCheckinAction` u `src/app/actions/questionnaire.ts` pravi red u `questionnaire_submissions` sa statusom `draft`.
4. `checkinPrefill` u `src/lib/data/checkin-prefill.ts` popunjava prvi korak iz dnevnika, broj odrađenih treninga, kilometre i prosečnu težinu. Uz polje stoji oznaka „Iz dnevnika“.
5. Forma `src/components/questionnaire/questionnaire-form.tsx` ima tri koraka. Težina, obimi, ciklus i fotografije mogu da se preskoče. Preskakanje se čuva kao vrednost `{"skipped": true}`, pa trener vidi „Preskočeno“, a ne prazno polje.
6. Svaki korak se čuva odmah (`saveAnswersAction`), pa klijent može da prekine i nastavi.
7. Slanje (`submitSubmissionAction`) proverava obavezna polja, menja status u `submitted` i prepisuje težinu i obime u `body_measurements`, da grafikoni imaju jedan izvor.
8. Trener na `/trener/izvestaji` vidi listu za nedelju, otvara izveštaj i klikne „Pregledano“. Okidač `guard_submission_update` u bazi tada zaključava izveštaj, pa ga klijent više ne može menjati.

---

## 3. Baza, RLS i bezbednost na konkretnim primerima

### Glavne tabele

- **`profiles`** ima jedan red po nalogu, sa ulogom `coach` ili `client`.
- **`coach_allowlist`** je spisak mejlova trenera. Ko je na spisku, dobija ulogu trenera pri prvoj prijavi.
- **`clients`** je karton klijenta (ime, mejl, telefon, datum početka, status). Polje `user_id` ga vezuje za nalog.
- **Upitnici** su u `questionnaire_templates`, `questionnaire_sections` i `questionnaire_questions` (šablon), a odgovori u `questionnaire_submissions` i `questionnaire_answers`. Početni upitnik i nedeljni izveštaj dele ovu strukturu, razlikuje ih polje `kind`.
- **Snaga** je u `training_programs`, `training_weeks`, `training_days`, `exercise_prescriptions` i `prescription_sets` (plan), a urađeno u `workout_sessions` i `workout_sets`.
- **Trčanje** je u `running_programs`, `running_weeks`, `running_workouts` i `running_segments` (plan), a urađeno u `running_activities`.
- **Ishrana** je u `nutrition_plans`, `nutrition_plan_days`, `meals` i `meal_items` (plan). Dnevnik je u `food_log_entries` i `water_logs`, a početni trodnevni dnevnik u `nutrition_diary_days` i `nutrition_diary_items`.
- **`body_measurements`** čuva težinu i obime.
- **`client_files`** je spisak fajlova, a sami fajlovi su u Storage-u.
- **`coach_notes`** su interna zapažanja trenera, klijent ih nikad ne vidi.
- **`audit_log`** beleži ko je šta menjao i ko je čitao zdravstvene odgovore.
- **`app_settings`** čuva podešavanja kao što su rok izveštaja i prag stresa.

Šablon i lični plan su ista tabela. Šablon ima `client_id = null`, lični plan ima popunjen `client_id`. Zato kopiranje šablona ne zahteva posebnu strukturu.

### Kako RLS radi

Kad je RLS uključen na tabeli, baza za svaki upit doda nevidljiv uslov iz pravila (policy). Pravilo ima dva dela. **`using`** odlučuje koje redove korisnik vidi, a **`with check`** koje redove sme da upiše.

Baza zna ko pita jer svaki zahtev nosi **JWT (JSON Web Token)**, potpisan token sa korisnikovim id-jem i nivoom AAL. Funkcija `auth.uid()` vraća id iz tokena.

**Primer 1. Klijent vidi samo svoje treninge.** U `supabase/migrations/20261117000002_security.sql` tabela `workout_sessions` ima pravilo `client_own_all`, koje pušta red samo ako je `client_id = public.current_client_id()`. Funkcija `current_client_id()` vraća id klijenta za prijavljeni nalog, i to samo ako nalog nije arhiviran i ako je prihvatio uslove. Ako Jelena pošalje upit za sve treninge, baza joj vrati samo njene, bez greške i bez traga da postoje tuđi.

**Primer 2. Klijent ne vidi nacrt plana.** Tabela `training_programs` ima pravilo `client_visible`, koje pušta samo planove tog klijenta sa statusom `active` ili `completed`. Nacrt ostaje nevidljiv dok ga trener ne objavi.

**Primer 3. Trener vidi sve, ali samo sa MFA.** Svaka tabela sa podacima klijenata ima pravilo `coach_all` sa uslovom `public.is_coach()`. Migracija `20261207000009_coach_permissions.sql` je promenila `is_coach()` tako da traži i ulogu trenera i `aal = 'aal2'` u tokenu. Dodata su i **restriktivna pravila** `coach_requires_mfa`. Obično pravilo dodaje dozvolu, a restriktivno je uslov koji mora da važi uvek. Trenerski nalog bez MFA zato ne vidi ni jedan red, čak ni kroz pravila namenjena klijentima.

**Primer 4. Uloga ne može da se promeni iz aplikacije.** Korisnik sme da menja samo `full_name`, `phone` i `avatar_path` u svom profilu (`grant update (...)`). Okidač `protect_profile_role` dodatno odbija svaku promenu uloge osim od administratora baze.

**Primer 5. Fajl ne može da se otpremi bez registracije.** Klijent prvo poziva `registerFileAction`, koja upisuje red u `client_files` i vraća putanju oblika `<client_id>/<vrsta>/<uuid>.<ekstenzija>`. Pravilo `client_files_client_insert` na `storage.objects` dozvoljava otpremanje samo na putanju koja je već registrovana i počinje id-jem tog klijenta. Fajl se čita samo preko **potpisanog linka** koji važi 10 minuta (`signFiles` u `src/lib/data/questionnaire.ts`), a bucket nije javan.

**Primer 6. Zdravstveni odgovori se otvaraju svesno.** Odgovori o bolu, stresu, snu i ciklusu na stranici izveštaja nisu prikazani odmah. Trener klikne da ih otvori, a funkcija `read_health_answers` ih vrati i u istom koraku upiše `READ_HEALTH` u `audit_log`. Spisak takvih pitanja je u `src/lib/questionnaire/health-privacy.ts`. Ovo je pravilo aplikacije i revizije, a ne RLS zabrana, jer trener tehnički i dalje ima pravo čitanja nad tabelom odgovora.

**Primer 7. Anonimni posetilac ne vidi ništa.** Migracija bezbednosti radi `revoke all ... from anon`, pa neprijavljen zahtev ne može da čita ni jednu tabelu aplikacije.

### Funkcije sa `security definer`

Neke funkcije, kao `is_coach()` i `current_client_id()`, imaju oznaku `security definer`. To znači da rade sa pravima vlasnika funkcije, a ne korisnika. Potrebno je jer pravilo nad tabelom `profiles` ne bi smelo da čita samo sebe u krug. Sve takve funkcije imaju `set search_path = ''`, što sprečava podmetanje lažne tabele sa istim imenom.

### Ključevi

- **Anon ključ** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) je javan po dizajnu i nalazi se u browseru. Sam po sebi ne daje ništa, jer zaštitu daje RLS.
- **Service role ključ** (`SUPABASE_SERVICE_ROLE_KEY`) zaobilazi RLS. Postoji samo na serveru, nikad u kodu ni na GitHub-u.

### Ostale zaštite

- `next.config.ts` šalje sigurnosna zaglavlja. `X-Frame-Options: DENY` sprečava ubacivanje aplikacije u tuđ sajt, a `nosniff` sprečava da browser pogađa tip fajla.
- `safeAuthRedirect` u `src/lib/authentication/redirect.ts` dozvoljava povratak posle prijave samo na `/klijent` ili `/trener`, pa link iz mejla ne može da odvede na tuđ sajt.
- `audit_log` automatski beleži izmene klijenata, planova, izveštaja, fajlova i beleški (okidač `write_audit_log`).

---

## 4. Funkcionalnosti i poslovna pravila sa lokacijom u kodu

### Prijava i nalozi

- **Prijava kodom ili linkom iz mejla, bez samoregistracije.** `src/app/(auth)/prijava/sign-in-form.tsx`
- **Uloga po spisku trenera.** Trigger `handle_new_user` u `supabase/migrations/20261117000001_schema.sql`
- **MFA obavezan za trenere.** `src/app/(auth)/mfa`, `requireCoach` u `src/lib/auth.ts`, migracija `20261207000009_coach_permissions.sql`
- **Prihvatanje uslova pre prvog ulaska klijenta.** `src/app/(auth)/uslovi`, funkcija `accept_client_terms`, verzija u `src/lib/authentication/terms.ts`
- **Zaboravljena i nova lozinka.** `src/app/(auth)/zaboravljena-lozinka`, `src/app/(auth)/nova-lozinka`

### Trener

- **Kontrolna tabla sa listom za pažnju.** Klijent upada na listu ako nije poslao izveštaj posle roka, nema aktivan program, nije završio početni upitnik, prijavio je bol ili stres iznad praga. `getCoachDashboard` u `src/lib/data/dashboard.ts`, prag stresa u podešavanjima (podrazumevano 8)
- **Klijenti, dodavanje, izmena, pozivnica, arhiviranje i trajno brisanje.** Brisanje traži prekucano ime klijenta i briše fajlove, redove i nalog. `src/app/trener/klijenti/actions.ts`
- **Profil klijenta sa tabovima** (pregled, napredak, upitnik, snaga, trčanje, ishrana, izveštaji, mere, fajlovi, zapažanja). `src/app/trener/klijenti/[id]`
- **Dodela šablona jednim prozorom.** Trening, trčanje i ishrana sa zajedničkim datumom važenja. `assign-templates.tsx`, `assignTemplatesAction`
- **Plan sa budućim datumom čeka, stari važi do tada.** Zamenjeni plan postaje završen. `src/lib/plans/current.ts`, `setProgramStatusAction`
- **Izvoz podataka klijenta u JSON, bez zdravstvenih odgovora.** `src/app/trener/klijenti/[id]/izvoz/route.ts`
- **Programi snage** sa nedeljama, danima, vežbama, serijama, RIR-om, odmorom i deload nedeljom. **RIR (reps in reserve)** je broj ponavljanja koja su ostala „u rezervi“. `src/components/strength/program-builder.tsx`, SQL `save_training_program`
- **Programi trčanja** sa segmentima, zonama tempa i pulsa i nedeljnim ciljem u km ili minutima. `src/components/running/running-builder.tsx`
- **Planovi ishrane** sa danima, obrocima, namirnicama i zamenama. Zamene se ne sabiraju u makroe. `src/components/nutrition/nutrition-builder.tsx`, `mealMacros` u `src/lib/nutrition/types.ts`
- **Biblioteka vežbi i namirnica.** `src/app/trener/vezbe`, `src/app/trener/namirnice`
- **Nedeljni izveštaji svih klijenata po nedelji.** `src/app/trener/izvestaji`
- **Interna zapažanja sa kačenjem.** `src/app/trener/klijenti/[id]/notes-panel.tsx`
- **Podešavanja** (ime, telefon za WhatsApp, otvaranje i rok izveštaja, prag stresa). `src/app/trener/podesavanja`

### Klijent

- **Početna sa sledećim korakom.** Redosled je početni upitnik, pa trodnevni dnevnik ishrane, pa nedeljni izveštaj. `getClientTasks` u `src/lib/data/client-home.ts`
- **Nedeljni prstenovi.** Snaga je odrađeno prema planiranom, kardio su minuti ili km prema cilju, a ishrana su dani u cilju od 7. Prsten ide najviše do 125 %. `ringsFor` u `src/lib/data/client-home.ts`
- **Početni upitnik u koracima, sa nastavkom kasnije.** `src/app/klijent/upitnik`
- **Trodnevni dnevnik ishrane posle upitnika.** `src/app/klijent/dnevnik-ishrane`
- **Zapisnik treninga** sa prethodnim rezultatom, tajmerom odmora, ličnim rekordom i radom bez interneta. `src/components/strength/workout-logger.tsx`, `src/components/strength/rest-timer.tsx`
- **Trčanje** sa ručnim unosom ili uvozom GPX i FIT fajla. Fajl se čita na telefonu i ne šalje se dok klijent ne potvrdi. `src/lib/running/parse.ts`, `src/components/running/activity-form.tsx`
- **Dnevnik ishrane i vode** sa kopiranjem dana i brzim unosom. `src/components/nutrition/food-diary.tsx`, `src/app/actions/food-log.ts`
- **Nedeljni izveštaj v2** u tri koraka, sa prepopunjavanjem i preskakanjem. `src/app/klijent/izvestaji`, `questionnaire-form.tsx`, `checkin-prefill.ts`
- **Napredak** sa grafikonom mera i fotografijama. `src/app/klijent/napredak`
- **WhatsApp dugme ka treneru.** Aplikacija nema čet. `src/components/clients/wa-button.tsx`

### Pravila računanja

- **Procena 1RM** po Epley formuli, samo do oko 12 ponavljanja. `estimateOneRepMax` u `src/lib/utils/training.ts`
- **Obim** je težina puta ponavljanja za urađene radne i drop serije. Zagrevanje se ne računa. `setVolume` u istom fajlu
- **Trenutna nedelja programa** počinje datumom početka. `currentWeekNumber` u `src/lib/strength/types.ts`
- **Tempo i trajanje trčanja.** `src/lib/utils/running.ts`
- **Kalorije iz makroa** po pravilu 4, 4 i 9 kcal po gramu. `kcalFromMacros` u `src/lib/utils/nutrition.ts`
- **Jedan izveštaj po klijentu po nedelji.** Jedinstveni indeks `submissions_one_checkin_per_period` u bazi
- **Pregledan izveštaj je zaključan.** Okidač `guard_submission_update`

### Tekstovi

Svi tekstovi interfejsa su u `src/lib/i18n/sr.ts`. Kod, baza i nazivi su na engleskom, a ono što korisnik vidi je na srpskom latinicom.

---

## 5. Mapa fajlova za čitanje, od najlakšeg ka najtežem

1. **`src/components/shell/nav-config.ts`** pokazuje sve stranice obe uloge na jednom mestu. Dobar prvi pogled na obim aplikacije.
2. **`src/app/page.tsx`** ima osam redova i pokazuje kako se korisnik usmerava po ulozi.
3. **`src/lib/utils/training.ts`** je čista logika bez baze, 1RM, obim i progresija. Uz njega pročitati `src/lib/utils/utils.test.ts` da se vidi kako izgleda test.
4. **`src/lib/supabase/server.ts` i `src/lib/supabase/admin.ts`** pokazuju razliku između klijenta baze koji poštuje RLS i onog koji ga zaobilazi.
5. **`src/lib/auth.ts`** je srce provere uloga, MFA i uslova. Sve stranice i akcije prolaze kroz njega.
6. **`src/app/actions/workouts.ts`** je kratak i tipičan Server Action, provera korisnika, Zod, poziv baze i osvežavanje stranice.
7. **`src/lib/utils/periods.ts`** pokazuje kako se računa nedelja izveštaja u beogradskom vremenu. Uz njega testovi za granične slučajeve.
8. **`src/lib/plans/current.ts`** objašnjava koji plan važi danas.
9. **`supabase/migrations/20261117000002_security.sql`** je ceo RLS model u jednom fajlu.
10. **`supabase/migrations/20261207000009_coach_permissions.sql`** dodaje MFA u bazu, restriktivna pravila i revidirano čitanje zdravstvenih odgovora.
11. **`src/components/questionnaire/questionnaire-form.tsx`** sa `src/lib/questionnaire/logic.ts` pokazuje formu u koracima, vidljivost pitanja, preskakanje i proveru.
12. **`public/sw.js`** sa `src/lib/strength/offline-queue.ts` je najteži deo, keš, rad bez interneta i slanje treninga kasnije.

---

## 6. Komande za pokretanje, testove i objavu

### Prvo podešavanje na računaru

Potrebni su Node.js i Homebrew paketi `postgresql@16` i `postgrest`.

```bash
cd svoja360-app
npm ci                                   # instalira tačno verzije iz package-lock.json
```

Ako testovi ili build prijave čudnu grešku u nekom paketu iz `node_modules`, prvo pokrenuti `npm ci` ponovo. Tako je rešena greška sa paketom lru-cache 8.12.2026.

### Lokalni Supabase i aplikacija

```bash
scripts/local-supabase/dev-stack.sh start      # baza, Auth, Storage i demo podaci
set -a; source .local-supabase/app.env; set +a
npm run dev                                    # http://localhost:3000
scripts/local-supabase/dev-stack.sh stop
scripts/local-supabase/dev-stack.sh reset      # briše lokalnu bazu i pravi je ponovo
```

Demo nalozi su `trener@demo.local` i `jelena@demo.local`, a kod za prijavu je `123456`.

### Provere

```bash
npm run typecheck     # TypeScript
npm test              # unit testovi (Vitest)
npm run test:db       # migracije i SQL testovi na privremenoj bazi
npm run build         # produkcijski build
```

Za proveru PWA i service workera lokalno treba produkcijski build, jer se service worker registruje samo u produkciji.

```bash
npm run build && npx next start -p 3200
```

### Objava

Objava ide kroz GitHub i Vercel. Svaki push na `main` pokreće novi build na Vercelu.

```bash
git push origin main
```

Migracije se na Supabase projekat primenjuju ručno u **SQL Editor-u**, redom po imenu fajla, i to pre objave koda koji ih koristi. Postupak za ovaj projekat je u poglavlju 7.

Pre push-a i primene migracija uvek treba Anđelino odobrenje.

---

## 7. Trenutno stanje projekta

### Šta je urađeno

- Sve funkcionalnosti iz poglavlja 4 rade lokalno.
- Poslednje celine su nedeljni izveštaj v2, dodela šablona sa datumom važenja i sitne mobilne ispravke (commitovi `f9a83f5` i `79769d4`).
- Provere od 8.12.2026. su prošle. Typecheck je čist, 46 unit testova prolazi u 7 fajlova, svi SQL testovi prolaze i build je uspešan.
- PWA je proverena na produkcijskom buildu. Manifest, service worker, `/offline` i sve ikonice dostupni su bez prijave. Service worker se aktivira i čuva stranicu za rad bez interneta.

### Šta nije na internetu

- Lokalna grana `main` je 5 commitova ispred GitHub-a (`d9fbdb1`, `5061050`, `ae635c3`, `f9a83f5`, `79769d4`). Ništa od toga nije poslato.
- Na Supabase projekat nisu primenjene bar migracije `20261207000009_coach_permissions.sql` i `20261208000010_checkin_v2.sql`. Koje su već primenjene treba proveriti upitom ispod pre bilo kakve izmene.

```sql
select
  to_regclass('public.food_log_entries') is not null           as ima_08_food_log,
  to_regclass('public.client_terms_acceptances') is not null   as ima_09_coach_permissions,
  exists (select 1 from public.questionnaire_templates
          where kind = 'checkin' and version = 2)              as ima_10_checkin_v2;
```

### Redosled za prvu objavu

1. Na Vercelu se unesu promenljive okruženja iz `ENVIRONMENT.md`.
2. Push na GitHub, Vercel napravi build i da adresu.
3. Adresa se upiše u `NEXT_PUBLIC_SITE_URL` na Vercelu i u Site URL i Redirect URLs na Supabase-u, pa Redeploy.
4. Oba trenera se prijave u aplikaciju. Aplikacija ih šalje na `/mfa`, gde povežu aplikaciju za autentifikaciju i potvrde prvi TOTP kod.
5. Tek tada se u SQL Editor-u pokrenu migracije koje nedostaju, redom. Migracija 09 traži MFA na nivou baze, pa trener bez potvrđenog TOTP-a posle nje ne vidi ni jedan podatak.

Između koraka 2 i 5 klijent ne može da prihvati uslove, jer tabela za to nastaje u migraciji 09. Zato taj razmak treba da traje minute, dok pravih klijenata još nema.

### Poznata ograničenja i otvorena pitanja

- **`DEPLOYMENT.md` je zastareo.** Spisak migracija u njemu staje na osmoj, a sada ih ima deset.
- **Besplatni planovi su za razvoj, ne za prave klijente.** Supabase Free pauzira projekat posle nedelju dana bez aktivnosti i nema dnevne kopije. Vercel Hobby je po uslovima namenjen nekomercijalnoj upotrebi. Pre prve klijentkinje plan je prelazak na Supabase Pro i Vercel Pro, kako piše u `DEPLOYMENT.md`.
- **Podrazumevani Supabase mejl** šalje malo poruka na sat i namenjen je testiranju. Za prave pozivnice treba sopstveni SMTP, a planiran je Scaleway posle registracije domena.
- **Pravni tekst** uslova korišćenja i politike privatnosti je nacrt (`PRIVACY_DRAFT.md`) i čeka pravnu proveru pre rada sa stvarnim zdravstvenim podacima.
- **iOS** može da obriše podatke sajta otvorenog u Safariju posle sedam dana bez korišćenja. Aplikacija dodata na početni ekran je izuzeta, zato aplikacija preporučuje instalaciju.
- **Lokalni demo podaci** su menjani tokom testiranja (Jelenin datum početka, decembarski unosi, novi planovi). `dev-stack.sh reset` vraća čisto stanje.
- **npm 11 blokira install skripte** nekih paketa (esbuild, fsevents, sharp). Build i testovi rade i bez njih, a Vercel ima svoju instalaciju.
