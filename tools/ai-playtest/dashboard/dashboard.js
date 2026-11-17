'use strict';

const byId = id => document.getElementById(id);
const list = value => Array.isArray(value) ? value : [];
const string = value => typeof value === 'string' ? value.trim() : '';
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const emptyMessage = 'Ingen registreret friktion.';
const grades = ['Ingen registreret friktion', 'Tøven', 'Gentagne problemer', 'Blokering'];
const statuses = {
  finished: 'Afsluttet',
  blocked: 'Blokeret',
  'timed-out': 'Tid udløbet',
  error: 'Teknisk fejl',
  'step-limit': 'Handlingsgrænse nået',
};
const actions = {
  click: 'Klik',
  doubleClick: 'Dobbeltklik',
  scroll: 'Rul',
  press: 'Tastetryk',
  key: 'Tastetryk',
  type: 'Indtastning',
  wait: 'Vent',
  drag: 'Træk',
};
const collator = new Intl.Collator('da', { numeric: true });
let revision = 0;
let objectUrls = [];

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content != null) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function setStatus(message, kind = 'info') {
  const status = byId('import-status');
  status.textContent = message;
  status.dataset.kind = kind;
  status.hidden = !message;
}

function releaseScreenshots() {
  objectUrls.forEach(url => URL.revokeObjectURL(url));
  objectUrls = [];
}

