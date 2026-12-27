# Blinde playtests af PC-prototypen

Åbn `beginner-preview.html` for at prøve de 16 baner i den ældre prototype (`--app preview`, default). Brug `--app main` for at teste hovedspillet `index.html` (10 baner, desktop-tilstand via `?t1d_platform=desktop` og lokal `localStorage`-markør, så mobil-redirect ikke aktiveres). Brug `--suite personas10` for de 10 unikke personaer (`p01-1..p10-1`, inkl. Kasper 21 år og Hanne 52 år). Den eksisterende `default`-suite (`8` personaer + `2` gentagelser) er uændret.

Kør kommandoerne fra spilmappen. Testkørslen serverer selv det valgte mål på en midlertidig loopback-port. Installér de normale browserafhængigheder med `npm ci` og `npx playwright install chromium`, hvis de mangler. Sæt eventuelt `PLAYTEST_BROWSER_PATH` til stien til en lokal Chrome eller Edge.

```powershell
node --test tools/ai-playtest/runner.test.mjs
node tools/ai-playtest/runner.mjs --mode scripted --cases p01-1,p06-1 --output tests/playwright/ai-smoke-local
node tools/ai-playtest/runner.mjs --app main --suite personas10 --mode scripted --cases p09-1,p10-1 --output tests/playwright/ai-main-smoke
```

Det scriptede forsøg verificerer browserkæden og rapportformatet. Det afgiver ingen AI-feedback. Angiv eventuelt `--script` med en JSON-liste af tilladte handlinger for en reproducerbar browsergang.

## Kør et rigtigt AI-forsøg

Brug den godkendte Cloud-konto. En kørselsrunde kan sende ét billede pr. skridt pr. forsøg til Vertex AI. Et lille pilotforsøg kan begrænses med både `--cases`, `--steps` og `--seconds-per-case`.

```powershell
$env:PLAYTEST_VERTEX_PROJECT = '<godkendt projekt>'
$env:PLAYTEST_VERTEX_TOKEN = (& '<sti-til-gcloud.cmd>' auth application-default print-access-token)
try {
  node tools/ai-playtest/runner.mjs --mode ai --model gemini-3.8-flash --cases p01-1,p06-1 --steps 12 --output tests/playwright/ai-pilot-local
} finally {
  Remove-Item Env:PLAYTEST_VERTEX_TOKEN
}
```

Udelad `--cases` for at køre alle otte personaer og to kontrolgentagelser. Hvert forsøg starter i en frisk browserkontekst. Modellen ser det seneste billede, den fiktive profil og handlinger samt egne observationer fra samme forsøg. Den kan kun bede browseren om tilladte muse- eller tastaturhandlinger. Testlederen måler synlige banenumre og hjælpekontrol lokalt. Fremme i spillet og efterinterview kan ses i `report.json`. Skærmbilleder er relative til rapportens mappe.

### Afgrænsede forsøg med Codex

```powershell
node tools/ai-playtest/runner.mjs --mode codex --model gpt-6.1-terra --cases p06-1 --start-level 5 --through-level 7 --steps 24 --seconds-per-case 300 --fixed-clock --output tests/playwright/codex-terra-dose
```

Brug de installerede model-id'er `gpt-6.1-terra`, `gpt-6-luna` og `gpt-6.1-sol` efter faktisk bekræftet adgang. Sæt eventuelt `PLAYTEST_CODEX_PATH` til den installerede `codex.exe`. Hvert skridt bruger en frisk, flygtig CLI-session i en tom arbejdsmappe. Runneren deaktiverer integrations- og shellfunktioner, kræver struktureret svar og stopper ved enhver registreret værktøjshændelse. Installationens globale brugerinstruktioner kan stadig være med i Codex-konteksten. Rapporten angiver dette i `isolation`. Model-id'et er det anmodede id; tydelige modeludskiftninger afvises.

`--start-level` vælger forsidebanen i den afgrænsede browser. Brug `--through-level` for at bede om efterinterview, når slutbanen i udsnittet er afsluttet. Rapporten skelner mellem baner, browseren nåede, baner der faktisk blev afsluttet, og om modellen valgte selv at stoppe.

Hvis CLI'en ikke accepterer en model, kan en testleder bruge `--mode handoff --mailbox <ny mappe>` med samme afgrænsning. For hvert skridt afleverer runneren et skærmbillede og en JSON-brief. Testlederen giver kun disse til en frisk agent med den ønskede model. Aflever svaret i en midlertidig fil og omdøb atomisk til fx `000.reply.json` i samme mappe. Formatet er `{ "caseId":"p06-1","model":"gpt-6-luna","step":0,"reply":{ "action":{ "type":"wait","ms":100 } } }`. Rapporten angiver, at forsøget er formidlet af en testleder. Rapportens model-id afhænger af, at testlederen bruger den aftalte model.

