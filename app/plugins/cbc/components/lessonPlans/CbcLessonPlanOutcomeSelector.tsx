'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '@/app/components/ui/Card';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Select } from '@/app/components/ui/Select';
import { useCbcLessonPlanOutcomes } from '@/app/plugins/cbc/hooks/useCbcLessonPlanOutcomes';
import type { PlannedOutcome } from '@/app/core/types/lessonPlans';
import type { LessonPlanOutcomeSelectorProps } from '@/app/core/types/lessonPlanCurriculum';
import type { CbcLessonPlanOutcomeOption } from '@/app/plugins/cbc/types/cbc';

function snapshot(outcome: CbcLessonPlanOutcomeOption): PlannedOutcome {
    return {
        plugin: 'cbc', outcome_id: outcome.outcome_id, code: outcome.code, text: outcome.text,
        strand: outcome.strand.name, sub_strand: outcome.sub_strand.name,
        strand_id: outcome.strand.id, sub_strand_id: outcome.sub_strand.id,
        subject_profile_id: outcome.subject_profile.id,
    };
}

export function CbcLessonPlanOutcomeSelector({
    cohortSubjectId, value, onChange, context, entryConstraint,
}: LessonPlanOutcomeSelectorProps) {
    const { data: catalogue = [], isLoading, error, refetch } = useCbcLessonPlanOutcomes(cohortSubjectId);
    const outcomes = useMemo(() => entryConstraint ? catalogue.filter((item) => entryConstraint.outcomes.some((allowed) => allowed.plugin === 'cbc' && allowed.outcome_id === item.outcome_id && allowed.subject_profile_id === item.subject_profile.id && allowed.strand_id === item.strand.id && allowed.sub_strand_id === item.sub_strand.id)) : catalogue, [catalogue, entryConstraint]);
    const [strandId, setStrandId] = useState<number | ''>('');
    const [subStrandId, setSubStrandId] = useState<number | ''>('');
    const [sourceProfileId, setSourceProfileId] = useState<number | null>(null);
    const profiles = useMemo(() => Array.from(new Map(outcomes.map((item) => [item.subject_profile.id, item.subject_profile])).values()), [outcomes]);
    const activeProfileId = sourceProfileId ?? value[0]?.subject_profile_id ?? context.operational_subject_profile_ids?.[0] ?? outcomes.find((item) => item.is_operational_source)?.subject_profile.id ?? profiles[0]?.id;
    const sourceOutcomes = useMemo(() => outcomes.filter((item) => item.subject_profile.id === activeProfileId), [outcomes, activeProfileId]);
    const strands = useMemo(() => Array.from(new Map(sourceOutcomes.map((item) => [
        item.strand.id, { id: item.strand.id, name: item.strand.name },
    ])).values()), [sourceOutcomes]);
    const subStrands = useMemo(() => Array.from(new Map(sourceOutcomes
        .filter((item) => item.strand.id === strandId)
        .map((item) => [item.sub_strand.id, { id: item.sub_strand.id, name: item.sub_strand.name }])
    ).values()), [sourceOutcomes, strandId]);

    useEffect(() => {
        const first = value[0];
        if (first?.strand_id && first?.sub_strand_id) {
            setSourceProfileId(first.subject_profile_id ?? null);
            setStrandId(first.strand_id);
            setSubStrandId(first.sub_strand_id);
        }
    }, [value]);
    const previousCohortSubjectId = useRef(cohortSubjectId);
    useEffect(() => {
        if (previousCohortSubjectId.current === cohortSubjectId) return;
        previousCohortSubjectId.current = cohortSubjectId;
        if (entryConstraint) return;
        setSourceProfileId(null);
        setStrandId('');
        setSubStrandId('');
        if (!entryConstraint) onChange([]);
    }, [cohortSubjectId, onChange, entryConstraint]);

    const [selectionNotice, setSelectionNotice] = useState(false);
    useEffect(() => {
        if (entryConstraint || isLoading || error) return;
        const ids = new Set(outcomes.map((item) => item.outcome_id));
        const valid = value.filter((item) => ids.has(item.outcome_id));
        if (valid.length !== value.length) {
            setSelectionNotice(true);
            onChange(valid);
        }
    }, [entryConstraint, isLoading, error, outcomes, value, onChange]);

    const fixedScope = entryConstraint && entryConstraint.outcomes.length > 0 && entryConstraint.outcomes.every((item) => item.subject_profile_id === entryConstraint.outcomes[0].subject_profile_id && item.strand_id === entryConstraint.outcomes[0].strand_id && item.sub_strand_id === entryConstraint.outcomes[0].sub_strand_id);
    if (fixedScope) return <Card><h2 className="font-semibold">Curriculum scope</h2><p>Fixed by this scheme entry</p><p>{entryConstraint.outcomes[0].strand} ? {entryConstraint.outcomes[0].sub_strand}</p><p>Content source: {catalogue.find((item) => item.subject_profile.id === entryConstraint.outcomes[0].subject_profile_id)?.subject_profile.level ?? 'Scheme content'}</p></Card>;
    if (isLoading) return <LoadingSpinner message="Loading curriculum scope..." fullScreen={false} />;
    if (error) return <Card><p className="text-sm text-red-700">Curriculum scope could not be loaded.</p><button type="button" onClick={() => void refetch()}>Retry</button></Card>;
    if (!profiles.length) return <Card><p>No curriculum content is available for this subject. Catalogue content or workspace visibility needs review.</p>{context.content_source_notices?.map((notice) => <p key={notice} className="text-sm theme-muted">{notice}</p>)}</Card>;
    return (
        <Card>
            <div className="space-y-4">
                {selectionNotice ? <p role="status">Some saved content selections are no longer available. Review the curriculum scope before preparing your lesson.</p> : null}
                <div>
                    <h2 className="font-semibold theme-text">Curriculum scope</h2>
                    <p className="mt-1 text-sm theme-muted">
                        Choose the strand and sub-strand. Curriculum alignment is resolved in the background; you do not need to select individual outcomes.
                    </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    {profiles.length === 1 ? <div><p className="text-sm theme-muted">Content source</p><p>{profiles[0].name} · {profiles[0].level}</p><p className="text-sm theme-muted">Current-grade content is the default. Verified earlier-grade content is optional when available.</p></div> : <Select label="Content source" value={activeProfileId ?? ''} options={profiles.map((profile) => ({
                        value: profile.id ?? '', label: `${profile.name} · ${profile.level ?? ''}${profile.id !== null && context.operational_subject_profile_ids?.includes(profile.id) ? ' — Current-grade content' : ' — Earlier-grade content'}`,
                    }))} onChange={(event) => {
                        const profile = Number(event.target.value);
                        if (entryConstraint) {
                            const first = outcomes.find((item) => item.subject_profile.id === profile);
                            onChange(outcomes.filter((item) => item.subject_profile.id === profile && item.strand.id === first?.strand.id && item.sub_strand.id === first?.sub_strand.id).map(snapshot));
                        } else { setSourceProfileId(profile); setStrandId(''); setSubStrandId(''); onChange([]); }
                    }} />}
                    <Select label="Strand" value={strandId} options={[
                        ...(!entryConstraint ? [{ value: '', label: 'Choose a strand' }] : []),
                        ...strands.map((item) => ({ value: item.id, label: item.name })),
                    ]} onChange={(event) => {
                        const strand = Number(event.target.value);
                        if (entryConstraint) {
                            const first = sourceOutcomes.find((item) => item.strand.id === strand);
                            onChange(sourceOutcomes.filter((item) => item.strand.id === strand && item.sub_strand.id === first?.sub_strand.id).map(snapshot));
                        } else { setStrandId(strand || ''); setSubStrandId(''); onChange([]); }
                    }} />
                    <Select label="Sub-strand" value={subStrandId} disabled={strandId === ''} options={[
                        ...(!entryConstraint ? [{ value: '', label: strandId === '' ? 'Choose a strand first' : 'Choose a sub-strand' }] : []),
                        ...subStrands.map((item) => ({ value: item.id, label: item.name })),
                    ]} onChange={(event) => {
                        const selected = Number(event.target.value) || '';
                        setSubStrandId(selected);
                        onChange(selected === '' ? [] : sourceOutcomes
                            .filter((item) => item.strand.id === strandId && item.sub_strand.id === selected)
                            .map(snapshot));
                    }} />
                </div>
                {context.content_source_notices?.map((notice) => <p key={notice} className="text-sm theme-muted">{notice}</p>)}
            </div>
        </Card>
    );
}