function cleanRelative(path) {
  if (typeof path !== 'string') return '';
  try {
    const decoded = decodeURIComponent(path).replaceAll('\\', '/').replace(/^\.\//, '');
    if (!decoded || decoded.split('/').some(part => !part || part === '..' || part === '.')) return '';
    if (/[:?#]/.test(decoded)) return '';
    return decoded;
  } catch {
    return '';
  }
}

function localUrl(value, base) {
  try {
    const resolved = new URL(value, base);
    return /^https?:$/.test(resolved.protocol) && resolved.origin === location.origin ? resolved : null;
  } catch {
    return null;
  }
}

function formatTime(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? `${seconds} sek.` : `${Math.floor(seconds / 60)} min. ${seconds % 60} sek.`;
}

function levelId(value) {
  const key = object(value) ? value.id ?? value.number ?? value.level : value;
  if (typeof key !== 'string' && typeof key !== 'number') return '';
  return String(key).trim().replace(/^bane\s+(?=\d+$)/i, '');
}

function addLevel(levels, value) {
  const id = levelId(value);
  if (!id) return;
  const title = object(value) ? string(value.title) : '';
  if (title || !levels.has(id)) levels.set(id, title || (/^\d+$/.test(id) ? `Bane ${id}` : id));
}

function normalize(report) {
  if (!object(report) || !Array.isArray(report.runs)) {
    throw new Error('Rapporten mangler en liste med forsøg.');
  }
  if (report.schemaVersion != null && report.schemaVersion !== 1) {
    throw new Error('Rapportversionen kan ikke åbnes i denne visning.');
  }
  const profiles = new Map();
  const levels = new Map();
  list(report.levels).forEach(level => addLevel(levels, level));
  list(report.coverage?.levels).forEach(row => addLevel(levels, row?.level));
  list(report.coverage?.journeyLevels).forEach(row => addLevel(levels, row?.level));
  const runs = report.runs.filter(object).map((run, index) => {
    const persona = object(run.persona) ? run.persona : {};
    const id = string(persona.id) || string(run.personaId) || `P${String(index + 1).padStart(2, '0')}`;
    const profile = profiles.get(id) || {
      id,
      title: string(persona.label) || id,
      age: Number.isFinite(persona.age) ? persona.age : null,
      description: string(persona.description),
      runs: [],
    };
    const findings = list(run.findings).filter(object).map(finding => {
      addLevel(levels, finding.level);
      return { ...finding, level: levelId(finding.level) };
    });
    const reached = new Set(list(run.reachedLevels).map(value => {
      addLevel(levels, value);
      return levelId(value);
    }).filter(Boolean));
    if (!Array.isArray(run.reachedLevels)) {
      findings.forEach(finding => { if (finding.level) reached.add(finding.level); });
    }
    const normalized = { ...run, findings, reached, attempt: run.attempt ?? profile.runs.length + 1 };
    profile.runs.push(normalized);
    profiles.set(id, profile);
    return normalized;
  });
  return {
    profiles: [...profiles.values()].sort((first, second) => collator.compare(first.id, second.id)),
    levels: [...levels].sort(([first], [second]) => collator.compare(first, second)),
    runs,
  };
}

function readSeverity(finding) {
  return Number.isInteger(finding.severity) && finding.severity >= 0 && finding.severity <= 3
    ? finding.severity
    : null;
}

function interviewValue(run, key) {
  const value = run?.interview?.[key];
  return string(value) || list(value).map(string).filter(Boolean).join(' · ');
}

function labelled(parent, label, value) {
  if (!value) return;
  const row = node('p');
  row.append(node('strong', label + ' '), document.createTextNode(value));
  parent.append(row);
}

function notePair(parent, label, value) {
  if (!value) return;
  const pair = node('div');
  pair.append(node('dt', label), node('dd', value));
  parent.append(pair);
}

function attemptTitle(run) {
  return `Forsøg ${run.attempt}${run.attempt > 1 ? ' · Kontrol' : ''}`;
}

function describeRun(run) {
  const details = [string(run.model), run.adapter === 'browser-mcp' ? 'Agenten styrede browseren' : '', statuses[run.status], formatTime(run.durationMs)];
  if (Number.isInteger(run.helpUses)) details.push(`Hjælp ${run.helpUses}×`);
  if (Array.isArray(run.actions)) details.push(`${run.actions.length} handlinger`);
  if (run.reached.size) details.push(`Baner nået ${[...run.reached].sort(collator.compare).join(', ')}`);
  return details.filter(Boolean).join(' · ');
}

function openDialog(context, title, content) {
  byId('detail-context').textContent = context;
  byId('detail-title').textContent = title;
  const body = byId('detail-body');
  body.replaceChildren(content);
  body.scrollTop = 0;
  const dialog = byId('details');
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function actionDescription(record) {
  if (!object(record?.action)) return '';
  const { type, x, y, key } = record.action;
  const parts = [actions[type] || string(type)];
  if (Number.isFinite(x) && Number.isFinite(y)) parts.push(`(${x}, ${y})`);
  if (string(key)) parts.push(key);
  return parts.filter(Boolean).join(' ');
}

function screenshotPath(finding, run, action) {
  return string(finding.screenshot)
    || string(action?.screenshot)
    || string(list(run.screenshots).find(photo => photo?.step === finding.step)?.path);
}

function appendScreenshot(section, path, resolveImage) {
  if (!path) return;
  const url = resolveImage(path);
  if (!url) {
    section.append(node('p', `Skærmbillede: ${path}. Åbn resultatmappen for at se det.`, 'metadata'));
    return;
  }
  const figure = node('figure');
  const link = node('a');
  const image = node('img');
  image.alt = 'Skærmbillede af spillet ved observationen';
  image.loading = 'lazy';
  image.addEventListener('error', () => figure.replaceChildren(
    node('p', `Skærmbilledet kunne ikke åbnes: ${path}.`, 'metadata')
  ), { once: true });
  image.src = url;
  if (url.startsWith('data:')) {
    figure.append(image);
  } else {
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.append(image);
    figure.append(link);
  }
  section.append(figure);
}

function evidencePanel(finding, run, resolveImage) {
  const section = node('section', null, 'evidence');
  const record = list(run.actions).find(action => action?.step === finding.step);
  const severity = readSeverity(finding);
  const metadata = [attemptTitle(run), grades[severity], formatTime(record?.atMs)];
  if (finding.step != null) metadata.push(`Trin ${finding.step}`);
  section.append(
    node('h3', string(finding.title) || 'Observation'),
    node('p', metadata.filter(Boolean).join(' · '), 'metadata')
  );
  labelled(section, 'Agentens observation', string(finding.observation));
  labelled(section, 'Logget handling', actionDescription(record));
  if (string(finding.quote)) {
    section.append(node('p', 'Agentens udsagn'), node('blockquote', string(finding.quote)));
  }
  appendScreenshot(section, screenshotPath(finding, run, record), resolveImage);
  return section;
}

function showProfile(profile, resolveImage) {
  const content = document.createDocumentFragment();
  profile.runs.forEach(run => {
    const section = node('section', null, 'evidence');
    section.append(node('h3', attemptTitle(run)), node('p', describeRun(run), 'metadata'));
    [['Opgaven', 'understood'], ['Fungerede', 'worked'], ['Forvirrede', 'confusing'], ['Forslag', 'change']]
      .forEach(([label, key]) => labelled(section, label, interviewValue(run, key)));
    if (run.findings.length) {
      const listHeading = node('p');
      listHeading.append(node('strong', 'Registrerede observationer'));
      section.append(listHeading);
      run.findings.forEach(finding => section.append(evidencePanel(finding, run, resolveImage)));
    }
    if (!run.findings.length && !['understood', 'worked', 'confusing', 'change'].some(key => interviewValue(run, key))) {
      section.append(node('p', 'Der er endnu ingen interviewdata eller observationer.', 'metadata'));
    }
    content.append(section);
  });
  openDialog(profile.id.toUpperCase(), profile.title, content);
}

function makeProfile(profile, resolveImage) {
  const card = node('article', null, 'profile');
  const header = node('div', null, 'profile-header');
  const avatar = node('span', profile.id.toUpperCase(), 'avatar');
  avatar.setAttribute('aria-hidden', 'true');
  const text = node('div');
  const primary = profile.runs.find(run => run.attempt === 1) || profile.runs[0];
  const info = [
    profile.age == null ? '' : `${profile.age} år`,
    `${profile.runs.length} forsøg`,
    primary.reached.size ? `${primary.reached.size} ${primary.reached.size === 1 ? 'bane' : 'baner'} nået` : '',
  ];
  text.append(node('h3', profile.title, 'profile-title'), node('p', info.filter(Boolean).join(' · '), 'profile-meta'));
  header.append(avatar, text);
  card.append(header);
  if (profile.description) card.append(node('p', profile.description, 'profile-desc'));
  const notes = node('dl', null, 'profile-notes');
  notePair(notes, 'Fungerede', interviewValue(primary, 'worked'));
  notePair(notes, 'Forvirrede', interviewValue(primary, 'confusing'));
  if (notes.childElementCount) card.append(notes);
  const button = node('button', 'Se forsøg', 'button secondary');
  button.type = 'button';
  button.setAttribute('aria-label', `Se forsøg for ${profile.title}`);
  button.addEventListener('click', () => showProfile(profile, resolveImage));
  card.append(button);
  return card;
}

function matrixCell(profile, [id, label], resolveImage) {
  const cell = node('td');
  const relevant = profile.runs.filter(run => run.reached.has(id));
  if (!relevant.length) {
    const marker = node('span', '—', 'severity-badge untested');
    marker.setAttribute('aria-label', 'Ikke nået');
    cell.append(marker);
    return cell;
  }
  const findings = relevant.flatMap(run => run.findings.filter(finding => finding.level === id).map(finding => ({ finding, run })));
  const severity = Math.max(0, ...findings.map(({ finding }) => readSeverity(finding) ?? 0));
  const button = node('button', severity, `severity-badge matrix-cell s${severity}`);
  button.type = 'button';
  button.setAttribute('aria-label', [profile.title, label, grades[severity]].join(' · '));
  button.addEventListener('click', () => {
    const content = document.createDocumentFragment();
    const counts = `${relevant.length} af ${profile.runs.length} forsøg nåede banen.`;
    content.append(node('p', counts, 'inline-note'));
    if (findings.length) findings.forEach(({ finding, run }) => content.append(evidencePanel(finding, run, resolveImage)));
    else content.append(node('p', emptyMessage, 'inline-note'));
    openDialog(profile.title, label, content);
  });
  cell.append(button);
  return cell;
}

function renderMatrix(profiles, levels, resolveImage) {
  const header = node('tr');
  const label = node('th', 'Profil');
  label.scope = 'col';
  header.append(label);
  for (const [id, title] of levels) {
    const th = node('th', /^\d+$/.test(id) ? `Bane ${id}` : title);
    th.scope = 'col';
    th.title = title;
    header.append(th);
  }
  byId('matrix-head').replaceChildren(header);
  byId('matrix-body').replaceChildren(...profiles.map(profile => {
    const row = node('tr');
    const name = node('th', profile.title);
    name.scope = 'row';
    row.append(name, ...levels.map(level => matrixCell(profile, level, resolveImage)));
    return row;
  }));
  byId('matrix-empty').hidden = Boolean(levels.length && profiles.length);
  byId('matrix-content').hidden = !levels.length || !profiles.length;
}

function summaryEvidence(summary, runs, level) {
  return list(summary.evidence).flatMap(reference => {
    const run = runs.find(item => item.id === reference?.runId && item.reached.has(level));
    const screenshot = list(run?.screenshots).find(photo => photo?.step === reference?.step
      && Number.isInteger(photo?.step) && levelId(photo.level) === level);
    return run && screenshot ? [{ run, screenshot }] : [];
  });
}

function showSummaryEvidence(title, sources, resolveImage) {
  const content = document.createDocumentFragment();
  for (const { run, screenshot } of sources) {
    const section = node('section', null, 'summary-reference');
    const profile = string(run.persona?.label) || string(run.id) || 'Spillerprofil';
    section.append(node('h3', profile + ' · ' + attemptTitle(run)));
    section.append(node('p', string(run.id) + ' · Trin ' + screenshot.step, 'profile-meta'));
    const record = list(run.actions).find(action => action?.step === screenshot.step);
    const findings = run.findings.filter(finding => finding.step === screenshot.step
      && finding.level === levelId(screenshot.level));
    labelled(section, 'Logget handling', actionDescription(record));
    labelled(section, 'Agentens observation', string(record?.observation));
    for (const finding of findings) {
      const item = node('div', null, 'evidence');
      item.append(node('h3', string(finding.title) || 'Agentens fund'));
      labelled(item, 'Agentens observation', string(finding.observation));
      if (string(finding.quote)) item.append(node('blockquote', string(finding.quote)));
      section.append(item);
    }
    appendScreenshot(section, screenshot.path, resolveImage);
    content.append(section);
  }
  openDialog('Kilder til AI-opsummeringen', title, content);
}

function renderSummaries(report, levels, runs, resolveImage) {
  const summaries = report.mode === 'ai' ? list(report.levelSummaries).filter(object) : [];
  const container = byId('level-summaries');
  if (!levels.length) {
    container.replaceChildren(node('p', 'Rapporten angiver ingen baner.', 'inline-note'));
    return;
  }
  container.replaceChildren(...levels.map(([id, title]) => {
    const observed = runs.filter(run => run.reached.has(id)).length;
    const summary = summaries.find(item => levelId(item.level) === id
      && item.observedRuns === observed && string(item.model));
    const card = node('article', null, 'level-summary');
    card.append(node('h3', title));
    if (!observed) {
      card.dataset.empty = 'true';
      card.append(node('p', 'Ingen forsøg nåede banen.', 'inline-note'));
      return card;
    }
    const coverage = observed === 1 ? '1 forsøg nåede banen' : observed + ' forsøg nåede banen';
    card.append(node('p', [coverage, summary ? 'AI · ' + string(summary.model) : ''].filter(Boolean).join(' · '), 'profile-meta'));
    if (!summary) {
      card.append(node('p', 'Der er endnu ingen AI-opsummering.', 'inline-note'));
      return card;
    }
    const notes = node('dl', null, 'profile-notes');
    notePair(notes, 'Fungerede', string(summary.good));
    notePair(notes, 'Var uklart', string(summary.confusing));
    notePair(notes, 'Forslag til næste skridt', string(summary.next));
    if (notes.childElementCount) card.append(notes);
    const sources = summaryEvidence(summary, runs, id);
    if (sources.length) {
      const button = node('button', 'Se kilder (' + sources.length + ')', 'button secondary');
      button.type = 'button';
      button.setAttribute('aria-label', 'Se kilder til ' + title);
      button.addEventListener('click', () => showSummaryEvidence(title, sources, resolveImage));
      card.append(button);
    }
    return card;
  }));
}

function profileIds(value) {
  return new Set(list(value).map(string).filter(Boolean));
}

function coverageRows(aggregates, runs) {
  const rows = new Map();
  if (Array.isArray(aggregates)) {
    aggregates.filter(object).forEach(row => {
      const level = levelId(row.level);
      if (!level || rows.has(level)) return;
      const ids = profileIds(row.profiles);
      const profiles = Array.isArray(row.profiles) ? ids.size : Math.max(0, Number.isSafeInteger(row.profiles) ? row.profiles : 0);
      const completedIds = profileIds(row.completedProfiles);
      const completed = Array.isArray(row.completedProfiles)
        ? [...completedIds].filter(id => !Array.isArray(row.profiles) || ids.has(id)).length
        : Math.max(0, Number.isSafeInteger(row.completedProfiles) ? row.completedProfiles : 0);
      rows.set(level, { profiles, completed: Math.min(completed, profiles), models: profileIds(row.models) });
    });
    return rows;
  }

  for (const run of runs) {
    const id = string(run.persona?.id);
    if (!id) continue;
    const actions = list(run.actions);
    const levels = new Set(actions.filter(action => action?.meaningful === true)
      .map(action => levelId(action.level)).filter(Boolean));
    // Older one-level reports can record the aggregate without per-action flags.
    if (!actions.some(action => typeof action?.meaningful === 'boolean')
      && run.meaningfulActionCount > 0 && run.reached.size === 1) {
      levels.add([...run.reached][0]);
    }
    const completed = new Set(list(run.completedLevels).map(levelId));
    for (const level of levels) {
      if (!run.reached.has(level)) continue;
      if (!rows.has(level)) rows.set(level, { profiles: new Set(), completed: new Set(), models: new Set() });
      const row = rows.get(level);
      row.profiles.add(id);
      if (completed.has(level)) row.completed.add(id);
      if (string(run.model)) row.models.add(string(run.model));
    }
  }
  return new Map([...rows].map(([level, row]) => [
    level, { profiles: row.profiles.size, completed: row.completed.size, models: row.models },
  ]));
}

function coverageTrack(title, label, minimum, row) {
  const { profiles = 0, completed = 0, models = [] } = row || {};
  const deficit = Math.max(0, minimum - profiles);
  const track = node('div', null, 'coverage-track');
  track.dataset.met = String(!deficit);
  const heading = node('p', label, 'track-title');
  const tally = node('p', profiles + ' / ' + minimum, 'count');
  const progress = node('progress');
  progress.max = minimum;
  progress.value = Math.min(profiles, minimum);
  progress.setAttribute('aria-label', title + ' · ' + label + ' · Spillerprofiler med handling');
  const state = deficit ? 'Mangler ' + deficit : 'Mål nået';
  track.append(heading, tally, progress, node('p', state + ' · ' + completed + ' gennemførte', 'profile-meta'));
  const modelNames = [...models].sort(collator.compare);
  if (modelNames.length) track.append(node('p', modelNames.join(' · '), 'models'));
  return track;
}

function renderCoverage(report, levels, runs) {
  const coverage = report.coverage;
  const section = byId('coverage-section');
  const tracked = Array.isArray(coverage?.levels) || Array.isArray(coverage?.journeyLevels)
    || runs.some(run => Number.isSafeInteger(run.meaningfulActionCount)
    || list(run.actions).some(action => typeof action?.meaningful === 'boolean'));
  section.hidden = report.mode !== 'ai' || !levels.length || !tracked;
  const container = byId('coverage-list');
  container.replaceChildren();
  if (section.hidden) return;

  const minimum = Number.isSafeInteger(coverage?.minimum) && coverage.minimum > 0 ? coverage.minimum : 7;
  const direct = coverageRows(coverage?.levels, runs.filter(run => run.journey !== true));
  const journeyRuns = runs.filter(run => run.journey === true && levelId(run.startLevel ?? report.startLevel) === '1');
  const journey = coverageRows(coverage?.journeyLevels, journeyRuns);
  let directMet = 0;
  let journeyMet = 0;
  const cards = levels.map(([level, title]) => {
    const targeted = direct.get(level);
    const sequenced = journey.get(level);
    if (targeted?.profiles >= minimum) directMet++;
    if (sequenced?.profiles >= minimum) journeyMet++;
    const card = node('li', null, 'coverage-card');
    const tracks = node('div', null, 'coverage-tracks');
    tracks.append(
      coverageTrack(title, 'Målrettet start', minimum, targeted),
      coverageTrack(title, 'Fra bane 1 i rækkefølge', minimum, sequenced)
    );
    card.append(node('h3', title), tracks);
    return card;
  });
  byId('coverage-description').textContent = 'Målet er nået på ' + directMet + ' af ' + levels.length
    + ' baner ved målrettet start og ' + journeyMet + ' af ' + levels.length
    + ' fra bane 1 i rækkefølge. Én plads pr. profil med en spilhandling.';
  container.append(...cards);
}

function render(report, resolveImage) {
  const { profiles, levels, runs } = normalize(report);
  releaseScreenshots();
  const tested = new Set(runs.flatMap(run => [...run.reached]));
  const blocked = runs.filter(run => run.status === 'blocked' || run.findings.some(finding => readSeverity(finding) === 3));
  byId('profile-count').textContent = profiles.length;
  byId('run-count').textContent = runs.length;
  byId('level-count').textContent = tested.size;
  byId('blocked-count').textContent = blocked.length;
  renderCoverage(report, levels, runs);
  renderSummaries(report, levels, runs, resolveImage);
  const cards = profiles.length
    ? profiles.map(profile => makeProfile(profile, resolveImage))
    : [node('p', 'Rapporten indeholder endnu ingen forsøg.', 'inline-note')];
  byId('profile-list').replaceChildren(...cards);
  renderMatrix(profiles, levels, resolveImage);
  const date = new Date(report.createdAt);
  const dateText = report.createdAt && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('da', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : '';
  const meta = byId('report-meta');
  const mode = report.mode === 'ai' ? 'AI-playtest' : report.mode === 'scripted' ? 'Automatiseret systemtest' : 'Ukendt testtype';
  meta.textContent = [mode, dateText].filter(Boolean).join(' · ');
  meta.hidden = false;
  byId('empty').hidden = true;
  byId('report').hidden = false;
  if (report.mode === 'scripted') {
    setStatus('Dette er en automatiseret kørsel af testsetup’et. Eventuelle interviewfelter er testdata.');
  } else if (report.mode !== 'ai') {
    setStatus('Rapporten angiver ingen genkendelig testtype.');
  } else {
    setStatus('');
  }
}

function errorMessage(error) {
  if (error instanceof SyntaxError) return 'Rapportfilen indeholder ugyldig JSON.';
  return error.message || 'Rapporten kunne ikke åbnes.';
}

byId('pick-report').addEventListener('click', () => byId('report-input').click());
byId('pick-folder').addEventListener('click', () => byId('folder-input').click());
byId('report-input').addEventListener('change', async event => {
  const source = event.target.files[0];
  event.target.value = '';
  if (!source) return;
  const current = ++revision;
  try {
    const report = JSON.parse(await source.text());
    if (current === revision) render(report, () => null);
  } catch (error) {
    if (current === revision) setStatus(errorMessage(error), 'error');
  }
});

byId('folder-input').addEventListener('change', async event => {
  const files = [...event.target.files];
  event.target.value = '';
  if (!files.length) return;
  const current = ++revision;
  try {
    const reports = files.filter(file => file.name === 'report.json');
    if (!reports.length) throw new Error('Mappen indeholder ingen report.json.');
    if (reports.length > 1) throw new Error('Vælg resultatmappen for én rapport ad gangen.');
    const source = reports[0];
    const directory = source.webkitRelativePath.slice(0, -source.name.length);
    const images = new Map(files.map(file => [file.webkitRelativePath, file]));
    const report = JSON.parse(await source.text());
    if (current !== revision) return;
    render(report, path => {
      const relative = cleanRelative(path);
      const file = relative && images.get(directory + relative);
      if (!file || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) return null;
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      return url;
    });
  } catch (error) {
    if (current === revision) setStatus(errorMessage(error), 'error');
  }
});
window.addEventListener('pagehide', releaseScreenshots);

async function loadInitialReport() {
  const embeddedReport = byId('embedded-report');
  if (embeddedReport) {
    try {
      const images = JSON.parse(byId('embedded-images').textContent);
      render(JSON.parse(embeddedReport.textContent), path => {
        const relative = cleanRelative(path);
        return relative && Object.hasOwn(images, relative) ? images[relative] : null;
      });
    } catch (error) {
      setStatus(errorMessage(error), 'error');
    }
    return;
  }
  if (location.protocol === 'file:') return;
  const selected = new URLSearchParams(location.search).get('report');
  const url = localUrl(selected || './report.json', location.href);
  if (!url) {
    setStatus('Rapportens adresse skal ligge på samme server som oversigten.', 'error');
    return;
  }
  const current = revision;
  try {
    const response = await fetch(url, { cache: 'no-store', redirect: 'error' });
    if (!response.ok) throw new Error('Rapporten kunne ikke hentes fra den valgte adresse.');
    const report = await response.json();
    if (current !== revision) return;
    render(report, path => {
      const relative = cleanRelative(path);
      return relative ? localUrl(relative, url)?.href ?? null : null;
    });
  } catch (error) {
    if (selected && current === revision) setStatus(errorMessage(error), 'error');
  }
}

loadInitialReport();
