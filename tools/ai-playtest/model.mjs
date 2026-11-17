function textPart(text) {
  return { text };
}

export const interfaceBrief = [
  'Du spiller et browserspil som en fiktiv spiller. Vurdér kun spillet ud fra dét, du faktisk ser på billedet.',
  'Brug den synlige hjælp, når du har lyst. Beslut selv, om du vil fortsætte. Dit mål er at prøve spillet som første gang.',
  'Brug kun viden, som beskrives i spillerprofilen eller fremgår af spillet. Antag ikke et bestemt facit.',
  'Returnér ét JSON-objekt. Koordinater er heltal 0–999 i skærmbilledets bredde og højde.',
  'Tryk helst på en synlig knap med dens præcise tekst, fx {"type":"click","label":"Fortsæt"}. Du kan også bruge {"type":"click","x":123,"y":456} eller {"type":"drag","x":123,"y":456,"toX":234,"toY":567}.',
  'Du kan også bruge {"type":"scroll","deltaY":380}, {"type":"key","key":"Tab"} eller {"type":"wait","ms":500}. Vent højst 10000 browser-millisekunder ad gangen.',
  'Tilladte taster er Tab, Shift+Tab, Enter, Escape, Space, ArrowLeft, ArrowRight, ArrowUp og ArrowDown.',
  'Svar med {"action":...,"level":"synligt banenummer eller kort navn","observation":"kort konkret observation"}; level/observation er valgfrie.',
  'Når du er færdig, eller du ellers selv ville stoppe, svar {"action":{"type":"finish"},"status":"finished eller blocked","interview":{"understood":"hvad troede du opgaven var?","worked":"hvad virkede?","confusing":"hvad forstod du ikke?","change":"hvad ville du ændre?"},"findings":[{"step":0,"level":"synlig bane eller skærm","title":"kort fund","severity":0,"observation":"hvad skete der konkret?","quote":"dit eget udsagn i rollen"}]}.',
  'Fundets step skal pege på et set skærmbillede. Severity er 0 for noget der virkede, 1 for tøven, 2 for gentagne problemer og 3 for stop.',
].join('\n');

export function visiblePrompt({ step, actions, interviewOnly, batch, journey, formatReminder }) {
  const recent = journey ? actions.slice(-24) : actions;
  const trace = recent.map(({ step: at, action, observation }) => ({ step: at, action, observation }));
  const oldNotes = journey ? actions.slice(0, -24).filter(action => action.observation).slice(-32)
    .map(({ step: at, observation }) => ({ step: at, observation })) : [];
  const instruction = interviewOnly
    ? 'Forsøget er afsluttet. Returnér dit efterinterview med finish og eventuelle konkrete fund nu.'
    : batch
      ? 'Svar med op til seks handlinger i feltet batch. Brug de synlige kontroller på dette billede, og lad være med at gætte nye koordinater i menuer, du endnu ikke har set. Handlingslisten udføres i rækkefølge. Brug action: null og observation til en kort forklaring.'
      : 'Vælg din næste synlige handling, eller afslut forsøget. Hvis formatet har et batch-felt, skal det være [].';
  const journeyGoal = journey
    ? 'Spil med den samme spillerprofil gennem hele baneforløbet fra start. Fortsæt i rækkefølge. Når én bane slutter, skal du se efter og bruge den synlige mulighed for at gå til den næste bane. Stop, når hele spilforløbet er gennemført, eller når du selv ville opgive. Brug det, du har lært undervejs. Notér kort, hvad du faktisk har forstået, så du kan huske det senere.'
    : '';
  return [
    `Skærmbillede ${step}. Tidligere observationer og handlinger: ${JSON.stringify(trace)}`,
    journey && `Dine egne noter fra tidligere i det samme spil: ${JSON.stringify(oldNotes)}`,
    journeyGoal, instruction,
    formatReminder && 'Den forrige handling blev afvist af testværktøjet og er ikke udført. Send et nyt handlingsforslag til samme billede. Skriv en synlig knaps præcise tekst i label, eller brug billedkoordinater fra 0 til 999 i begge retninger. Brug kun de tilladte handlingstyper.',
  ].filter(Boolean).join('\n');
}

function vertexEndpoint(model) {
  const project = process.env.PLAYTEST_VERTEX_PROJECT;
  if (!project || !/^[a-z0-9-]+$/.test(project) || !/^gemini-[a-z0-9.-]+$/.test(model)) {
    throw new Error('Set PLAYTEST_VERTEX_PROJECT and choose a Vertex Gemini model with --model.');
  }
  return `https://aiplatform.googleapis.com/v1/projects/${project}/locations/global/publishers/google/models/${model}:generateContent`;
}

export function createVertex({ model, persona }) {
  const url = vertexEndpoint(model);
  const token = process.env.PLAYTEST_VERTEX_TOKEN;
  if (!token) throw new Error('Set PLAYTEST_VERTEX_TOKEN with a short-lived Google ADC access token.');
  const workerBrief = `${interfaceBrief}\nSpillerprofil: ${persona.label}. ${persona.description}`;
  return async ({ screenshot, step, actions, signal, interviewOnly, batch, journey, formatReminder }) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      redirect: 'error',
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [textPart(workerBrief)] },
        contents: [{ role: 'user', parts: [
          textPart(visiblePrompt({ step, actions, interviewOnly, batch, journey, formatReminder })),
          { inlineData: { mimeType: 'image/jpeg', data: screenshot.toString('base64') } },
        ] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
          maxOutputTokens: 2048,
          thinkingConfig: { thinkingLevel: 'LOW' },
        },
      }),
    });
    if (!response.ok) {
      const error = new Error(`Vertex returned HTTP ${response.status}.`);
      error.httpStatus = response.status;
      throw error;
    }
    const body = await response.json();
    const candidate = body.candidates?.[0];
    if (candidate?.finishReason !== 'STOP') throw new Error(`Vertex finish reason: ${candidate?.finishReason ?? 'missing'}.`);
    const reply = candidate.content.parts.filter(part => !part.thought).map(part => part.text ?? '').join('');
    return JSON.parse(reply);
  };
}

export function createScripted(script) {
  return async ({ step, interviewOnly, batch }) => {
    if (!interviewOnly && batch) return { batch: script.slice(step, step + 6) };
    if (!interviewOnly && step < script.length) return { action: script[step] };
    return { action: { type: 'finish' }, status: 'finished' };
  };
}
