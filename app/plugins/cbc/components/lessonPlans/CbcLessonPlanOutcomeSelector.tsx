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
    cohortSubjectId, value, onChange, context,
}: LessonPlanOutcomeSelectorProps) {
    const { data: outcomes = [], isLoading, error, refetch } = useCbcLessonPlanOutcomes(cohortSubjectId);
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
            setStrandId(first.strand_id);
            setSubStrandId(first.sub_strand_id);
        }
    }, [value]);
    const previousCohortSubjectId = useRef(cohortSubjectId);
    useEffect(() => {
        if (previousCohortSubjectId.current === cohortSubjectId) return;
        previousCohortSubjectId.current = cohortSubjectId;
        setSourceProfileId(null);
        setStrandId('');
        setSubStrandId('');
        onChange([]);
    }, [cohortSubjectId, onChange]);

    const [selectionNotice, setSelectionNotice] = useState(false);
    useEffect(() => {
        if (isLoading || error) return;
        const ids = new Set(outcomes.map((item) => item.outcome_id));
        const valid = value.filter((item) => ids.has(item.outcome_id));
        if (valid.length !== value.length) {
            setSelectionNotice(true);
            onChange(valid);
        }
    }, [isLoading, error, outcomes, value, onChange]);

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
                        setSourceProfileId(Number(event.target.value)); setStrandId(''); setSubStrandId(''); onChange([]);
                    }} />}
                    <Select label="Strand" value={strandId} options={[
                        { value: '', label: 'Choose a strand' },
                        ...strands.map((item) => ({ value: item.id, label: item.name })),
                    ]} onChange={(event) => { setStrandId(Number(event.target.value) || ''); setSubStrandId(''); onChange([]); }} />
                    <Select label="Sub-strand" value={subStrandId} disabled={strandId === ''} options={[
                        { value: '', label: strandId === '' ? 'Choose a strand first' : 'Choose a sub-strand' },
                        ...subStrands.map((item) => ({ value: item.id, label: item.name })),
                    ]} onChange={(event) => {
                        const selected = Number(event.target.value) || '';
                        setSubStrandId(selected);
                        onChange(selected === '' ? [] : outcomes
                            .filter((item) => item.strand.id === strandId && item.sub_strand.id === selected)
                            .map(snapshot));
                    }} />
                </div>
                {context.content_source_notices?.map((notice) => <p key={notice} className="text-sm theme-muted">{notice}</p>)}
            </div>
        </Card>
    );
}
