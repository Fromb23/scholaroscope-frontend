import type { PlannedOutcome } from '@/app/core/types/lessonPlans';

export function entrySelectionIsValid(selected: PlannedOutcome[], allowed: PlannedOutcome[]): boolean {
    return Boolean(selected.length && selected.every((item) => allowed.some((candidate) =>
        candidate.plugin === item.plugin && candidate.outcome_id === item.outcome_id
        && candidate.subject_profile_id === item.subject_profile_id
        && candidate.strand_id === item.strand_id && candidate.sub_strand_id === item.sub_strand_id))
        && selected.every((item) => item.plugin === selected[0].plugin
            && item.subject_profile_id === selected[0].subject_profile_id
            && item.strand_id === selected[0].strand_id && item.sub_strand_id === selected[0].sub_strand_id));
}

export function initialEntrySelection(allowed: PlannedOutcome[]): PlannedOutcome[] {
    const first = allowed[0];
    return allowed.filter((item) => item.plugin === first?.plugin
        && item.subject_profile_id === first?.subject_profile_id
        && item.strand_id === first?.strand_id && item.sub_strand_id === first?.sub_strand_id);
}
