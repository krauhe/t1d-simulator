# Nye AI-gennemspilninger af begynderbane 1-3

Dato: 2026-12-14. Status: afsluttet. De 24 hovedforsøg er analyseret og efterkontrolleret. Ét separat ekstra forsøg gennemførte uden fejl. Ingen testprocesser arbejder videre.

## Konklusion

De første tre lokale begynderbaner kan betjenes af testmodellen, og den umiddelbare kurveændring bruges til faktisk sammenligning. 23 af 24 oprindelige forløb gennemførte alle tre baner; ét blev afbrudt af en ugyldig modelkommando, før browseren udførte den. Det er ikke et påvist spilnedbrud.

Et frisk teknisk supplement med samme profil gennemførte efterfølgende bane 1-3 uden fejl. Samlet er der 25 hoved-/supplerende forsøg: 24 fulde gennemførelser og ét teknisk afbrudt forløb. Hovedanalysens faste nævner er fortsat de oprindelige 24; piloten er udenfor begge tal.

Den vigtigste forbedringshypotese er en mere konkret forklaring af resultatet efter timingforsøget, ikke mere baggrundsinformation eller en ændring af fysiologien. 23 af 24 AI-forløb nævner point-/resultatusikkerhed; 9 af 24 nævner kurvehøjder/skalaer. Frekvenserne beskriver samme models gentagne rolleudsagn, ikke menneskelige deltageres oplevelser. Læring er ikke dokumenteret.

## 1. Spørgsmål og mandat

Kristian bestilte nye AI-gennemspilninger med tilstrækkelig gentagelse til at lede efter fælles problemer og styrker i de første færdige begynderbaner. Gamle rapporter kan senere sammenlignes med denne runde, når de er fundet på den anden computer. Der er ikke bestilt ændringer i gameplay, fysiologi, commit, push eller publicering.

Undersøgelsen gælder den lokale danske PC-prototype `beginner-preview.html`, bane 1-3. Den gælder ikke den offentlige kampagne, alle 16 prototypebaner, mobil eller engelsk. Prototypens egen kode afviser ekstern hosting (`beginner-preview.js:5`).

## 2. Grundlag og reproduktion

1. Kildecommit: `cecb07fc2e73b44e8d000a663ab8892863ba060a`. De seks relevante spil-/model-/madfiler er kopieret uden indholdsændringer fra arbejdsprojektet; SHA-256 er gemt i `combined-evidence.json`. Eksisterende lokale brugerændringer er bevaret.
2. Isoleret arbejdsmappe på NKi7: `D:/Codex-data/workspaces/2026-12-14/t1d-playtest-cecb07f/`. Den indeholder testplan, runner, afhængigheder og råresultater. Den lokale mappe er ikke i sig selv dokumentation for Dropbox-synkronisering eller Git-publicering.
3. Chrome, 1280 x 800, dansk, frisk browserkontekst pr. forløb og styret browserklokke. Modellen får et billede og sine egne tidligere handlinger/observationer, ikke kildekode eller udviklerens facit. Der udføres én handling pr. nyt billede, ikke forudbestemte handlingspakker.
4. Adapter: projektets eksisterende Codex-adapter, anmodet model-ID `gpt-6.1-sol`, lav ræsonneringsindsats. Flygtig CLI-session pr. beslutning, værktøjer og søgning slået fra. Globale maskininstruktioner kan stadig påvirke output; dette er ikke fuldstændig kontekstfri afprøvning. CLI-rapporterne angiver det valgte model-ID; der er ikke en separat kontrol af leverandørens interne modelrouting. Samtalens modelindstilling ændrer ikke de allerede startede testprocessers modelargument.
5. Otte eksisterende fiktive profiler, tre friske forløb pr. profil = 24 hovedforsøg. Profilerne varierer i alder og diabetesrelation, men er roller spillet af samme model, ikke mennesker fra otte målgrupper. Samme rækkefølge bruges i alle tre runder; højst tre forløb kører samtidig.
6. Højst 60 beslutninger og 600 sekunder pr. forløb. Frivilligt stop, værktøjsfejl og tids-/skridtgrænse registreres separat. Der sker ingen rettelser i spillet under hovedrunderne.
7. En teknisk pilot med Simon er holdt uden for hovedresultaterne. Pilotens billeder og rapport bevares separat.

