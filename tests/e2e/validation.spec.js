// ============================================================================
// Tests af selve HTML-rapporten. Kun browserens kopi får en kortere testkø
// eller en bevidst fejl. Spillets filer og modelindstillinger berøres ikke.
// ============================================================================
const { test, expect } = require('@playwright/test');

// Brug afsnittenes egne funktioner, men vent med starten, så en fejl kan indføres
// før forsøget. Det er afgørende, at testen ser den samme kode som en læser.
async function loadChecks(page) {
    await page.route('**/tests/model-validation.html', async route => {
        const response = await route.fetch();
        const html = await response.text();
        const paused = html.replace(/^runTestQueue\(\);\s*$/m, '');
        expect(paused).not.toBe(html);
        await route.fulfill({ response, body: paused });
    });
    await page.goto('/tests/model-validation.html');
    expect(await page.evaluate(() => testQueue.length)).toBe(51);
}

test('klokkeslæt, samtidige hændelser og sidste delinterval bevares', async ({ page }) => {
    await loadChecks(page);
    const result = await page.evaluate(async () => {
        const start = 14 * 60;
        const sim = createSim(DEFAULT_PROFILE);
        await advanceTo(sim, start);
        clampBG(sim, 6);
        const initial = [sim.totalSimMinutes, sim.trueBG];
        const series = await collectBG(sim, 12, 5);

        // Gør rækkefølgen direkte observerbar. Det kunstige spring ved minut 5
        // skal først være med i målingen ved minut 10.
        const events = [];
        const clock = {
            totalSimMinutes: start, trueBG: 6, ketoneLevel: 0.1,
            update(dt) { this.totalSimMinutes += dt; },
            addFood() { events.push(['food', this.totalSimMinutes]); this.trueBG++; },
            addFastInsulin() { events.push(['bolus', this.totalSimMinutes]); },
            addLongInsulin() { events.push(['basal', this.totalSimMinutes]); }
        };
        const measures = await runSchedule(clock, [
            { time: start + 5, food: [10, 0, 0] },
            { time: start + 7, insulin: 2 },
            { time: start + 7, basal: 1 }
        ], 12, 5);
        const invalid = [];
        for (const probe of [
            () => runSchedule(clock, [{ time: clock.totalSimMinutes + 12, basal: 1 }], 12),
            () => collectBG({ ...clock, update() {} }, 1, 1),
            () => collectBG({ ...clock, trueBG: NaN }, 0, 1),
            () => maxEffectVsControl([{ time: 0, bg: 1 }], [{ time: 1, bg: 2 }]),
            () => maxEffectVsControl([{ time: 0, bg: Infinity }], [{ time: 0, bg: 2 }]),
            () => bhbAt(measures.ketoneData, start + 7),
            () => meanKetoneLevel([{ time: 0, bg: 1 }, { time: 0, bg: 2 }])
        ]) {
            try { await probe(); invalid.push(false); } catch { invalid.push(true); }
        }
        // Første trapez har areal 1 og det næste 6. Et simpelt
        // gennemsnit af de tre målinger giver et andet svar.
        const weighted = meanKetoneLevel([
            { time: 0, bg: 0 }, { time: 1, bg: 2 }, { time: 4, bg: 2 }
        ]);
        return { initial, times: series.map(row => row.time), events, measures, invalid, weighted };
    });
    expect(result.initial[0]).toBe(840);
    expect(result.initial[1]).toBeCloseTo(6, 8);
    expect(result.events).toEqual([['food', 845], ['bolus', 847], ['basal', 847]]);
    expect(result.times).toEqual([840, 845, 850, 852]);
    expect(result.measures.bgData.map(row => row.time)).toEqual(result.times);
    expect(result.measures.ketoneData.map(row => row.time)).toEqual(result.times);
    expect(result.measures.bgData.map(row => row.bg)).toEqual([6, 6, 7, 7]);
    expect(result.invalid).toEqual(Array(7).fill(true));
    expect(result.weighted).toBe(1.75);
});

