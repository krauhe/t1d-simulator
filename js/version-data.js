// =============================================================================
// VERSION-DATA.JS - single source of truth for app version and release history
// =============================================================================
//
// This file is the project's SINGLE source of truth for:
//   - the current version number
//   - the current version date
//   - the version history shown in the help popup
// Redaktionel standard: AGENTS.md, "Spiller-vendt versionshistorik".
// Vælg nyheder efter hvad spilleren kan prøve, opleve eller forstå bedre.
//
// Why a JavaScript file and not version.json?
// The app must open directly as index.html without a local web server. Browsers
// often block fetch('version.json') from file://, while a plain <script> loads
// fine. Keeping the data here makes the tooltip and help work locally, on GitHub
// Pages, and via a dev server.
// =============================================================================

const APP_VERSION_INFO = {
    version: '0.9.135-beta',
    date: '2026-12-27',
    history: [
        {
            version: '0.9.135-beta',
            date: '2026-12-27',
            fixes: {
                da: [
                    'Leverens glykogenlager og glukagon-respons skaleres nu efter karakterens kropsvægt, så børn og større voksne reagerer mere realistisk under faste og lavt blodsukker.',
                    'Når du gennemfører hele intro-touren, fortsætter du nu direkte til spilstart i stedet for at vende tilbage til velkomstvinduet.'
                ],
                en: [
                    'Liver glycogen storage and glucagon response now scale with the character\'s body weight, so children and larger adults respond more realistically during fasting and low blood glucose.',
                    'Completing the full intro tour now takes you straight to starting the game instead of reopening the welcome window.'
                ]
            }
        },
        {
            version: '0.9.133-beta',
            date: '2026-12-26',
            features: {
                da: [
                    'Point og farveovergang på grafen følger nu en blød skala med top ved 5,5–6,5 mmol/L, og stjerner er fjernet for at give ét samlet resultat.',
                    'Mobiludgaven viser nu advarsel ved hurtigt faldende blodsukker samt hændelses-popups med madkort.'
                ],
                en: [
                    'Points and the graph background gradient now follow a smooth scale peaking at 5.5–6.5 mmol/L, and stars have been removed for one clear score.',
                    'The mobile shell now shows rapid-drop warnings and event popups with food cards.'
                ]
            },
            fixes: {
                da: [
                    'Basal-insulin fortsætter nu stabilt hen over midnat i stedet for at falde ud ved døgnets skift.',
                    'Hvad Nu Hvis følger nu hele dit forløb mere præcist — også ved banestart midt på dagen og på tværs af mistede liv i Box Challenge — og viser låste banehændelser med forklaring.',
                    'Tid i målområdet undervejs i en kampagnebane opgøres nu over hele banen, og kage og pizza i Bane 10 følger madmenuen med børneportioner til mindre karakterer.',
                    'Pointvisning, zonelyde og tips følger nu kun synlige CGM-målinger og aktiv fysiologi, og intro-touren kan åbnes fra Hjælp midt i et spil uden at forstyrre kurven eller lyden.',
                    'Leverens glykogenlager fyldes ikke længere op uden mad under faste, og den udgåede afslapningsaktivitet er ryddet helt op.',
                    'Dansk og engelsk er nu mere ensartet på grafer, hastigheder og i Hvad Nu Hvis.'
                ],
                en: [
                    'Basal insulin now stays steady across midnight instead of dropping at day change.',
                    'What If now follows your session more accurately — including midday level starts and across lost lives in Box Challenge — and marks fixed scenario events with a lock and explanation.',
                    'Time in range during a Campaign level now covers the whole level, and cake and pizza in Level 10 match the food menu with child portions for smaller characters.',
                    'Live points, zone sounds and tips now follow only visible CGM readings and active physiology, and the intro tour can be opened from Help mid-game without disrupting the live curve or audio.',
                    'Liver glycogen no longer refills without food during fasting, and the retired relaxation activity has been fully removed.',
                    'Danish and English labels are now more consistent across graphs, speed controls and What If.'
                ]
            }
        },
        {
            month: '2026-12',
            summary: {
                da: 'Du kan nu vælge banan i små portioner på 30 g for voksne og 20 g for børn.',
                en: 'You can now choose banana in small portions of 30 g for adults and 20 g for children.'
            }
        },
        {
            month: '2026-10',
            summary: {
                da: 'CGM-alarmen vækkede karakteren ved lave sensorværdier om natten, Lav selv fik valg mellem druesukker og hvidt sukker med fedt og protein, og blandede måltider kunne give tidligere blodsukkerstigning. Hvad Nu Hvis fik tydeligere dagsangivelser og mere læselige portioner.',
                en: 'The CGM alarm woke the character on low night sensor readings, Custom food added dextrose or table sugar with fat and protein, and mixed meals could raise blood glucose earlier. What If gained clearer day labels and easier-to-read portions.'
            }
        },
        {
            month: '2026-09',
            summary: {
                da: 'Græsk yoghurt med nødder, caffè latte og mindre snackportioner gav flere valg i madpanelet. Spilguiden fik hjælp til Hvad Nu Hvis, og tips førte direkte til relevante forklaringer. Velkomstturens tale fulgte det valgte sprog.',
                en: 'Greek yogurt with nuts, caffè latte and smaller snack portions added more food choices. The game guide added help for What If, and tips linked directly to relevant explanations. Welcome-tour narration followed the selected language.'
            }
        },
        {
            month: '2026-08',
            summary: {
                da: 'Insights samlede Hvad Nu Hvis og fysiologivisningen, så du kunne undersøge et spilforløb og prøve andre handlinger. Styrketræningens påvirkning af insulinfølsomheden blev mere gradvis.',
                en: 'Insights brought What If and the physiology view together, so you could explore a played session and try different actions. Strength training gained a more gradual effect on insulin sensitivity.'
            }
        },
        {
            month: '2026-07',
            summary: {
                da: 'Seks karakterer med forskellige forudsætninger og synlige stemninger. Kampagnebaner og tips blev tilpasset karaktererne.',
                en: 'Six characters with different starting profiles and visible moods. Campaign levels and tips were adapted to the characters.'
            }
        },
        {
            month: '2026-06',
            summary: {
                da: 'Ny intro-tour med dansk lyd, en guidefigur med flere udtryk og varmere tekster om hypo og DKA.',
                en: 'A new intro tour with Danish audio, a guide character with more expressions and warmer text about hypoglycaemia and DKA.'
            }
        },
        {
            month: '2026-05',
            summary: {
                da: 'Bane 10 tilføjede uventede CGM-hændelser, og tips kunne vises efter en hændelse.',
                en: 'Level 10 added unexpected CGM events, and tips could appear after an event.'
            }
        },
        {
            month: '2026-04',
            summary: {
                da: 'Kampagneprogression, fysiologi-visning, mad-menu, nye madvarer, tips og bedre lyd.',
                en: 'Campaign progression, physiology display, food menu, new foods, tips and improved sound.'
            }
        },
        {
            month: '2026-03',
            summary: {
                da: 'Første udgaver med fysiologimodel, mad, insulin, aktivitet, søvn, stress, CGM og kampagne.',
                en: 'First versions with the physiology model, food, insulin, activity, sleep, stress, CGM and Campaign.'
            }
        }
    ]
};

/**
 * loadVersionInfo - returns the version data as a Promise.
 *
 * The UI code uses the Promise form, so the call sites are identical whether the
 * data previously came from fetch or now comes directly from this script file.
 */
function loadVersionInfo() {
    return Promise.resolve(APP_VERSION_INFO);
}
