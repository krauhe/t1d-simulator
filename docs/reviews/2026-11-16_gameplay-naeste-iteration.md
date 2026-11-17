# Gameplay-revision: oplæg til næste iteration

16. november 2026. Kristians retning er korte læringsbaner med gradvis fjernelse af hjælp og en realistisk hverdag, som kan spilles fra start. De konkrete baner og testkriterier nedenfor er forslag til næste iteration.

## 1. Start med to baner, der hænger sammen

Brug et lille, genkendeligt måltid til at undersøge, hvad tidspunktet for en handling betyder for forløbet. I den første bane kan spilleren justere bolustidspunktet og se kurven ændre sig. I den næste vælger spilleren tidspunktet i spillet, hvor den flytbare markør er taget væk. Behold situation, tidskontroller og visning så ens, at spilleren kan bruge det, der lige er lært.

Giv hver bane ét hovedvalg og slut, når konsekvensen er synlig og opgaven kan afrundes. Bevar nok simuleret tid til at vise et meningsfuldt forløb. Forkort spilletiden ved at begynde tættere på valget og ved at bruge den kendte tidsstyring. Mål varigheden i en prototype, før der vælges et konkret minutmål.

| Baneidé | Læringsmål | Handling og synlig hjælp | Feedback og tegn på læring |
| --- | --- | --- | --- |
| 1. Undersøg tidspunktet | Opdag, at placeringen af bolus ændrer forløbet. | Erik har et lille planlagt måltid og en forberedt dosis. Vis måltidet, tidskontrollerne og simulatorens sande blodsukker. Lad spilleren flytte bolusmarkøren, mens kurven opdateres. | Spilleren kan pege på en konkret ændring på grafen. En nedtonet referencekurve kan prøves, hvis den gør sammenligningen lettere. |
| 2. Vælg i spillet | Brug observationen med den almindelige insulinkontrol. | Genbrug måltid, dosis og situation. Introen varsler, at man nu vælger tidspunktet under selve spillet. | Se hele responsen. Se, om spilleren kan forklare valget eller bruge det i en beslægtet situation, hvor måltidsklokkeslættet er flyttet. |
| 3. Vælg uden timinghint | Brug det lærte til at vælge tidspunktet selv. | Behold den kendte situation og den sande blodsukkerkurve. Fjern timinghintet, når spilleren har prøvet den almindelige insulinkontrol. | Spilleren kan bruge sin observation ved et forskudt måltidsklokkeslæt og pege på forløbet før og efter måltidet. Typiske blodsukkerniveauer er et selvstændigt læringsmål med åbne referenceintervaller. |
| Senere. Fra modelkurve til sensor | Skeln mellem blodsukkermodellens kurve og CGM-visningen. | Vis eventuelt begge samtidig i én kendt situation. Ved næste trin får spilleren kun CGM-visningen. | Spilleren kan forklare, hvorfor de to kurver kan forskydes, og orientere sig med de viste oplysninger i CGM-banen. |
| Mulig afslutning på snacktemaet | Genkend variation mellem gentagelser af samme valg. | Genbrug en kendt situation. Undersøg variation i mad- og insulinoptagelse hver for sig og eventuelt sammen, i det omfang modellen understøtter det. | Vis et referenceforløb og dernæst et spænd af simulerede udfald. Afklar visning, variation og placering senere. |

Rækkefølgen efter de første to baner er åben. Alternativet er at lade spilleren lære tidsstyring og at aflæse et måltidsforløb, før den flytbare markør introduceres. Det giver færre kontroller i første bane og udskyder forsøget med timing. Brug den rækkefølge, hvis nye spillere har svært ved at forstå både tidsstyring og markør i det første møde.

## 2. Åben, realistisk hverdag

Giv spilleren et valg fra start mellem de korte læringsbaner og en realistisk hverdag. Brug sammenhængen fra bane 10 som afsæt for skole eller arbejde med almindelige valg og uforudsete hændelser. Hverdagen skal have de normale kontroller og ingen midlertidig træningshjælp. Peg nye spillere mod bane 1 ved valget, og lad erfarne spillere gå direkte i gang.

Afprøv en separat indgang i den eksisterende banevælger eller spiltilstandsmenu. Hold adgang og progression for denne hverdag uafhængige af, hvor langt spilleren er i læringsforløbet. I den første prototype kan menupunktet og den korte intro afprøves sideløbende med de to læringsbaner. Hændelser, varighed og den præcise menuplacering afklares ved valg af case.

## 3. Hvad kan genbruges?

