
export interface SubjectSlotContext {
    subjectId: number;
    curriculum_type: string;
}

interface SubjectProfileExtension {
    key: string;
    supports: (ctx: SubjectSlotContext) => boolean;
    href: (ctx: SubjectSlotContext) => string;
    priority?: number;
    label: string;
}

const _extensions: SubjectProfileExtension[] = [];



export function getSubjectProfileExtensions(
    ctx: SubjectSlotContext
): SubjectProfileExtension[] {
    return _extensions.filter(ext => ext.supports(ctx));
}
