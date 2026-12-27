const basePersonas = [
  [1, 'Maja', 10, 'Har for nylig fået type 1-diabetes. Kan lidt om sin egen hverdag, men genkender kun få fagord. Kan godt lide korte spil.'],
  [2, 'Noah', 11, 'En ven har type 1-diabetes. Vil vide, hvordan vennen har det. Læser korte beskeder og prøver sig frem.'],
  [3, 'Asta', 10, 'Kender ingen med diabetes. Læser hverdagssprog og plejer at prøve en synlig knap for at komme videre.'],
  [4, 'Yusuf', 16, 'Har type 1-diabetes og spiller tit computerspil. Kender sit udstyr og almindelige ord om blodsukker.'],
  [5, 'Line', 30, 'Er nyligt diagnosticeret med type 1-diabetes. Spiller sjældent og læser instruktionerne omhyggeligt.'],
  [6, 'Simon', 42, 'Forælder til et nydiagnosticeret barn. Ingen sundhedsfaglig uddannelse. Vil forstå det, barnet oplever.'],
  [7, 'Alex', 36, 'Partner til en person med type 1-diabetes. Kender enkelte hverdagsord om det. Kan lide selv at undersøge tingene.'],
  [8, 'Inger', 67, 'Bedsteforælder til et barn med type 1-diabetes. Spiller sjældent og læser forklaringen, hvis noget er uklart.'],
].map(([number, name, age, description]) => ({
  id: `p${String(number).padStart(2, '0')}`, name, label: `${name}, ${age} år`, age, description,
}));

const extraPersonas = [
  [9, 'Kasper', 21, 'Nydiagnosticeret studerende. Utålmodig, skimmer eller springer lange tekster over og klikker hurtigt på tydelige knapper.'],
  [10, 'Hanne', 52, 'Klasselærer og kollega uden sundhedsfaglig baggrund eller forhåndsviden om T1D. Forsigtig og bekymret for at trykke forkert.'],
].map(([number, name, age, description]) => ({
  id: `p${String(number).padStart(2, '0')}`, name, label: `${name}, ${age} år`, age, description,
}));

export const personas10 = [...basePersonas, ...extraPersonas];

export const matrix = [
  ...basePersonas.map(persona => ({ persona, attempt: 1 })),
  ...[basePersonas[0], basePersonas[5]].map(persona => ({ persona, attempt: 2 })),
].map(test => ({ ...test, id: `${test.persona.id}-${test.attempt}` }));

export const personas10Matrix = personas10
  .map(persona => ({ persona, attempt: 1 }))
  .map(test => ({ ...test, id: `${test.persona.id}-${test.attempt}` }));
