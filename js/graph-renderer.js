// =============================================================================
// GRAPH-RENDERER.JS — Shared BG-graph rendering + zone/trend classification
// =============================================================================
//
// Phase-0 extraction for the mobile version (see mobile/MOBILE-DESIGN.md §2.2).
// This file is the single-source home for graph code that BOTH the desktop shell
// (js/ui.js) and the upcoming mobile shell reuse, so the renderer is not
// duplicated. It loads BEFORE js/ui.js in index.html.
//
// First step (this commit): the pure BG-zone classifier and the CGM trend
// mapping move here out of ui.js. The large drawGraph() renderer and its
// drawing helpers (updateYAxisScale, drawSymptomOverlay, renderFloatingLabels,
// the icon/image caches, …) migrate here in a following step.
//
// NOTE on scope: these are plain top-level declarations in a classic <script>.
// All of the game's scripts share one global lexical environment, so ui.js and
// editor.js (both loaded after this file) reference BG_ZONES / getBGZone /
// cgmTrendForRate directly, exactly as when they lived in ui.js.
// =============================================================================

// BG zone boundaries. < HYPO or > HYPER = danger; > TARGET_HIGH = elevated; else target.
const BG_ZONES = Object.freeze({ HYPO: 4.0, TARGET_HIGH: 10.0, HYPER: 14.0 });

// Classify a BG value (mmol/L) into a zone name used for the CSS classes
// (bg-<zone> / glow-<zone>) and the graph point colours. The zone gradient adds
// its own soft transition band around these same hard boundaries.
function getBGZone(bg) {
    if (bg < BG_ZONES.HYPO || bg > BG_ZONES.HYPER) return 'danger';
    if (bg > BG_ZONES.TARGET_HIGH) return 'elevated';
    return 'target';
}

// CGM trend arrow by rate of change (mmol/L per minute) — clinical CGM standard.
// Ordered fastest-rise → fastest-fall; pick the first level whose threshold the
// rate strictly exceeds. Strict ">" reproduces the original if/else chain exactly
// at the boundaries; the -Infinity sentinel guarantees a match for any finite rate.
const CGM_TREND_LEVELS = [
    { min:  0.10, arrow: '↑', color: 'var(--red)' },     // ↑ rising fast
    { min:  0.05, arrow: '↑', color: 'var(--orange)' },  // ↑ rising
    { min:  0.02, arrow: '↗', color: 'var(--orange)' },  // ↗ rising slowly
    { min: -0.02, arrow: '→', color: 'var(--green)' },   // → stable
    { min: -0.05, arrow: '↘', color: 'var(--orange)' },  // ↘ falling slowly
    { min: -0.10, arrow: '↓', color: 'var(--orange)' },  // ↓ falling
    { min: -Infinity, arrow: '↓', color: 'var(--red)' }, // ↓ falling fast
];

/**
 * drawCurrentTimeMarker - tegn grafens fælles markør for det aktuelle tidspunkt.
 *
 * Både det levende spil og Hvad Nu Hvis bruger de samme mintgrønne trekanter
 * og den samme bløde, ubrudte glød. På den måde betyder markøren altid
 * "forløbet er nået hertil", uanset hvilken visning spilleren står i.
 */
function drawCurrentTimeMarker(context, markerX, padding, graphHeight) {
    context.save();
    const triangleHeight = 10;
    const triangleHalfWidth = 8;
    const mintRed = 134;
    const mintGreen = 239;
    const mintBlue = 172;
    const triangleAlpha = 0.45;

    // Øverste trekant peger ned mod grafen.
    context.beginPath();
    context.moveTo(markerX - triangleHalfWidth, padding.top);
    context.lineTo(markerX + triangleHalfWidth, padding.top);
    context.lineTo(markerX, padding.top + triangleHeight);
    context.closePath();
    context.fillStyle = `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, ${triangleAlpha})`;
    context.fill();

    // Nederste trekant peger op mod grafen.
    context.beginPath();
    context.moveTo(markerX - triangleHalfWidth, padding.top + graphHeight);
    context.lineTo(markerX + triangleHalfWidth, padding.top + graphHeight);
    context.lineTo(markerX, padding.top + graphHeight - triangleHeight);
    context.closePath();
    context.fillStyle = `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, ${triangleAlpha})`;
    context.fill();

    // En ubrudt linje med lodret fade forbinder de to trekantspidser.
    const lineAlpha = 0.16;
    const lineGradient = context.createLinearGradient(
        0, padding.top + triangleHeight, 0, padding.top + graphHeight - triangleHeight
    );
    lineGradient.addColorStop(0, `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, 0)`);
    lineGradient.addColorStop(0.12, `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, ${lineAlpha})`);
    lineGradient.addColorStop(0.50, `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, ${lineAlpha})`);
    lineGradient.addColorStop(0.88, `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, ${lineAlpha})`);
    lineGradient.addColorStop(1, `rgba(${mintRed}, ${mintGreen}, ${mintBlue}, 0)`);
    context.setLineDash([]);
    context.strokeStyle = lineGradient;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(markerX, padding.top + triangleHeight);
    context.lineTo(markerX, padding.top + graphHeight - triangleHeight);
    context.stroke();
    context.restore();
}
function cgmTrendForRate(rate) {
    return CGM_TREND_LEVELS.find(l => rate > l.min);
}

