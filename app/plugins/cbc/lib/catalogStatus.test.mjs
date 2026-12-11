import assert from 'node:assert/strict';
import { test } from 'vitest';
import * as subject from './catalogStatus';

async function loadCatalogStatusModule() { return subject; }

test('modal status helper never resolves all registered for 0/0 sub-strands', async () => {
    const { resolveCBCCatalogBadge } = await loadCatalogStatusModule();

    assert.equal(
        resolveCBCCatalogBadge({
            registration_status: 'FULLY_REGISTERED',
            content_status: 'CATALOGUE_ONLY',
            any_registered: false,
            all_registered: false,
            total_sub_strands_count: 0,
        }),
        null,
    );
});

test('modal status helper renders catalogue-only badge for catalogue-only levels', async () => {
    const { resolveCBCCatalogBadge } = await loadCatalogStatusModule();

    assert.deepEqual(
        resolveCBCCatalogBadge({
            registration_status: 'CATALOGUE_ONLY',
            content_status: 'CATALOGUE_ONLY',
            any_registered: false,
            all_registered: false,
            total_sub_strands_count: 0,
        }),
        {
            kind: 'CATALOGUE_ONLY',
            label: 'Catalogue only',
            className:
                'text-xs text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full',
        },
    );
});

test('modal status helper renders all registered only for real fully-registered content', async () => {
    const { resolveCBCCatalogBadge } = await loadCatalogStatusModule();

    assert.deepEqual(
        resolveCBCCatalogBadge({
            registration_status: 'FULLY_REGISTERED',
            content_status: 'CONTENT_READY',
            any_registered: true,
            all_registered: true,
            total_sub_strands_count: 2,
        }),
        {
            kind: 'FULLY_REGISTERED',
            label: 'All registered',
            className:
                'text-xs text-green-600 bg-green-50 border border-green-200 px-1.5 py-0.5 rounded-full',
        },
    );
});
