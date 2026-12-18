# Gameplay: hvad tilfører vidensbanken til de tidligere reviews?

Dato: 2026-10-25. Grundlag: udgivet commit d2e3316, version 0.9.130-beta.
Status: Supplerende analyse og forslag. Ingen ændring af spil, mockup eller offentlig udgave; ingen ny commit/push.

## 1. Konklusion

De tidligere Codex- og Gemini-reviews dækker hovedretningen godt, men er ikke en udtømmende gennemgang af vidensbanken. Dagens [pilotoplæg](2026-10-25_onboarding-pilot.md), især afsnit 2, har allerede indarbejdet dens lærings-, onboarding- og evalueringsprincipper. Det ville derfor være misvisende at præsentere alle disse principper som nyopdagede mangler.

Den vigtigste udbygning er en konkret progression fra guidet observation til selvstændig forklaring og valg af forsøg. Supplér med en beslægtet ny situation, senere genkaldelse og kontrol af, om spilleren forstår modellens begrænsninger. Mere fortælling eller flere belønninger er ikke i sig selv en begrundelse for at ændre spillet.

## 2. Dækning og konkrete forslag

Alle konkrete spilforslag nedenfor er designhypoteser. Vidensbanken giver begrundelser og evalueringsprincipper, ikke dokumentation for, at netop disse baner virker.

| Nr. | Tema | Dækning hidtil | Konkret næste skridt og mindste test |
|---|---|---|---|
| 1 | Kort aktiv start, kontekstuel hjælp og genkendelige personer | Godt dækket i begge reviews og den samlede rapport, afsnit 1, 5, 7 og 8. | Bevar retningen i pilot P1. Observer første selvstændige handling og misforståelser; færre klik er ikke et læringsmål alene. |
| 2 | Hjælp, som gradvist kan undværes | Gemini beskriver stilladsering; den samlede rapport adskiller hjælp fra ændret fysiologi. Pilotens K4 og M5 kræver en selvstændig opgave. En konkret overgang mellem støttetrin mangler. | Første forsøg har synlig hjælp, næste tilbyder hjælp ved behov, og en ny opgave undlader svarafslørende hints. Bevar pause, enhedsforklaringer og tilgængelighedshjælp. Registrér, hvilken hjælp der blev brugt; lås ikke hjælp væk som belønning. |
| 3 | Selv at vælge et informativt forsøg | Forudsigelse og sammenligning er dækket. Pilot P3 ændrer ét tidspunkt, men opstiller i høj grad forsøget for spilleren. | Lad spilleren senere vælge, hvad der ændres, og hvad der holdes ens. Test om vedkommende kan begrunde sammenligningen og nævne et resultat, som ville modsige forventningen. Det bør komme efter den første guidede sammenligning. |
| 4 | Ny anvendelse og senere erindring | Allerede nævnt i Codex, samlet rapport V10 og pilot K5/M5. Ikke konkretiseret som cases og opfølgning. | Brug senere en ændret relevant startbetingelse; et nyt navn eller billede er ikke nok. Ved en frivillig senere session genbesøges relationen uden det oprindelige svarhint. Skeln mellem ny anvendelse og erindring efter en pause; ingen daglig streak eller universelt repetitionsinterval. |
| 5 | Forståelse, sikkerhed i svaret og modelgrænser | Forståelse og begrænsninger er dækket; sammenhængen mellem sikkerhed i svaret og faktisk begrundelse er mindre konkret. | I brugertest kan man spørge, hvor sikker personen er, og sammenholde det med forklaringen. Et sikkert, forkert svar er et vigtigt fund. Undgå endnu en obligatorisk popup i alle forsøg. Skeln mellem en kontrolleret modelkurve og variation hos mennesker. |
| 6 | Hvad progression og belønning faktisk viser | Reviews foreslår at belønne observation og forståelse. Der er endnu ingen afprøvet læringsvurdering eller ny scoringsregel. | Vis for eksempel afsluttede læringshandlinger: observeret, sammenlignet og forklaret. Giv konkret feedback på begrundelsen; antal klik eller en flot kurve dokumenterer ikke forståelse. Afprøv dette separat fra eksisterende konkurrencestjerner, før en generel scoreændring vælges. |
| 7 | Fælles spil og adgang til selve grafopgaven | Rolleskift og tilgængelighed er allerede med i rapporterne. Vidensbanken skærper, hvis forståelse man måler, og om en alternativ visning afslører facit. | Ved fælles test forklarer begge deltagere en ny situation hver for sig. Ved mobil/tilgængelighed kontrolleres læsning af hændelse, tid og konsekvens, ikke kun knapper. En voksen, som svarer for barnet, er ikke bevis på barnets forståelse. |

