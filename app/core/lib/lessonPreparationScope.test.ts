import { expect, it } from 'vitest';
import { entrySelectionIsValid, initialEntrySelection } from './lessonPreparationScope';
const allowed = [571, 572, 573, 574].map((outcome_id) => ({ plugin: 'cbc', outcome_id, code: '', text: '', subject_profile_id: 8, strand_id: 31, sub_strand_id: 105, strand: 'Computer Networking', sub_strand: 'Network Topologies' }));
it('retains the exact allowed subset and its content profile', () => {
    const selected = [allowed[1], allowed[3]];
    expect(entrySelectionIsValid(selected, allowed)).toBe(true);
    expect(initialEntrySelection(allowed)).toEqual(allowed);
    expect(selected.map((item) => item.outcome_id)).toEqual([572, 574]);
});
it('rejects unrelated later-grade scope and restores authorized source', () => {
    expect(entrySelectionIsValid([{ ...allowed[0], strand_id: 178, sub_strand_id: 822 }], allowed)).toBe(false);
    expect(initialEntrySelection(allowed)[0].subject_profile_id).toBe(8);
});
it('rejects plugin collisions, unknown identities, and stale scheme revisions', () => {
    expect(entrySelectionIsValid([{ ...allowed[0], plugin: 'other' }], allowed)).toBe(false);
    expect(entrySelectionIsValid([{ ...allowed[0], outcome_id: 999 }], allowed)).toBe(false);
    expect(entrySelectionIsValid([allowed[0]], allowed.slice(1))).toBe(false);
    expect(entrySelectionIsValid([], allowed)).toBe(false);
});
it('initializes only one permitted scope when an entry has several', () => {
    expect(initialEntrySelection([...allowed, { ...allowed[0], outcome_id: 999, sub_strand_id: 106 }])).toEqual(allowed);
});
