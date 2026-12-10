'use client';
import Link from 'next/link';
import { Card } from '@/app/components/ui/Card';
import { Badge } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';
import { ActionMenu } from '@/app/components/ui/ActionMenu';
import type { SchemeOfWork } from '@/app/core/types/schemes';
import { SchemeClassList } from './SchemeClassList';
function getStatusVariant(scheme: SchemeOfWork): 'success' | 'warning' | 'default' {
  if (scheme.is_historical) {
    return 'warning';
  }

  if (scheme.status === 'GENERATED') {
    return 'success';
  }

  return 'default';
}

export function SchemeCard({
  scheme,
  downloading,
  onDownloadDocx,
  onOpen,
  openLabel,
  returnTo = '/schemes',
}: {
  scheme: SchemeOfWork;
  downloading: boolean;
  onDownloadDocx: () => void;
  onOpen: () => void;
  openLabel?: string;
  returnTo?: string;
}) {
  const href = '/schemes/' + scheme.id + '?' + new URLSearchParams({ returnTo });
  return (
    <Card className="min-w-0 space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:justify-between">
        <div className="min-w-0 space-y-2">
          <h3 className="break-words text-lg font-semibold theme-text">
            {[scheme.subject_name, scheme.level_label].filter(Boolean).join(' \u00b7 ') ||
              scheme.title}
          </h3>
          <p className="text-sm theme-subtle">
            {[scheme.term_name, scheme.academic_year_name].filter(Boolean).join(' \u00b7 ') ||
              'Term not specified'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant={getStatusVariant(scheme)}>{scheme.status_display}</Badge>
            {scheme.is_historical ? <Badge variant="warning">Historical record</Badge> : null}
            <span className="text-sm theme-subtle">{scheme.entries_count} planned lessons</span>
            <span className="text-sm theme-subtle">
              {(scheme.applications ?? []).filter((item) => item.status === 'ACTIVE').length}{' '}
              classes
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button type="button" onClick={onOpen}>
            {openLabel ?? 'Open scheme'}
          </Button>
          {!scheme.is_historical && scheme.can_edit !== false ? (
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-lg border theme-border px-4 text-sm font-medium theme-text theme-hover-surface focus-visible:outline-2 focus-visible:outline-blue-500"
              href={href + '&share=1'}
            >
              Use with another class
            </Link>
          ) : null}
          <ActionMenu
            ariaLabel={'More actions for ' + (scheme.subject_name || scheme.title)}
            items={[
              {
                label: downloading ? 'Downloading Word document...' : 'Download Word document',
                onSelect: onDownloadDocx,
                disabled: downloading,
              },
              ...(scheme.cohort_subject
                ? [
                    {
                      label: 'Create independent copy',
                      href:
                        '/schemes/create?' +
                        new URLSearchParams({
                          cohort_subject: String(scheme.cohort_subject),
                          returnTo,
                        }),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </div>
      <SchemeClassList
        applications={scheme.applications ?? []}
        pathname={'/schemes/' + scheme.id}
        returnTo={returnTo}
      />
    </Card>
  );
}