test('manglende mad, bolus eller variation kan ikke give grønne konklusioner', async ({ page }) => {
    await loadChecks(page);
    const results = await page.evaluate(async () => {
        // Ændr kun én mekanisme pr. forsøg. Gendan den også efter en undtagelse.
        const faults = {
            'A.6': ['addFastInsulin', () => {}],
            'B.2': ['addFastInsulin', () => {}],
            'C.1': ['addFood', () => {}],
            'J.1': ['addFastInsulin', function (units) {
                giveInsulin.call(this, units);
                const bolus = this.activeFastInsulin.at(-1);
                bolus.tauFactor = 1;
                bolus.tauI = 55;
            }],
            'J.2': ['addFood', () => {}],
            'J.3': ['addFood', () => {}]
        };
        const giveInsulin = Simulator.prototype.addFastInsulin;
        const selected = testQueue.filter(test => faults[test.displayNum]);
        testQueue.splice(0, testQueue.length, ...selected);
        for (const entry of testQueue) {
            const [method, fault] = faults[entry.displayNum];
            const originalTest = entry.testFn;
            entry.testFn = async (...args) => {
                const original = Simulator.prototype[method];
                Simulator.prototype[method] = fault;
                try { await originalTest(...args); }
                finally { Simulator.prototype[method] = original; }
            };
        }
        await runTestQueue();
        return window.modelValidation.sections.map(({ displayNum, assessment, error }) =>
            ({ displayNum, assessment, error }));
    });
    expect(results.map(x => x.displayNum)).toEqual(['A.6', 'B.2', 'C.1', 'J.1', 'J.2', 'J.3']);
    for (const { displayNum, assessment, error } of results) {
        // C.1 stopper ved selve indtaget, før en kurve kan beregnes.
        if (displayNum === 'C.1') {
            expect(error).toContain('Meal delivery failed. Expected 10/0/0');
            expect(assessment).toBe('not-assessed');
            continue;
        }
        expect(error, displayNum).toBeNull();
        expect(assessment, displayNum).toBe('failed-checks');
    }
    await expect(page.locator('#status a[data-state="failed-checks"]')).toHaveCount(5);
    await expect(page.locator('#status a[data-state="not-assessed"]')).toHaveCount(1);
});

test('ugyldig måling fjerner et tidligere grønt svar og standser ikke næste afsnit', async ({ page }) => {
    await loadChecks(page);
    const summary = await page.evaluate(async () => {
        testQueue.splice(2);
        testQueue[0].testFn = (_, result, conclusion) => {
            result.textContent = 'NaN mmol/L';
            conclusion.innerHTML = '<p class="pass">OK</p>';
        };
        await runTestQueue();
        return window.modelValidation.summary;
    });
    expect(summary).toMatchObject({ total: 2, errors: 1, failed: 0 });
    await expect(page.locator('#conclusion-1 .pass')).toHaveCount(0);
    await expect(page.locator('#conclusion-2 .pass').first()).toBeVisible();
    await expect(page.locator('#status a[data-state="not-assessed"]')).toHaveCount(1);
    await page.locator('#status a').first().click();
    await expect(page.locator('#results .test-section:target')).toHaveAttribute('data-section-number', '1');
});

test('registreret dosis uden glukosevirkning giver fejl, også når de sene kurver krydser', async ({ page }) => {
    await loadChecks(page);
    const outcome = await page.evaluate(async () => {
        const section = testQueue.find(entry => entry.displayNum === 'C.7');
        testQueue.splice(0, testQueue.length, section);
        const withInsulin = observeMealInput;
        // Bevar regnskabet for dosis og alle måltider, men lever kurven
        // uden insulin. Den sene rækkefølge alene giver kun en advarsel.
        observeMealInput = async (meal, dose, hours) => ({
            ...await withInsulin(meal, 0, hours), dose
        });
        await runTestQueue();
        return window.modelValidation.sections[0];
    });
    expect(outcome).toMatchObject({
        displayNum: 'C.7', execution: 'completed', assessment: 'failed-checks', failedChecks: 1
    });
    expect(outcome.warnings).toBeGreaterThan(0);
});
