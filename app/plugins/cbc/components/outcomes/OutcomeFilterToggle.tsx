// app/plugins/cbc/components/outcomes/OutcomeFilterToggle.tsx
import type { OutcomeFilter } from '@/app/plugins/cbc/hooks/useSessionOutcomes';

interface Props {
    filter: OutcomeFilter;
    onChange: (f: OutcomeFilter) => void;
    total: number;
    needsEvidence: number;
    covered: number;
}

export function OutcomeFilterToggle({ filter, onChange, total, needsEvidence, covered }: Props) {
    const tabs: { key: OutcomeFilter; label: string; count: number }[] = [
        { key: 'all', label: 'All', count: total },
        { key: 'needs_evidence', label: 'No observation records', count: needsEvidence },
        { key: 'covered', label: 'Taught', count: covered },
    ];

    return (
        <div className="flex gap-2 flex-wrap">
            {tabs.map(tab => (
                <button
                    key={tab.key}
                    aria-pressed={filter === tab.key}
                    onClick={() => onChange(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === tab.key
                        ? 'bg-blue-600 text-white'
                        : 'theme-surface-muted theme-muted theme-hover-surface'
                        }`}
                >
                    {tab.label} ({tab.count})
                </button>
            ))}
        </div>
    );
}