Eksempelkommando fra den isolerede mappe; `round-N` erstattes af en ny rundemappe:

```powershell
$env:PLAYTEST_BROWSER_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
node tools/ai-playtest/runner.mjs --mode codex --model gpt-6.1-sol --cases p01-1,p02-1,p03-1,p04-1,p05-1,p06-1,p07-1,p08-1 --start-level 1 --through-level 3 --steps 60 --seconds-per-case 600 --fixed-clock --output results/round-N
```

## 3. Hvad der måles - og ikke måles

1. Nået og afsluttet bane registreres hver for sig ud fra browseren. En slutknap er ikke dokumentation for læring: bane 3 tillader afslutning uden at kontrollere, om to forskellige tidspunkter er undersøgt (`beginner-preview.js:88-92`).
2. Handlinger og billeder bruges til at kontrollere, om mad/dosis faktisk blev bekræftet, om et efterfølgende forløb blev vist, og om tidspunktet faktisk blev ændret. To ændringer kan være frem og tilbage mellem samme to indstillinger; antal klik er ikke antal forskellige forsøg.
3. Efterinterview og citater er AI-rolleudsagn. De kan pege på en hypotese, men kan ikke dokumentere børns forståelse, menneskelig motivation, frustration eller behandlingskompetence.
4. Et tema tælles højst én gang pr. forløb og rapporteres med nævneren af forløb, der nåede den relevante skærm. Gentagelse i mindst to friske forløb er et praktisk signal til nærmere kontrol, ikke en statistisk sikkerhedsgrænse.
5. Samme models gentagelser er afhængige observationer. Procenttal herfra må ikke bruges som et skøn over, hvor mange mennesker der vil opleve et problem.
6. Køretid og modelventetid er tekniske størrelser, ikke menneskelig læse-/spilletid. Ved ventekommandoer kan modellen springe over store dele af en animeret kurve; at slutkurven blev vist beviser ikke, at hele udviklingen blev fulgt.
7. Ingen før-/eftertest, selvstændig transferopgave, menneskelige deltagere, klinisk validering eller lydvurdering indgår. Eksterne netkald i spilbrowseren blokeres; lyd er derfor ikke en afprøvet del af oplevelsen.
8. Profilteksten kan ikke fjerne modellens forhåndsviden eller garantere en 10-årigs læsning og opmærksomhed. Modellen får sit tidligere handlingsspor som tekst ved hvert trin; det er ikke en menneskelig hukommelsessituation. Rollen og selve testbestillingen kan også fremme gennemførelse, selv om prompten tillader frivilligt stop.

## 4. Resultater

### Gennemførelse og faktisk eksponering

| Måling i de 24 oprindelige forløb | Resultat |
|---|---:|
| Bane 1 nået / afsluttet | 24 / 24 |
| Bane 2 nået / afsluttet | 24 / 24 |
| Bane 3 nået / afsluttet | 24 / 23 |
| Hele bane 1-3 afsluttet | 23 / 24 |
| Afbrudt af ugyldig modelhandling | 1 / 24 |
| Frivilligt stop, tidsgrænse eller skridtgrænse | 0 |
| Registrerede udførte handlinger | 359 |
| Modelkald, inklusive efterinterviews | 384 |
| Gemte hovedrunde-billeder | 383 |

Maja, Noah, Asta, Yusuf, Line, Simon og Alex gennemførte hver 3 af 3 forsøg. Inger gennemførte 2 af 3; hendes tredje forløb nåede bane 3 og afprøvede timing, men testværktøjet afviste ved step 13 en ugyldig `drag`-kommando. Den afviste handling blev ikke udført. Der er ikke gemt fulde afviste koordinater, så den præcise formfejl kan ikke rekonstrueres fra rapporten. Den må ikke kaldes et defekt trækgreb i spillet.

Efter blindrunden blev de registrerede handlinger genafspillet uden AI-kald. Samtlige 383 skærmbilleder er byte-identiske med originalerne. Aflæsninger af den gengivne sides timingkontrol viser **2-6 forskellige indstillinger pr. forløb**, inklusive startindstillingen. Alle 24 så dermed mere end én indstilling, også det teknisk afbrudte forløb. Det dokumenterer eksponering og betjening, ikke at modellen eller mennesker har lært årsagen eller kan anvende den i en ny situation. Genafspilningen tælles ikke som flere deltagere eller gennemspilninger.

