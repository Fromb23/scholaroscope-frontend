import type { ReactNode } from 'react';

export interface CohortRolloverConfigurationValue {
  pathwayId: string;
  trackId: string;
  combinationId: string;
}

export interface CohortRolloverConfigurationContext {
  curriculumType: string;
  destinationLevel: string;
  value: CohortRolloverConfigurationValue;
  disabled: boolean;
  onChange: (value: CohortRolloverConfigurationValue) => void;
}

export interface CohortRolloverConfigurationExtension {
  key: string;
  supports: (context: CohortRolloverConfigurationContext) => boolean;
  render: (context: CohortRolloverConfigurationContext) => ReactNode;
}

const extensions: CohortRolloverConfigurationExtension[] = [];

export function registerCohortRolloverConfiguration(
  extension: CohortRolloverConfigurationExtension,
): void {
  if (extensions.some((entry) => entry.key === extension.key)) return;
  extensions.push(extension);
}

export function renderCohortRolloverConfiguration(
  context: CohortRolloverConfigurationContext,
): ReactNode | null {
  return extensions.find((extension) => extension.supports(context))?.render(context) ?? null;
}
