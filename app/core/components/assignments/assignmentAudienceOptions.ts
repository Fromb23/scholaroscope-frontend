import type {
AssignmentRecipientMode
} from '@/app/core/types/assignments';
import type { AssignmentOptionCardOption } from './AssignmentOptionCards';

export type TeacherAssignmentAudienceChoice =
    | 'present_in_lesson'
    | 'all_subject_learners'
    | 'selected_learners';

export type TeacherPublishAudienceChoice =
    | 'keep_current'
    | TeacherAssignmentAudienceChoice;

const LESSON_LINK_REQUIRED_HELPER = 'Link this assignment to a lesson before using attendance.';


export function getDefaultTeacherAssignmentAudienceChoice(
    hasLinkedLesson: boolean
): TeacherAssignmentAudienceChoice {
    return hasLinkedLesson ? 'present_in_lesson' : 'all_subject_learners';
}

export function toAssignmentRecipientMode(
    choice: TeacherAssignmentAudienceChoice
): Exclude<AssignmentRecipientMode, 'none'> {
    switch (choice) {
        case 'present_in_lesson':
            return 'PRESENT_IN_SOURCE_SESSION';
        case 'selected_learners':
            return 'EXPLICIT_STUDENTS';
        case 'all_subject_learners':
        default:
            return 'ALL_ACTIVE_COHORT_LEARNERS';
    }
}



export function getAssignmentAudienceOptions(
    hasLinkedLesson: boolean
): Array<AssignmentOptionCardOption<TeacherAssignmentAudienceChoice>> {
    return [
        {
            value: 'present_in_lesson',
            label: 'Present in source session',
            helper: hasLinkedLesson
                ? 'Uses attendance from the source session. Present and late learners across the active participating classes stay in scope.'
                : LESSON_LINK_REQUIRED_HELPER,
            disabled: !hasLinkedLesson,
        },
        {
            value: 'all_subject_learners',
            label: 'All active subject learners',
            helper: hasLinkedLesson
                ? 'All active learners in this assignment scope can receive it, including classes linked to the source session.'
                : 'Everyone actively enrolled in this subject group will receive it.',
        },
        {
            value: 'selected_learners',
            label: 'Choose learners manually',
            helper: 'Select specific learners yourself.',
        },
    ];
}

export function getPublishAudienceOptions(
    hasLinkedLesson: boolean,
    hasExistingRecipients: boolean
): Array<AssignmentOptionCardOption<TeacherPublishAudienceChoice>> {
    const options: Array<AssignmentOptionCardOption<TeacherPublishAudienceChoice>> =
        getAssignmentAudienceOptions(hasLinkedLesson).map((option) => ({
            ...option,
            value: option.value,
        }));

    if (!hasExistingRecipients) {
        return options;
    }

    return [
        {
            value: 'keep_current',
            label: 'Keep current learner list',
            helper: 'Publish using the learners already attached to this assignment.',
        },
        ...options,
    ];
}