### Gentagne AI-udsagn

| Tema i interview/findings | Runde 1 | Runde 2 | Runde 3 | Samlet | Forskellige profiler |
|---|---:|---:|---:|---:|---:|
| Uklar betydning af point/resultat eller savnet sammenligningsfeedback | 7/8 | 8/8 | 8/8 | 23/24 | 8/8 |
| Usikkerhed om grøn/lilla kurvehøjder, baseline eller relative skalaer | 2/8 | 5/8 | 2/8 | 9/24 | 6/8 |
| Udtrykt tøven eller præcisionsproblem ved skyderen | 1/8 | 1/8 | 2/8 | 4/24 | 4/8 |
| Negativ omtale af ventetid/hastighed | 1/8 | 1/8 | 0/8 | 2/24 | 1/8 |
| Positiv omtale af kurver/sammenligning i `worked` | 8/8 | 8/8 | 8/8 | 24/24 | 8/8 |

Temaerne er ikke gensidigt udelukkende. Ét forløb kan nævne flere, men tæller kun én gang inden for hvert tema. Alle 24 nåede den relevante timinggraf; nævneren er ikke alle potentielle mennesker eller alle 16 baner. Resultattemaet omfatter 22 af de 23 afsluttede forløb og det afbrudte forløbs pointkritik før afslutning. Det afbrudte forløb har ikke set en slutskærm.

Skalatemaet inkluderer Noah, runde 2, der spørger, hvorfor den grønne kurve starter ved 4. Hvis kun eksplicit omtale af *relative/forskellige skalaer* tælles, er resultatet 8/24. Den praktiske hovedkonklusion ændres ikke af dette grænsetilfælde. Tempokritikken kommer kun fra Maja i to runder og er derfor ikke en bred tendens på tværs af profiler.

Den fulde kodning med definitioner og run-ID'er ligger i den lokale [theme-coding.json](../../tests/playwright/2026-12-14_ai-beginner-1-3/theme-coding.json). En uafhængig agent kodede de første 16 uden at se lederens tællere og kom til samme kategorier og antal. De sidste otte blev kodet af lederen efter samme definitioner.

### Kontrollerede eksempler og falske fejlmeldinger

1. **Point har allerede en generel forklaring.** Afslutningen siger, at point optjenes løbende og er højest nær 6 mmol/L. Det manglende er en konkret opsummering af den foretagne sammenligning, ikke enhver forklaring af point. Maja, runde 1, billede 014 viser 11,5 point og en generisk slutbesked; den valgte kurve står stadig på grafen. Kode: `beginner-preview.js:92` og `:110`.
2. **Hastighedsknappen virker, men cykler.** Maja, runde 2, billeder 003-006 viser 5x -> 15x -> 1x -> 5x med fremadgående simuleret tid. Modellens forventning om, at endnu et klik ville øge hastigheden fra 15x, var forkert. Ingen fastlåst kontrol blev fundet i dette eksempel. Kode: `beginner-preview.js:205`.
3. **Grafmarkøren bliver faktisk fundet.** Noah, runde 1, billede 009-010 viser ændring fra 30 minutter før til samtidig via selve grafmarkøren. Han bruger derefter højre skyder. Det er derfor forkert at konkludere ud fra Maja alene, at ingen finder grafbetjeningen.
4. **Tøven er ikke altid en fejlet handling.** Asta, runde 2, første timingændring flytter korrekt fra 30 minutter før til samtidig (billede 009-010). Efterinterviewets formulering om, at tidspunktet "stadig" stod samtidig, er ikke dokumentation for et UI, der ikke reagerer. Noah, runde 2, ønsker derimod ved step 14 at vende til 40 minutter før og rammer 45 minutter før i billede 015: en konkret forskel mellem ønsket og ramt værdi, men ikke i sig selv en programmeringsfejl.
5. **Relative skalaer er forklaret, men er ikke særskilt talmærket.** Grøn madkurve og lilla insulinkurve tegnes med egne faste skalaer på samme graffelt som blodsukkerets talakse. Den grønne linjes position ved akseværdien 4 er ikke en glukosemåling på 4. Flere interviews udtrykker usikkerhed; de syv manuelt billedkontrollerede forløb viser ikke en konkret kvantitativ fejlaflæsning. Kode: `beginner-preview.js:175-179`.
6. **Supplerende kode-/billedfund: blodsukkeraksen skifter mellem forsøg.** Maja, runde 1, billeder 011-012 viser aksens øvre mærke skifte fra 8 til 9. `draw()` vælger skala ud fra den aktuelle kurves minimum/maksimum (`beginner-preview.js:167`). Sammenligning af kurvehøjde uden at læse aksen kan derfor være misvisende. Det er en særskilt designrisiko; der påstås ikke en optalt hyppighed af menneskelige fejl.
7. **Konkret layoutfejl: markørnavne overlapper ved samme tidspunkt.** I det separate supplement, billede 010 og 011, gives insulin samtidig med snacken. Begge navne tegnes oven i hinanden ved minut 60 og er vanskelige at læse. Det er bekræftet i billedet og i `beginner-preview.js:181`, hvor begge tekster får samme placering. Fundet er ikke lagt ind i hovedrundens temaoptælling. Ingen rettelse er udført; en snæver løsning bør adskille etiketterne, når markørerne mødes.

