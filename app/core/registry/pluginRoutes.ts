import type { Session } from '@/app/core/types/session';
import type { ComponentType } from 'react';

const pluginPageRoutes = new Map<string, ComponentType>();

export function registerPluginPageRoute(key: string, component: ComponentType): void {
    if (!pluginPageRoutes.has(key)) pluginPageRoutes.set(key, component);
}

export function getPluginPageRoute(key: string): ComponentType | null {
    return pluginPageRoutes.get(key) ?? null;
}

type SessionTeachingSession = Pick<
    Session,
    | 'id'
    | 'curriculum_name'
    | 'curriculum_type'
    | 'subject_id'
    | 'subject_name'
    | 'subject_code'
    | 'subject_source'
    | 'offering_id'
    | 'cambridge_cohort_subject_id'
    | 'session_type'
>;

interface SessionTeachingWorkflow {
    pluginKey: string;
    href: string;
    title: string;
    actionLabel: string;
    description: string;
}

interface SessionTeachingWorkflowResolver {
    key: string;
    priority?: number;
    resolve: (session: SessionTeachingSession) => SessionTeachingWorkflow | null;
}

interface SessionClosureEvidenceWorkflowContext {
    requiredOutcomeIds: number[];
    returnTo: string;
    session: SessionTeachingSession;
}

interface SessionClosureEvidenceWorkflowResolver {
    key: string;
    priority?: number;
    resolve: (
        context: SessionClosureEvidenceWorkflowContext
    ) => string | null | Promise<string | null>;
}

const _sessionTeachingResolvers: SessionTeachingWorkflowResolver[] = [];
const _sessionClosureEvidenceResolvers: SessionClosureEvidenceWorkflowResolver[] = [];

export function registerSessionTeachingWorkflowResolver(
    resolver: SessionTeachingWorkflowResolver
): void {
    if (_sessionTeachingResolvers.some((entry) => entry.key === resolver.key)) return;
    _sessionTeachingResolvers.push(resolver);
    _sessionTeachingResolvers.sort((left, right) => (left.priority ?? 100) - (right.priority ?? 100));
}

export function registerSessionClosureEvidenceWorkflowResolver(
    resolver: SessionClosureEvidenceWorkflowResolver
): void {
    if (_sessionClosureEvidenceResolvers.some((entry) => entry.key === resolver.key)) return;
    _sessionClosureEvidenceResolvers.push(resolver);
    _sessionClosureEvidenceResolvers.sort((left, right) => (left.priority ?? 100) - (right.priority ?? 100));
}

export function getSessionTeachingWorkflow(
    session: SessionTeachingSession | null | undefined
): SessionTeachingWorkflow | null {
    if (!session) return null;

    for (const resolver of _sessionTeachingResolvers) {
        const workflow = resolver.resolve(session);
        if (workflow) return workflow;
    }

    return null;
}



export function getSessionClosureEvidenceWorkflowHref(
    context: SessionClosureEvidenceWorkflowContext
): string | null {
    for (const resolver of _sessionClosureEvidenceResolvers) {
        const result = resolver.resolve(context);
        if (typeof result === 'string' && result) {
            return result;
        }
    }

    return null;
}

export async function resolveSessionClosureEvidenceWorkflowHref(
    context: SessionClosureEvidenceWorkflowContext
): Promise<string | null> {
    for (const resolver of _sessionClosureEvidenceResolvers) {
        const result = await resolver.resolve(context);
        if (result) {
            return result;
        }
    }

    return null;
}