## 3. To mulige næste skridt

1. **Anbefalet: udbyg den eksisterende lokale frokostpilot.** Brug én verificeret modelcase til guidet observation og en sammenligning. Tilføj derefter en beslægtet ny opgave, hvor spilleren begrunder et valg. Det holder ændringerne små og genbruger graf, hændelser, tidskontrol, tips og Hvad Nu Hvis. Risikoen er et for skematisk spørgsmål/svar-forløb; forudsigelse og forklaring skal hænge tæt sammen med spillerens handling, og hjælp skal være frivillig og genfindelig.
2. **Alternativ: omskriv flere kampagnebaner samtidig.** Det kan give en mere sammenhængende begyndelse, men ændrer indgang, indhold, progression og varighed på én gang. Det bliver sværere at finde årsagen til forbedringer eller problemer. Anbefales først efter en afprøvet pilot.

Første pilot behøver ikke alle syv tilføjelser. Prioritér nr. 2 og 3 og én konkret ny anvendelse fra nr. 4. Nr. 5 og 7 kan først indgå som observationer i brugertesten. En senere genkaldelsesopgave behøver hverken påmindelsessystem eller vedvarende analytics.

Spændingen kan komme fra at undersøge et åbent spørgsmål og opdage en forskel mellem to plausible valg. Men vi skal også spørge, om spilleren faktisk havde lyst til at prøve igen: korrekt læring og spilglæde er forskellige mål.

## 4. Kilder, metode og begrænsninger

1. Gemini-originalens samtlige 55 ikke-tomme tekstafsnit er udtrukket fra `developer input/2026-10-20 gemini Deep Research - Strategisk Udvikling af T1D .docx`. Dokumentets layout og henvisninger er ikke genvalideret. De tidligere kritiserede fysiologiske og juridiske påstande overtages ikke.
2. [Codex-reviewet](2026-10-20_codex_engagement-onboarding.md) er genbesøgt gennem struktur og relevante afsnit; [den samlede rapport](2026-10-20_codex-gemini_engagement-onboarding.md) især afsnit 1–2, 7–9 og 12. Hele brødteksten er ikke genlæst uden afkortning i denne opfølgning. Pilotoplægget er læst i sin helhed.
3. Vidensbankens `knowledge/design/learning-science.qmd`: afsnittene om retention, transfer, hypothesis-driven inquiry og application to causal-learning simulations, især linje 71–119. `knowledge/design/game-mechanisms.qmd`: progression, return and completion, shared play og design implications. `knowledge/human-factors/onboarding-and-accessibility.qmd`: participatory design, accessibility og first-session study. `knowledge/design/evaluation.qmd`: comparators og independent capability, især linje 47–67. Desuden målrettet søgning i evidence-map; ingen udtømmende gennemgang af katalog, alle kapitler eller primærstudier.
4. Lazonder og Harmsen (2016), *Meta-analysis of inquiry-based learning: Effects of guidance*, blev stikprøvekontrolleret i originalens abstract via webværktøjet. Det understøtter generel vejledning i undersøgelsesbaseret læring; det validerer ikke vores konkrete progression eller en T1D-effekt. [Institutions-PDF](https://pure.rug.nl/ws/portalfiles/portal/81069469/Meta_analysis_of_inquiry_based_learning_Effects_of_guidance.pdf): webværktøjet kunne læse titel, forfattere og abstract, men direkte lokal HTTP-kontrol gav 403. Linket er derfor ikke fuldt verificeret fra brugerens pc. Ingen kvantitative effektstørrelser anvendes i anbefalingen. Andersen-PDF kunne ikke genhentes med webværktøjet; den tidligere pilots kildekontrol genbruges, uden at ny fuldtekstlæsning påstås.
5. Nuværende `js/levels.js:105` bekræfter fortsat en første bane på 4.320 simulerede minutter. Der er ikke udført nyt browserreview, fuld startflowoptælling eller observeret brugertest. Tidligere klikmålinger må ikke læses som genmålt i denne rapport.

## 5. Beslutnings- og genbrugsstatus

Analyse bestilt af brugeren 2026-10-25. Forslagene er åbne; ingen implementering er godkendt med dette spørgsmål. Rapporten suppleres ved valg af pilot, observerede misforståelser eller nye relevante forskningsfund. Der er ikke behov for at gentage hele litteraturarbejdet før næste prototype.

Samlet status: dækning sammenholdt, prioriterede supplementer dokumenteret; spil og publiceret version uændret.