// =============================================================================
// POINTDREVET FARVEGRADIENT — Fælles baggrundsfarve til desktop og mobil
// =============================================================================
//
// Bruger den eksisterende pastelpalet (varm pink, mint, amber, lys fersken),
// men lader farveovergangen blive drevet direkte af calculateBGPointRate(bg).
// På den måde følger grafens visuelle ro og varme præcis den samme kurve som
// pointoptjeningen: klar mint i top-vinduet 5,5–6,5 mmol/L, stejl men blød
// overgang ned til varm pink ved 4,0 mmol/L og blød overgang op mod 10–14 mmol/L.
function _lerpRgba(c1, c2, t) {
    const k = Math.max(0, Math.min(1, t));
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * k);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * k);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
    const a = c1[3] + (c2[3] - c1[3]) * k;
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

function pointRateToZoneRgba(bg) {
    const pink    = [255, 150, 170, 0.12]; // Hypo (<= 3,85) — konstant grund-alpha
    const mintLow = [134, 239, 172, 0.12]; // Normal mint lige over 4,0 (ingen mørk stribe)
    const mint    = [134, 239, 172, 0.25]; // Top-vindue (5,5–6,5)
    const mintAmb = [215, 231, 148, 0.11]; // Øvre målkant (10,0)
    const amber   = [253, 224, 130, 0.11]; // Forhøjet midte (10–14)
    const peach   = [255, 180, 170, 0.09]; // Hyper (>= 14,0)

    if (!Number.isFinite(bg) || bg <= 3.85) return _lerpRgba(pink, pink, 0);
    if (bg >= 14.0) return _lerpRgba(peach, peach, 0);

    // Smal, blød krydsning hen over 4,0-grænsen, så pink aldrig bløder op i
    // 4,2–5,0 mmol/L-området (som skal opleves rent grønt).
    if (bg < 4.15) {
        const k = (bg - 3.85) / 0.30;
        return _lerpRgba(pink, mintLow, k);
    }

    // Fallback hvis calculateBGPointRate mod forventning ikke er indlæst endnu.
    const rate = (typeof calculateBGPointRate === 'function')
        ? calculateBGPointRate(bg)
        : (bg >= 5.5 && bg <= 6.5 ? 2.0 : (bg <= 10.0 ? 1.0 : 0.5));

    if (bg >= 5.5 && bg <= 6.5) return _lerpRgba(mint, mint, 0);

    if (bg < 5.5) {
        // Ren mintgrøn fra 4,15 til 5,5, hvor intensiteten følger pointraten (0..2 -> 0..1)
        const t = Math.max(0, Math.min(1, rate / 2.0));
        return _lerpRgba(mintLow, mint, t);
    }

    if (bg <= 10.0) {
        // Blød overgang fra klar mint (rate = 2,0) mod mint-amber ved 10,0 (rate = 1,0)
        const t = Math.max(0, Math.min(1, 2.0 - rate));
        return _lerpRgba(mint, mintAmb, t);
    }

    // Forhøjet område (10,0–14,0): kvadratisk fald fra rate 1,0 til 0,0
    const t = Math.max(0, Math.min(1, 1.0 - rate));
    if (t <= 0.35) return _lerpRgba(mintAmb, amber, t / 0.35);
    return _lerpRgba(amber, peach, (t - 0.35) / 0.65);
}

function buildPointZoneGradient(context, topY, graphHeight, yAxisMin, yAxisMax) {
    const grad = context.createLinearGradient(0, topY, 0, topY + graphHeight);
    const range = yAxisMax - yAxisMin;
    if (!Number.isFinite(range) || range <= 0) {
        grad.addColorStop(0, pointRateToZoneRgba(14.0));
        grad.addColorStop(1, pointRateToZoneRgba(3.85));
        return grad;
    }

    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const bgToStop = (bg) => clamp01(1.0 - ((bg - yAxisMin) / range));

    // Saml BG-prøvepunkter i strengt faldende orden (top → bund = stop 0 → 1)
    // med tættere punkter omkring 4,0-grænsen for en ren og smal overgang.
    const pointSet = new Set([yAxisMax, yAxisMin]);
    const startBg = Math.min(yAxisMax, 14.5);
    const endBg = Math.max(yAxisMin, 3.5);
    for (let bg = Math.floor(startBg * 4) / 4; bg > endBg; bg -= 0.25) {
        if (bg < yAxisMax && bg > yAxisMin) pointSet.add(Number(bg.toFixed(2)));
    }
    for (const bg of [4.15, 4.05, 4.0, 3.95, 3.85]) {
        if (bg < yAxisMax && bg > yAxisMin) pointSet.add(bg);
    }
    const samples = Array.from(pointSet).sort((a, b) => b - a);

    let lastStop = -1;
    for (let i = 0; i < samples.length; i++) {
        const bg = samples[i];
        let stop = bgToStop(bg);
        if (i === 0) stop = 0;
        else if (i === samples.length - 1) stop = 1;
        if (stop <= lastStop) continue;
        grad.addColorStop(stop, pointRateToZoneRgba(bg));
        lastStop = stop;
    }
    if (lastStop < 1) {
        grad.addColorStop(1, pointRateToZoneRgba(yAxisMin));
    }
    return grad;
}

// Browser globals are shared via the classic-script global scope (above). The
// explicit window assignment mirrors the other js/ modules and lets code guard
// with `typeof getBGZone !== 'undefined'`.
if (typeof window !== 'undefined') {
    window.BG_ZONES = BG_ZONES;
    window.getBGZone = getBGZone;
    window.CGM_TREND_LEVELS = CGM_TREND_LEVELS;
    window.cgmTrendForRate = cgmTrendForRate;
    window.pointRateToZoneRgba = pointRateToZoneRgba;
    window.buildPointZoneGradient = buildPointZoneGradient;
}
