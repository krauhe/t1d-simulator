'use strict';

const fs = require('node:fs');
const path = require('node:path');

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const jpegSignature = Buffer.from([0xff, 0xd8, 0xff]);

function relativeImagePath(value) {
  if (typeof value !== 'string') return '';
  try {
    const decoded = decodeURIComponent(value).replaceAll('\\', '/').replace(/^\.\//, '');
    if (!/\.(jpe?g|png)$/i.test(decoded) || /[:?#\u0000-\u001f]/.test(decoded)) return '';
    if (decoded.split('/').some(segment => !segment || segment === '..' || segment === '.')) return '';
    return decoded;
  } catch {
    return '';
  }
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function screenshotReferences(report) {
  return new Set(report.runs.flatMap(run => [
    ...array(run?.findings).map(finding => finding?.screenshot),
    ...array(run?.actions).map(action => action?.screenshot),
    ...array(run?.screenshots).map(screenshot => screenshot?.path),
  ]).filter(value => typeof value === 'string' && value));
}

function embedImage(directory, relative) {
  if (!relative) return null;
  try {
    const image = fs.realpathSync(path.join(directory, relative));
    const inside = path.relative(directory, image);
    if (!inside || inside === '..' || inside.startsWith('..' + path.sep) || path.isAbsolute(inside)) return null;
    if (!fs.statSync(image).isFile()) return null;
    const bytes = fs.readFileSync(image);
    const png = path.extname(relative).toLowerCase() === '.png';
    if (png ? !bytes.subarray(0, pngSignature.length).equals(pngSignature)
      : !bytes.subarray(0, jpegSignature.length).equals(jpegSignature)) return null;
    return 'data:image/' + (png ? 'png' : 'jpeg') + ';base64,' + bytes.toString('base64');
  } catch {
    return null;
  }
}

function htmlSafeJSON(data) {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

function exportOffline(reportFile, outputFile) {
  const source = fs.realpathSync(reportFile);
  const report = JSON.parse(fs.readFileSync(source, 'utf8').replace(/^\uFEFF/, ''));
  if (!Array.isArray(report?.runs)) throw new Error('Rapporten mangler en liste med forsøg.');
  if (report.schemaVersion != null && report.schemaVersion !== 1) {
    throw new Error('Rapportversionen kan ikke åbnes i denne visning.');
  }
  const directory = path.dirname(source);
  const images = Object.create(null);
  let missingImages = 0;
  for (const reference of screenshotReferences(report)) {
    const relative = relativeImagePath(reference);
    if (relative && Object.hasOwn(images, relative)) continue;
    const data = embedImage(directory, relative);
    if (data) images[relative] = data;
    else missingImages++;
  }

  const template = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'dashboard.css'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, 'dashboard.js'), 'utf8');
  if (/<\/style/i.test(css) || /<\/script/i.test(js)) throw new Error('Visningens kildefiler kan ikke indlejres.');
  const styleTag = '<link rel="stylesheet" href="./dashboard.css">';
  const scriptTag = '<script src="./dashboard.js" defer></script>';
  if (!template.includes(styleTag) || !template.includes(scriptTag)) throw new Error('Visningens HTML-skabelon er ændret.');
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'";
  const embeddedData = [
    '<script type="application/json" id="embedded-report">' + htmlSafeJSON(report) + '</script>',
    '<script type="application/json" id="embedded-images">' + htmlSafeJSON(images) + '</script>',
    '<script>' + js + '</script>',
  ].join('\n');
  const html = template
    .replace(styleTag, () => '<meta http-equiv="Content-Security-Policy" content="' + policy + '">\n  <style>' + css + '</style>')
    .replace(scriptTag, '')
    .replace('</body>', () => embeddedData + '\n</body>');
  fs.writeFileSync(outputFile, html, { encoding: 'utf8', flag: 'wx' });
  console.log('Skrev ' + path.resolve(outputFile) + ' med ' + Object.keys(images).length + ' indlejrede skærmbilleder.');
  if (missingImages > 0) console.warn('Skærmbilleder sprunget over: ' + missingImages);
}

const [reportFile, outputFile, ...extra] = process.argv.slice(2);
try {
  if (!reportFile || !outputFile || extra.length) throw new Error('Brug: node export-offline.cjs <report.json> <rapport.html>');
  exportOffline(reportFile, outputFile);
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Outputfilen findes allerede. Vælg et nyt filnavn.' : error.message);
  process.exitCode = 1;
}