1. **Baneintroen.** Kampagnen har allerede en fælles beskrivelse af introen, og desktop viser mål og en startknap i den eksisterende popup. Frokostpiloten i snapshot `a5ee4e5` dokumenterer den kortere struktur med Historie, Mål og Din opgave. Brug introen til at varsle præcis den hjælp, der kommer til eller fjernes. `js/campaign-core.js:1574`, `js/campaign.js:258` og snapshot’ets `docs/reviews/2026-10-25_teaching-bands-fix.md`.
2. **Insights-markøren.** Editorens markør opdaterer kurven under træk. Den har allerede kode til mus og berøring, men editoren arbejder på sin egen afspilning, hvor markøren er begrænset til den forløbne tid. Prototypen skal afklare, hvilket træk- og genberegningsmønster der kan genbruges i kampagnen, og hvordan flytning fungerer sammen med grafens øvrige kontroller på mobil. `js/editor.js:890` og `js/editor.js:2135`.
3. **Bane 10.** Den eksisterende bane har mad, insulin, aktivitet og kit samt en mekanisme til uforudsete hændelser. Det giver et konkret udgangspunkt for en åben hverdag. `js/levels.js:1296`.

## 4. Planlægning og rækkefølge

Kristians beslutning 16. november: Afklar idéerne, og gennemgå en konkret implementeringsplan, før ny gameplaykode skrives. Den første prototype og afprøvning er på PC. Mobilversionen får sin egen tilpasning bagefter, når vi har set, hvad der fungerer på PC, og kan tage stilling til plads og touchbetjening.

Der er også et nyt, åbent alternativ til de to timingbaner: Start med én fast portion bananstykker, og lad spilleren se madens virkning og pointtempoet. Vis insulinets virkning alene i et efterfølgende forsøg. Vælg mellem dette oplæg og timingforløbet, før implementeringsplanen låses.

### Første afprøvning efter valg af retning

1. **Afgør det mindste spilbare forsøg.** Vælg måltid og startsituation for de to første baner, og kontrollér scenariet i fysiologimotoren. Hold starttilstand og simuleret variation fast under sammenligning af timing. Afklar, om den almindelige insulinknap er første handling, før markøren bliver flytbar.
2. **Test overgangen på PC som del af den første prototype.** Bed spilleren forudsige én synlig forskel, før de ændrer tidspunktet i første bane, og forklare, hvad de så bagefter. Brug derefter den almindelige kontrol og til sidst en variant med forskudt måltid uden hint. Mål tid til første valg, tid til synlig konsekvens og samlet varighed. Scoren fra piloten kan bruges som feedback sammen med det observerede glukoseforløb. Hvis spilleren kan optimere den forhåndsviste kurve, men går i stå under fremadgående tid, så prøv en mellemøvelse med den almindelige knap og én synlig mulighed for at fortryde. Det adskiller skiftet i betjening fra tabet af mulighed for at omgøre valget.
3. **Kontrollér den direkte indgang.** Prøv med en frisk profil, om erfarne spillere kan finde og starte hverdagen uden gennemførte baner, og om nye spillere kan finde bane 1. Se også, om det er let at vende tilbage til banevælgeren. Ved valg af hændelser i hverdagen skal spilleren kunne forbinde mindst ét af sine egne valg med det efterfølgende forløb.
4. **Udskyd de større funktioner.** Flere gemte skyggekurver og visning af et helt udfaldsspænd kan vente. Afklar dem, når den korte øvelse med én flytbar markør fungerer.

## 5. Grundlag og status

Grundlaget er baneboardet, Kristians gennemgang 16. november og en afgrænset kodelæsning af `main` ved `d2e3316` og frokostpilotens lokale snapshot `a5ee4e5`. Oplægget indeholder designhypoteser. Spillerforståelse og kortere spilletid afprøves i en prototype. Ingen ny litteraturgennemgang eller brugertest indgår i denne iteration.

Astra og Carbon foreslog uafhængigt at begynde med timing og genbruge samme måltid, når flyttehjælpen fjernes. Astra foreslog at fjerne timinghintet i et separat trin og teste markøren tidligt på mobil. Carbon foreslog at introducere CGM i bane 3 eller som alternativ at begynde med måltidsvalg. Oplægget bruger de første trin til at afslutte timingøvelsen og introducerer CGM bagefter. Carbon foreslog også et bestemt minut som kriterium. Oplægget bruger spillerens handling og forklaring i en beslægtet situation, fordi det konkrete tidsvindue for pilotcasen stadig skal afprøves. Ved en efterfølgende gennemgang af Carbons bud pegede Astra på, at første skift både ændrer betjening og mulighed for omgørelse. Det er taget med som en konkret risiko i prototypetesten.

Tidligere projektarbejde: [Onboardingpilot](2026-10-25_onboarding-pilot.md) og [supplement fra vidensbanken](2026-10-25_gameplay-knowledgebase-gap-review.md).