Efterinterviews bruger navnet på det relevante skridt med suffikset `-interview`, fx `003-interview.reply.json`. Runneren prøver at hente interviewet på det sidst observerede skærmbillede, hvis den stopper et forsøg på grund af en ugyldig modelhandling. Forsøget beholder fejlstatus, og den afviste handling tilføjes ikke til handlingsloggen.

Den indbyggede server stiller spillets godkendte indgang og statiske ressourcer til rådighed. Til særlig lokal afprøvning kan du vælge en anden loopback-server med `--target`. Browseren blokerer eksterne forbindelser, så tredjepartsskrifttyper og CDN-lyd kan mangle.

Rapportens `durationMs` er virkelig køretid. Den inkluderer `modelWaitMs`, så den kan bruges til at diagnosticere testkørslen. Hvis spillets tid kører, mens modellen svarer, kan spiltilstanden bevæge sig mellem skærmbillederne. Brug `--fixed-clock` til sammenlignelige forsøg: med den styrede browserklokke går der 200 ms pr. handling plus den tid, spilleren vælger at vente. Tiden, leverandøren bruger på at svare, flytter kun vægurets tid. Begge testforløb beskrives i rapportens `clock`-felt.

## Se resultaterne

Åbn `tools/ai-playtest/dashboard/index.html`, og vælg resultatmappen. Du kan også samle rapporten og dens skærmbilleder i én HTML-fil, der åbner uden server.

```powershell
node tools/ai-playtest/dashboard/export-offline.cjs tests/playwright/ai-pilot-local/report.json tests/playwright/ai-pilot-local/rapport.html
```

## Saml forsøg og tilføj AI-opsummeringer

Brug en ny resultatmappe. Saml rapporter kørt på samme spilversion, eller angiv versionsforskellen i den efterfølgende vurdering.

```powershell
node tools/ai-playtest/combine-reports.mjs tests/playwright/ai-samlet <første-rapport.json> <anden-rapport.json>
node tools/ai-playtest/summarize-report.mjs prepare tests/playwright/ai-samlet/report.json tests/playwright/ai-samlet/brief.json
node tools/ai-playtest/summarize-report.mjs merge tests/playwright/ai-samlet/report.json <modelsvar.json> '<modelnavn>' tests/playwright/ai-samlet/report-med-opsummeringer.json
```

AI-modellen får briefets observationer som kildemateriale. Indlæs den flettede rapport i dashboardet, eller eksportér den som en offline HTML-fil.

## Dækning og gennemspilning

Målrettede forsøg kan startes på en bestemt bane. Dækningskørslen tæller unikke profiler med en registreret spilhandling og gemmer et checkpoint i `coverage.json`. Brug samme outputmappe for at fortsætte på samme spilversion.

```powershell
node tools/ai-playtest/coverage-run.mjs --output tests/playwright/ai-daekning --workers 6 --minimum 7
```

For at undersøge progressionen starter hver profil i bane 1 og fortsætter i samme browser. Runneren gemmer, hvilke baner den nåede og gennemførte, og giver modellen sine egne tidligere observationer med.

```powershell
node tools/ai-playtest/journey-run.mjs --output tests/playwright/ai-gennemspilning --workers 4
```

Saml målrettede forsøg og gennemspilninger med `coverage-collect.mjs`. Angiv gennemspilningernes `report.json`-filer efter dækningsmålet. Dashboardet viser dækningsmål og gennemførelse særskilt for de to testformer.

## Lad agenten styre browseren direkte

```powershell
node --test tools/ai-playtest/browser-mcp.test.mjs
node tools/ai-playtest/browser-mcp-run.mjs --allow-browser-tools --case p02-1 --model gpt-6.1-terra --output tests/playwright/ai-direkte-terra
```

Brug kun `--allow-browser-tools`, når operatøren har godkendt browserhandlingerne. Den midlertidige agent kan tage et billede, klikke, trække, bruge udvalgte taster, rulle og vente. Værktøjerne kan kun betjene spillet på det lokale, afgrænsede teststed. Terminal, filværktøjer, fri navigation og andre forbindelser er slået fra. Codex kan stadig indlæse installationens generelle brugerinstruktioner ved start. Rapporten gemmer browserhandlinger og en audit af de værktøjer, agenten brugte.