### Anbefalinger - ikke godkendte ændringer

1. **Høj: afprøv en konkret afslutningsforklaring i bane 3.** Mulighed A er én kort sammenligning af de to prøvede forløb i hverdagssprog uden flere permanente talfelter. Mulighed B er to små resultatkurver med samme akse og valgfrie detaljer. A passer bedst til ønsket om kun at vise nødvendige oplysninger; B giver bedre visuel efterkontrol, men kræver mere plads. Undgå et universelt "rigtigt" insulintidspunkt eller en personlig behandlingsanbefaling. Mindste test: kan en ny spiller forklare én observeret forskel og derefter forudsige retningen i et nyt, beslægtet spilforsøg? Mere tid på siden eller flere point tæller ikke som læringsbevis.
2. **Mellem: gør kurvernes betydning lettere at aflæse uden at fylde med nye tal.** Mulighed A fremhæver kun den relevante kurve og forklarer tæt ved grafen, at mad/insulin bruges til at se tidsforløbet. Mulighed B bruger adskilte, små graffelter med samme tidsakse. B adskiller enheder bedre, men kan forøge visuel kompleksitet. Afprøv også en fast blodsukkerakse mellem timings i samme forsøg. Mindste test: kan spilleren pege på tidspunkter for respons uden at aflæse grøn/lilla højde som mmol/L?
3. **Lavere, målrettet: undersøg præcisionsbetjening frem for at kalde skyderen defekt.** Sammenlign større greb med tydelig adgang til piletaster eller små trin. Den almindelige range-kontrol har allerede tastaturbetjening, som blindrunden ikke dokumenterer. Test ønsket versus ramt tidspunkt, fejlretning og tastatur separat. Indfør ikke flere knapper alene på baggrund af et misvisende AI-interview.
4. **Ikke begrundet endnu: ret ikke fysiologi eller pointkurve ud fra disse interviews.** Uklare point eller ens afrundede point for forskellige kurver dokumenterer ikke en fejl i modellen. Tempoændringer bør afprøves med mennesker; styret klokke og modelventetid giver ikke en retvisende menneskelig tidsmåling.

Alle anbefalinger er designinferenser fra den lokale afprøvning, ikke forskningsbevis. En separat agent har efterkontrolleret syv forløb mod billederne; lederen har kontrolleret eksemplerne mod rådata og kildekode. Ingen anbefaling er implementeret som del af testen.

## 5. Drift og bevarede begrænsninger

