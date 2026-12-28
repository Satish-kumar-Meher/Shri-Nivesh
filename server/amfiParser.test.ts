import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  normalizeMfapiNavSeries,
  parseAmfiNavAllText,
  parseToIsoDate,
} from './amfiParser';

const SAMPLE_AMFI = `Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date

Open Ended Schemes(Equity Scheme - Flexi Cap Fund)

PPFAS Mutual Fund
122639;INF879O01027;-;Parag Parikh Flexi Cap Fund;Direct Plan;Growth Option;96.8123;11-Dec-2026
122640;INF879O01019;-;Parag Parikh Flexi Cap Fund;Regular Plan;Growth Option;88.4500;11-Dec-2026
BADROW;bad

Open Ended Schemes(Debt Scheme - Liquid Fund)

PPFAS Mutual Fund
143260;INF879O01068;-;Parag Parikh Liquid Fund;Regular Plan;Growth;N.A.;11-Dec-2026
`;

test('parseToIsoDate handles DD-MM-YYYY, DD-MMM-YYYY, and ISO strictly', () => {
  assert.equal(parseToIsoDate('10-12-2026'), '2026-12-10');
  assert.equal(parseToIsoDate('11-Dec-2026'), '2026-12-11');
  assert.equal(parseToIsoDate('2026-12-09'), '2026-12-09');
  assert.equal(parseToIsoDate('31-02-2026'), null);
  assert.equal(parseToIsoDate('not-a-date'), null);
});

test('parseAmfiNavAllText parses official 8-column rows, categories, AMCs, and N.A. NAVs', () => {
  const result = parseAmfiNavAllText(SAMPLE_AMFI);
  assert.equal(result.schemes.length, 3);
  assert.equal(result.droppedRows, 1);
  assert.equal(result.latestDate, '2026-12-11');

  const ppfas = result.schemes[0];
  assert.equal(ppfas.schemeCode, '122639');
  assert.equal(ppfas.fundHouse, 'PPFAS Mutual Fund');
  assert.equal(ppfas.assetClass, 'Equity');
  assert.equal(ppfas.subCategory, 'Flexi Cap Fund');
  assert.equal(ppfas.plan, 'Direct');
  assert.equal(ppfas.option, 'Growth');
  assert.equal(ppfas.isinGrowth, 'INF879O01027');
  assert.equal(ppfas.latestNav, 96.8123);
  assert.equal(ppfas.latestNavDate, '2026-12-11');

  const liquid = result.schemes[2];
  assert.equal(liquid.assetClass, 'Debt');
  assert.equal(liquid.latestNav, null);
});

test('normalizeMfapiNavSeries sorts ascending, deduplicates, and drops invalid rows', () => {
  const raw = [
    { date: '10-12-2026', nav: '96.55250' },
    { date: '08-12-2026', nav: '97.05140' },
    { date: '09-12-2026', nav: 'N.A.' },
    { date: '10-12-2026', nav: '96.50000' },
    { date: '07-12-2026', nav: '-2.5' },
  ];

  const { points, droppedRows } = normalizeMfapiNavSeries(raw);
  assert.equal(points.length, 2);
  assert.equal(droppedRows, 2);
  assert.deepEqual(points[0], { date: '2026-12-08', nav: 97.0514 });
  assert.deepEqual(points[1], { date: '2026-12-10', nav: 96.5525 });
});