1. Den første installation af browserafhængigheder i Dropbox-projektet blev standset af en låst mappe i `node_modules/playwright/lib` (`EBUSY`). Testarbejdet blev flyttet til den isolerede D:-mappe, hvor installationen lykkedes. Spilkoden blev ikke rettet for at få testen til at køre.
2. Første tekniske prøver manglede en outputforældremappe. Efter oprettelse af `tests/playwright` i testkopien bestod alle seks relevante runner-/isolationstests. Dette er verifikation af testværktøjet, ikke seks menneskelige gennemspilninger.
3. Piloten gennemførte bane 1-3. Hovedrunderne startede omkring kl. 12.20. Den aktive ledertråd følger dem; der er ingen særskilt baggrundsvagt eller automatisk genstart. Ingen proces efterlades bevidst uden en navngiven ejer.
4. Allerede i Maja-forløbet i runde 2 indeholder enkelte observationer globale kommunikations-ID'er og et opdigtet klokkeslæt. Det viser påvirkning fra maskininstruktioner, ikke indhold i spillet. Der er ikke påvist en effekt på selve knaptrykkene; begrænsningen bevares i resultatfortolkningen.
5. Runde 3 ventede længe på Noah-forløbets efterinterview. Sidste billede var gemt kl. 12.23.46, og næste profils første billede kom kl. 12.30.24: 6 minutter og 38 sekunder mellem de to billeder. Forløbet brugte i alt 508.857 ms, heraf 505.108 ms i modelkald. Det er modelventetid, ikke et spilnedbrud eller en måling af menneskelig ventetid. Modellen svarede af sig selv; ingen genstart eller manuel rettelse genoprettede fremdriften. De andre to runder fortsatte imens. Den aktive tråd kontrollerede processen og meldte forsinkelsen undervejs.
6. Det ugyldige træk i runde 3 blev bevaret som en modelhandlingsfejl. Der blev derefter startet højst ét frisk, separat supplement med Inger, samme modelargumenter og samme spilfiler. Det ændrer ikke hovedrundens nævner eller frekvenser; pilot, supplement og genafspilning blandes ikke med de oprindelige 24 forsøg.
7. Supplementet afsluttede alle tre baner med 11 udførte handlinger og ingen registrerede fejl. Det sidste gennemspilningsjob var afsluttet ved kontrollen kl. 12.45. Root indsamlede slutstatus; der var ingen processer tilbage. Supplementets interview bekræfter et ønske om synlig sammenligning og tilføjer det billedverificerede overlap af markørnavne.

### Lokale resultatfiler

1. Rå hovedrunder: `tests/playwright/2026-12-14_ai-beginner-1-3/round-1/`, `round-2/`, `round-3/`, hver med uændret `report.json` og billeder.
2. [Samlet billedvisning for de oprindelige 24](../../tests/playwright/2026-12-14_ai-beginner-1-3/combined/rapport.html). Den er én lokal HTML-fil med 383 indlejrede billeder og kan åbnes uden internet. Prototypens katalog har 16 baner; kun bane 1-3 er afprøvet her, selv om rårapportens `levels`-felt oplister hele kataloget.
3. `combined-evidence.json`: sourcecommit, seks SHA-256-værdier, tællere og tekstspor. `replay-checks-round-1.json` til `-3.json`: genafspilningens identiske billeder og faktisk viste timingværdier. Timingværdierne er minutter fra forsøgets start; snacken ligger ved minut 60.
4. `pilot-01/` og `supplement-technical-p08/`: særskilte tekniske forløb, ikke del af hovedfrekvenserne.
5. Den lokale Dropbox-kopi er gemt på NKi7. Synkronisering til KRNI9 eller deling med andre er ikke verificeret. Rådata ligger i den Git-ignorerede testmappe; denne Markdown-rapport og en indeksregistrering er nye lokale dokumentationsændringer, ikke et commit.
6. Den samlede HTML-visning er åbnet i Chrome som fil og verificeret: 24 forsøg, otte profiler, tre nåede baner og 383 indlejrede billeder. Ingen JavaScript-sidefejl blev registreret under denne visningskontrol.

## 6. Sammenligning med gamle resultater

Gamle rårapporter er endnu ikke til rådighed i denne undersøgelse. Sammenlign først, når kildeversion, baner, model, prompts, browser/klokke, profiler, stopgrænser og evidensformat er kendt. Hold forskelle i metoden adskilt fra ændringer i spiloplevelsen. Bevar gamle rapporter uændrede, og lav en separat sammenligning.

## 7. Beslutnings- og udgivelsesstatus

Bestilt: nye tests og samling af mønstre. Godkendte gameplayrettelser: ingen. Implementerede gameplayrettelser: ingen. Commit, push og offentlig udgivelse: ikke udført som del af denne opgave.

## 8. Tidligere arbejde og læsedækning

Projektets reviewstandard og indeks samt [oplægget fra 16. november](2026-11-16_gameplay-naeste-iteration.md) er genbrugt. Den aktuelle prototype og dens runner/prompt/adapter er læst målrettet. Projektets gameplay-review- og browsertest-skills er anvendt til metode, evidensgrænser og dokumentation. Ingen ny ekstern litteratursøgning eller påstand om læsning af primærartikler indgår.
