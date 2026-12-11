# Second-audit cleanup ledger

Source: Windows Downloads known folder, `C:/Users/user/Downloads/scholaroscope-frontend-second-audit.md` (46,528 bytes; only matching second-audit copy). Entire report reviewed. Starting branch `fix/cbc-rollover-policy-and-review`, clean HEAD `2f0def827594a62a7fb24af63b394d231595055b`. Later lesson deletion retained. No backend or Phase 3 tracked edits.

Decision gate: retire verified unreachable code and excess module API using existing TypeScript/module infrastructure; no replacement state engine, business rules or runtime requests. Measure tracked file/declaration/export reduction and standard validation; rollback by reverting cleanup commits.

Counts (top-level named declarations, including declarations in deleted files): {"filesRemoved":53,"declarationsRemoved":360,"exportModifiersRemoved":272}. Direct dependencies removed in this continuation: 0; the four audited packages were already removed by `99190f3`. Lockfile refreshed with existing npm tooling; fresh install verified.

| File / symbol | Status | Evidence |
| --- | --- | --- |
| `app/components/dashboard/AlertBanner.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/components/dashboard/RecentActivity.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/assessments/AssessmentGradeDistribution.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/public/FeatureSection.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/reports/ComputeOptionCard.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/reports/ComputeResultBanner.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/sessions/CreateSessionPage.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/sessions/EndLessonReviewModal.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/components/workspace-access/AdminSlotSummary.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/hooks/useBackNavigation.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/hooks/useListFilters.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/hooks/useSubmitHandler.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/hooks/useTitle.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/registry/coreRoutes.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/core/registry/featureRegistry.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/announcements/components/AnnouncementWidget.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cambridge/components/CambridgeInstallationGate.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cambridge/components/ContentAreaList.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cambridge/components/ProgrammeToggle.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cambridge/components/RenameSubjectModal.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cambridge/components/SubjectTable.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cbc/components/progress/CBCStrandRowsSkeleton.tsx` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/cbc/registry/subjectExtension.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/plugins/platform/support/types/supportTickets.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/utils/formatters.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/utils/groupBy.ts` | Removed | No remaining tracked code/config basename or module-path consumers; audit candidate and dependency chain checked. |
| `app/components/dashboard/MetricCard.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/components/dashboard/QuickActions.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/components/theme/ThemeModeSelector.tsx` | Removed | Obsolete selector retired; source checks now protect the active PublicThemeToggle. |
| `app/core/components/DesktopOnly.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/cohorts/CohortStudentComponents.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/curricula/CurriculumFormModal.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/projects/ProjectWorkForms.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/public/CommercialSection.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/public/EvidenceDashboardSection.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/public/EvidenceIntegritySection.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/public/FooterCtaSection.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/public/HowItWorksSection.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/public/ReportAudienceSection.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/reports/AttendanceReportFilters.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/components/reports/reportRouteRegistry.ts` | Retained | tools/check-reporting-engine.mjs |
| `app/core/components/sessions/SessionForm.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/core/lib/money.ts` | Removed | Only obsolete commercial source assertions consumed this formatter. Active revenue formatting lives in RevenueFormat.ts. |
| `app/plugins/cambridge/registry/index.ts` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/cambridge/registry/navExtension.ts` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/cbc/components/fineArts/FineArtsLearnerEvidenceModal.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/cbc/components/teaching/CBCAddSessionOutcomesPage.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/cbc/hooks/useCBCAddSessionOutcomesPage.ts` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/cbc/hooks/useCBCTeaching.ts` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/cbc/lib/catalogStatus.test.mjs` | Retained | Vitest discovers .test.mjs; discovery fixed by 99190f3. |
| `app/plugins/cbc/lib/fineArtsPracticals.test.mjs` | Retained | Vitest discovers .test.mjs; discovery fixed by 99190f3. |
| `app/plugins/registerAll.ts` | Retained | tools/check-next-boundaries.mjs, tools/check-plugin-boundaries.mjs, tools/check-plugin-loading.mjs |
| `app/plugins/requests/components/ApprovalIntentComponents.tsx` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `app/plugins/requests/hooks/useApprovalIntent.ts` | Removed | No resolved module consumers; obsolete guard entries removed. Same-name references resolve to other modules. |
| `public/sw.js` | Retained | ServiceWorkerRegistrar registers /sw.js at runtime. |
| `app/components/layout/navConfig.ts :: ROLE_COLORS` | Removed | Export modifier only; module-local consumers retained. |
| `app/components/layout/navConfig.ts :: FREELANCER_WORKSPACE_COLORS` | Removed | Export modifier only; module-local consumers retained. |
| `app/components/layout/navConfig.ts :: canViewRevenueProgram` | Removed | Export modifier only; module-local consumers retained. |
| `app/components/layout/navConfig.ts :: ROLE_ICONS` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/components/layout/navConfig.ts :: getWorkspaceManagementNav` | Removed | Export modifier only; module-local consumers retained. |
| `app/components/layout/navConfig.ts :: getMyTeachingNav` | Removed | Export modifier only; module-local consumers retained. |
| `app/components/layout/navConfig.ts :: getInstitutionOversightNav` | Removed | Export modifier only; module-local consumers retained. |
| `app/components/ui/actions/ActionStateBanner.tsx :: ActionStateBannerVariant` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/components/ui/actions/index.ts :: ActionStateBannerVariant` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/components/ui/errors/NetworkErrorState.tsx :: NetworkErrorState` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/components/ui/errors/PermissionErrorState.tsx :: PermissionErrorState` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/components/ui/loading/Skeleton.tsx :: SkeletonText` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/components/ui/loading/Skeleton.tsx :: SkeletonTableRow` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/components/ui/loading/index.ts :: LoadingSpinner` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/components/ui/loading/index.ts :: SkeletonTableRow` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/components/ui/loading/index.ts :: SkeletonText` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/context/OrganizationContext.tsx :: OrganizationProvider` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/context/ThemeContext.tsx :: THEME_MODE_STORAGE_KEY` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/api/academic.ts :: CohortQueryParams` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/assignments.ts :: assignmentOutcomeAPI` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/api/auth.ts :: isResetTokenCode` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/api/auth.ts :: ResetTokenResponse` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/auth.ts :: PublicAuthError` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/cohorts.ts :: CohortFormData` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/dashboards.ts :: AdminDashboardResponse` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/lessonPlans.ts :: LESSON_PLANS_BASE_PATH` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/api/projects.ts :: ProjectListResponse` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/reporting.ts :: policyAPI` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/api/reporting.ts :: ReportAuthorityMode` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/schemes.ts :: SCHEMES_BASE_PATH` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/api/sessions.ts :: cohortSubjectAPI` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/api/sessions.ts :: SupervisedSessionQueryParams` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/sessions.ts :: SessionAttendanceQueryParams` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/sessions.ts :: SessionLearner` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/teachingLoad.ts :: MyTeachingHistoryResponse` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/workspaceProvisioning.ts :: CreateWorkspaceProvisioningPayload` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/api/workspaceProvisioning.ts :: WorkspaceProvisioningResponse` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/auth/logout.ts :: LOGOUT_REVOKE_TIMEOUT_MS` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/authority/resolveFrontendAuthority.ts :: FrontendActionMode` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/authority/resolveFrontendAuthority.ts :: FrontendAuthoritySource` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/authority/resolveFrontendAuthority.ts :: BackendActionAuthority` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/authority/resolveFrontendAuthority.ts :: FrontendLifecycleHint` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/authority/resolveFrontendAuthority.ts :: ResolveFrontendAuthorityInput` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/authority/resolveFrontendAuthority.ts :: FrontendAuthorityDecision` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/AcademicTransitionPrompt.tsx :: LifecycleDisabledActionInfo` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/academic/AssignSubjectToCohortModal.tsx :: AssignableSubjectTarget` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/SubjectComponents.tsx :: SubjectNameGroup` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/SubjectComponents.tsx :: CurriculumSubjectGroup` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/cohortSubjects/CohortSubjectLearnerCards.tsx :: getStudentName` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/cohortSubjects/CohortSubjectLearnerCards.tsx :: MobileLearnerCard` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/cohortSubjects/CohortSubjectLearnersHeader.tsx :: CohortSubjectLearnersStats` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/cohorts/cohortSubjectActions.ts :: COHORT_SUBJECT_ACTION_MOBILE_PRESENTATION` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/cohorts/cohortSubjectActions.ts :: getCohortSubjectActionMobilePresentation` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/cohorts/cohortSubjectActions.ts :: CohortSubjectActionMobilePresentation` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/subjects/subjectCatalogUtils.ts :: compareCatalogLevels` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/subjects/subjectCatalogUtils.ts :: CatalogBadgeVariant` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/subjects/subjectCatalogUtils.ts :: CatalogSubjectGroup` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/academic/terms/termSelection.ts :: WorkTermSelectionInput` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/approvals/ApprovalIntentComponents.tsx :: ApprovalRequestStatusBadge` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/components/approvals/ApprovalIntentComponents.tsx :: ApprovalRequestFeedbackCard` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/components/approvals/ApprovalIntentComponents.tsx :: ApprovalIntentModal` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/components/assessments/AssessmentStageActionCard.tsx :: AssessmentStageLabel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/assignments/AssignmentProgressTracker.tsx :: AssignmentProgressStageLabel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/assignments/assignmentAudienceOptions.ts :: GROUP_ATTENDANCE_INCOMPLETE_ERROR` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/assignments/assignmentAudienceOptions.ts :: toAssignmentGroupStudentSource` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/assignments/assignmentAudienceOptions.ts :: getGroupingAudienceOptions` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/assignments/assignmentAudienceOptions.ts :: mapGroupingAudienceError` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/assignments/assignmentUtils.ts :: hasSessionParticipationMetadata` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/assistant/AssistantThinkingIndicator.tsx :: ASSISTANT_STAGE_LABELS` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/cohorts/CohortComponents.tsx :: SubjectPanel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/cohorts/CohortComponents.tsx :: SubjectPanelProps` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: DashboardHeader` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: AlertsBanner` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: MetricCard` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: KeyMetrics` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: AttendanceWidget` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: PerformanceWidget` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: AssessmentPipeline` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: QuickActions` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: TodaySessionsWidget` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/AdminDashboardWidgets.tsx :: SystemOverview` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboard.tsx :: FreelanceDashboardAction` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: InstructorKeyMetrics` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: MyCohortsCard` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: NoCohortsAssignedCard` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: InstructorQuickActions` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: getAssessmentDashboardWorkItems` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: MyRequestsCard` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: CurriculumToolCard` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: TeachingStats` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/InstructorDashboardWidgets.tsx :: TeachingHistoryCard` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/SessionReminderPanel.tsx :: SessionReminderPanel` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/dashboard/teachingToday/AcademicBreakDashboard.tsx :: AcademicBreakModeBanner` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/teachingToday/AcademicBreakDashboard.tsx :: BreakCleanupActions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/teachingToday/AcademicBreakDashboard.tsx :: MidtermInsightsPanel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/teachingToday/AcademicBreakDashboard.tsx :: AfterBreakRecoverySuggestions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/teachingToday/AcademicBreakDashboard.tsx :: LastDayReadinessPanel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/teachingToday/AcademicBreakDashboard.tsx :: BeforeBreakPanel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/dashboard/teachingToday/teachingTodayFormat.ts :: formatTime` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/instructors/InstructorProgressComponents.tsx :: PlanningReviewScope` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/LearnerIdentityHeader.tsx :: LearnerIdentityHeaderProps` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/LearnerModals.tsx :: UnenrollModal` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/learners/learnerCreateNavigation.ts :: buildClassReturnTo` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerCreateNavigation.ts :: LearnerCreateHrefParams` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerCreateNavigation.ts :: LearnerCreateReturnParams` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerCreateNavigation.ts :: LearnerCreateNavigation` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerProfileNavigation.ts :: buildLearnersBackHref` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerProfileNavigation.ts :: LearnerProfileBackTarget` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerProfileNavigation.ts :: LearnerProfileBackTargetParams` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/learners/learnerProfileNavigation.ts :: LearnerPortfolioHrefOptions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/principal/PrincipalConversationPageTitle.tsx :: principalConversationPageTitle` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/profile/ProfileComponents.tsx :: formatDate` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/profile/ProfileComponents.tsx :: formatDateTime` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/profile/ProfileComponents.tsx :: ROLE_BADGE` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/profile/ProfileComponents.tsx :: ProfileField` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/projects/OfficialProjectRegistration.tsx :: initialEligibleTarget` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/projects/OfficialProjectRegistration.tsx :: buildRegistrationPayload` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/projects/ProjectCatalogueCard.tsx :: primaryCatalogueAction` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/projects/ProjectScheduleStatus.tsx :: projectScheduleAccessibleLabel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/projects/ProjectTaskEvaluationEditor.tsx :: TaskEvaluationPayload` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: academicInsightConfidenceLabel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: friendlyOutcomeExposureStatus` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: friendlyEvidenceGapReason` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: EvidenceConfidenceBadge` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: TrendIndicator` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: RecommendedActionCard` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: classEvidenceReliabilityMessage` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: ParticipationContextPanel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: OutcomeSignalTable` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: EvidenceExplanationPanel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: InsightStatusCard` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/AcademicInsightPrimitives.tsx :: ReportReadinessPanel` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/reports/ControlledReportAccordion.tsx :: ControlledReportAccordionItem` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/ReportLayouts.tsx :: CompactReportGrid` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/reports/ReportLayouts.tsx :: CompactStatsGrid` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/reports/ReportLayouts.tsx :: ReportSplitLayout` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/reports/ReportSummaryPrimitives.tsx :: toneToSurfaceClass` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/ReportSummaryPrimitives.tsx :: ReportStatusBadge` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/components/reports/learnerProgressPresentation.ts :: LearnerProgressBadgeVariant` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportAccessPolicy.ts :: ReportSurface` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportHierarchy.ts :: ReportHierarchyItem` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportHierarchy.ts :: ReportHierarchyStep` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportIntent.ts :: canonicalReportPath` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportIntent.ts :: isProjectionAllowed` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportIntent.ts :: serializeReportIntent` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportNavigation.ts :: buildReportIntentHref` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/core/components/reports/reportNavigation.ts :: parseReportIntent` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/core/components/reports/reportNavigation.ts :: ReportNavigationState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/reportNavigation.ts :: ReportIntent` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/core/components/reports/teacherPerformanceReflection.ts :: REFLECTION_PREVIEW_CHAR_LIMIT` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/teacherPerformanceReflection.ts :: buildReflectionPreviewText` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/teacherPerformanceReflection.ts :: getReflectionSortTimestamp` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/reports/teacherPerformanceReflection.ts :: PreparedTeacherReflectionItem` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/SessionStatusBadge.tsx :: getSessionStatus` | Removed | Unused export alias removed; local declaration preserved. |
| `app/core/components/sessions/SessionStatusBadge.tsx :: SessionStatus` | Removed | Unused export alias removed; local declaration preserved. |
| `app/core/components/sessions/sessionDetailVisibility.ts :: isAttendanceCurrentStep` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/sessionDetailVisibility.ts :: isTaughtOutcomesCurrentStep` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/sessionDetailVisibility.ts :: SessionLifecycleStatus` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/sessionDetailVisibility.ts :: SessionClosureNextStep` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/sessionDetailVisibility.ts :: LessonWorkflowStep` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/sessionDetailVisibility.ts :: LessonWorkflowSection` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/sessions/sessionFormValidation.ts :: SessionCreateField` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/components/sessions/sessionFormValidation.ts :: SessionCreateValidationArgs` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/settings/SettingsComponents.tsx :: CreateInviteModal` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/settings/SettingsComponents.tsx :: InviteRow` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/settings/SettingsComponents.tsx :: InstalledPluginCard` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/components/settings/SettingsComponents.tsx :: CurriculumSelectionModal` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/drafts/classroomDraft.ts :: CLASSROOM_DRAFT_WRITE_DELAY_MS` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: DraftStorageLimitError` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: DraftStorageUnavailableError` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: isClassroomDraftScope` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: isDraftFieldChange` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: isClassroomDraftPayload` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: keepLocalConflicts` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: DraftFieldChange` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: DraftServerAdapter` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/drafts/classroomDraft.ts :: ClassroomDraftSnapshot` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/appError.ts :: isAppError` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/appError.ts :: isAppErrorException` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/domainResolvers.ts :: resolveSuperAdminError` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/errors/domainResolvers.ts :: DomainErrorOptions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/errorCodeCopy.ts :: ERROR_CODE_COPY` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/errorCodeCopy.ts :: ErrorCodeCopyEntry` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/errorCopy.ts :: domainLabel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/errors/sanitizeServerMessage.ts :: isUnsafeServerMessage` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/forms/formErrors.ts :: normalizeFormFieldMessages` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/forms/formErrors.ts :: FormSummaryItem` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/reports/useComputePage.ts :: ComputeOption` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/reports/useComputePage.ts :: ComputeResult` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAcademic.ts :: useLearnerSubjectOptions` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAcademic.ts :: useAcademic` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAcademic.ts :: CohortFilters` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useAssessments.ts :: useAssessmentReviewSummary` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssessments.ts :: useStudentScores` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAssignmentTeachingToday` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAssignmentGroupDetail` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAssignmentGroupReuseSources` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAssignmentGroupEvaluations` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAssignmentEvaluationDetail` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAssignmentGroupEvaluationDetail` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useReopenAssignment` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useAssignments.ts :: useCreateAssignmentGroup` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useUpdateAssignmentGroup` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useDeleteAssignmentGroup` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAddAssignmentGroupMember` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useBulkAddAssignmentGroupMembers` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useRemoveAssignmentGroupMember` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useUpdateAssignmentGroupMemberParticipation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useMoveAssignmentGroupMember` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useAutoGenerateAssignmentGroups` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useCopyAssignmentGroupsFromSource` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useCreateAssignmentRecipients` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useCreateAssignmentRecipient` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useCreateAssignmentEvaluation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useUpdateAssignmentEvaluation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useCreateAssignmentGroupEvaluation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useUpdateAssignmentGroupEvaluation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useBridgeAssignmentEvaluation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useAssignments.ts :: useBridgeAssignmentGroupEvaluation` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCohortStudents.ts :: AvailableStudent` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/hooks/useCohortSubjects.ts :: CohortSubjectExtended` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useCohorts.ts :: useCohort` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCohorts.ts :: useActiveCohorts` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCohorts.ts :: useCohortsByCurriculum` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCohorts.ts :: useCohortsByAcademicYear` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCohorts.ts :: useCohortStats` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCohorts.ts :: useCohortStudents` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCommercialCatalog.ts :: commercialCatalogKeys` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useCurriculumDisableWorkflow.ts :: useConfirmCurriculumDisableRequest` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useCurriculumDisableWorkflow.ts :: useRetryCurriculumDisableRequest` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useGradePolicies.ts :: useComputedGrades` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useGrouping.ts :: groupingKey` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructorMyCohorts.ts :: InstructorMyCohort` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructorProgress.ts :: getTeachingAssignmentKey` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructorProgress.ts :: SessionStats` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructorProgress.ts :: AttendanceStats` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructorProgress.ts :: InstructorProgressSectionErrors` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructors.ts :: INSTRUCTOR_MEMBERSHIP_STATE_EVENT` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useInstructors.ts :: useInstructorStats` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useModalState.ts :: useFlagModal` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/usePlugins.ts :: PluginCapabilityState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useProfile.ts :: ProfileUpdatePayload` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useProfile.ts :: ChangePasswordPayload` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useProjects.ts :: useProjectDeployments` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useProtectedCommand.ts :: ProtectedCommandContent` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useRegister.ts :: RegisterForm` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useRegister.ts :: RegisterField` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useRegister.ts :: RegisterFieldErrors` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useRegister.ts :: SuspendedOrg` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useReporting.ts :: useAttendanceSummaries` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useGradeSummaries` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useCohortSummaries` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useSubjectSummaries` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useInstructorCohortSubjectLearners` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useInstructorCohortSubjectPerformance` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useInstructorCohortSubjectTeachingActivity` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useLongitudinalStudent` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useReporting.ts :: useLearnerOverviewReport` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useSessions.ts :: useCohortSessions` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useSessions.ts :: useCohortSubjects` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useSessions.ts :: useCohortSubjectOptions` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/hooks/useSessions.ts :: useAttendance` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useSessions.ts :: useCohortAttendanceSummary` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useStudents.ts :: useMultiCohortStudents` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useSubscriptions.ts :: subscriptionKeys` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useSubscriptions.ts :: useSubscriptionPeriods` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useSubscriptions.ts :: useSubscriptionPlans` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useSubscriptions.ts :: usePlanPremiumPluginPrices` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useSubscriptions.ts :: useWorkspaceSubscriptionActions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useSubscriptions.ts :: useWorkspaceSubscriptionManager` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/hooks/useTeachingToday.ts :: UseTeachingTodayResult` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/hooks/useWorkspaceAccess.ts :: workspaceAccessKeys` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicFilterState.ts :: AcademicFilterState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicLifecyclePresentation.ts :: LifecyclePresentation` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicSetup.ts :: ACADEMIC_SETUP_STEP_ORDER` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicSetup.ts :: getAcademicSetupStep` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicSetup.ts :: AcademicSetupPageState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicSetup.ts :: AcademicSetupOriginKind` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicSetup.ts :: AcademicSetupOriginInput` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/academicSetup.ts :: AcademicSetupOriginContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/approvalIntents.ts :: buildApprovalIntent` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/lib/cohortSubjectCompatibility.ts :: isSubjectOfferingCompatibleWithCohortLevel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/cohortSubjectCompatibility.ts :: SubjectOfferingLevel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumBridge.ts :: CAMBRIDGE_BRIDGE_CODE` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumBridge.ts :: isCambridgeCurriculumName` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumDisableLifecycle.ts :: ACTIVE_DISABLE_REQUEST_STATUSES` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumDisableLifecycle.ts :: TERMINAL_DISABLE_REQUEST_STATUSES` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumDisableLifecycle.ts :: isTerminalDisableRequestStatus` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumLevels.ts :: AcademicLevelOption` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumLifecycle.ts :: curriculumMatchesType` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumLifecycle.ts :: isCurriculumReadOnly` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/curriculumLifecycle.ts :: resolveCurriculumPluginKey` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/curriculumLifecycle.ts :: CurriculumRouteAccessDecision` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/dashboardScroll.ts :: getDashboardScrollContainer` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/learnerIntentRoutes.ts :: LearnerAttendanceReportRouteState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/learnerIntentRoutes.ts :: SessionLearnerAttendanceRouteState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanLifecycleActions.ts :: LessonPlanPrimaryAction` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanLifecycleActions.ts :: LessonPlanLifecycleActionContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanLifecycleActions.ts :: LessonPlanLifecycleActions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanReferences.ts :: hasPositiveInteger` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanReferences.ts :: emptyReferencePage` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/lessonPlanReferences.ts :: isReferencePageStarted` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanReferences.ts :: normalizeReferencePage` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/lessonPlanReferences.ts :: getReferenceOutcomeCoverage` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/midtermBreak.ts :: buildMidtermReturnHref` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/midtermBreak.ts :: getTeachingAssignmentCohortSubjectId` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/midtermBreak.ts :: getSessionCohortSubjectId` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/midtermBreak.ts :: getPendingAssignmentReviewItems` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/midtermBreak.ts :: getPendingAssessmentReviewItems` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/midtermBreak.ts :: MidtermInsight` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/notificationSound.ts :: NotificationSoundKind` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/notificationSound.ts :: NotificationSoundKey` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/notificationUtils.ts :: getNotificationRevision` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/operationalDetailNavigation.ts :: OperationalAuthorityMode` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/policySurfaces.ts :: POLICY_SURFACE_DEFINITIONS` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/policySurfaces.ts :: isCbcCurriculumType` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/policySurfaces.ts :: getPolicySurfaceForCurriculum` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/pollGenerationJob.ts :: GenerationJobState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/productCapabilities.ts :: hasResolvedProductCapabilityEntry` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/reportingPresentation.ts :: countMapFromItems` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/rolloverNavigation.ts :: rolloverReturnUrl` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/sessionEvents.ts :: SessionDataChangedDetail` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/sessionOverviewGroups.ts :: getSessionCohortSubjectGroupLabel` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/settingsAuthority.ts :: WorkspaceSettingsTab` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/teachingActionQueue.ts :: getAssignmentTeachingObjectKey` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/teachingActionQueue.ts :: TeachingActionQueueInput` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/teachingProjectionBoundary.ts :: TeachingProjectionBoundary` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/workspaceGovernance.ts :: getWorkspaceGovernance` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/workspaceGovernance.ts :: isSoloOwnerWorkspace` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/workspaceGovernance.ts :: supportsInternalApprovals` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/workspaces.ts :: ORG_TYPE_BADGE_VARIANTS` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/lib/workspaces.ts :: WorkspaceBadgeVariant` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/workspaces.ts :: TeachingCapabilityParams` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/lib/workspaces.ts :: ReportPolicyAuthoringMode` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/pageIdentity/pageIdentity.ts :: ROOT_TITLE` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/pageIdentity/pageIdentity.ts :: TITLE_TEMPLATE` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/pageIdentity/pageIdentity.ts :: PageIdentityDescriptor` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/pageIdentity/pageIdentity.ts :: PageIdentityRoute` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cbcPathwayRegistry.ts :: RegisteredCbcPathwayApi` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortCurriculumSetupModal.tsx :: CohortCurriculumSetupModalContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortCurriculumSetupModal.tsx :: CohortCurriculumSetupModalRenderer` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortDetailCards.tsx :: CohortDetailCardContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortDetailCards.tsx :: CohortDetailCardExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortQuickActions.ts :: CohortQuickActionArgs` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortQuickActions.ts :: CohortQuickActionState` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortRolloverConfiguration.tsx :: CohortRolloverConfigurationContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortRolloverConfiguration.tsx :: CohortRolloverConfigurationExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/cohortSubjectPanels.tsx :: CohortSubjectPanelRenderer` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/learnerSlot.ts :: LearnerProfileExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/lessonPlanScheduleExtensions.tsx :: LessonPlanScheduleExtensionContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/lessonPlanScheduleExtensions.tsx :: LessonPlanScheduleExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/pluginModalSlots.ts :: getPluginModalSlot` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/registry/pluginModalSlots.ts :: PluginModalSlotProps` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/pluginNavigation.ts :: PluginNavigationSlot` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/pluginProviderRegistry.ts :: getPluginProvider` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/registry/pluginRoutes.ts :: getSessionTeachingRoute` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/registry/pluginRoutes.ts :: SessionTeachingSession` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/pluginRoutes.ts :: SessionTeachingWorkflow` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/pluginRoutes.ts :: SessionClosureEvidenceWorkflowContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/pluginSettingsActions.ts :: PluginSettingsAction` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/profileExtensions.tsx :: ProfileExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/sessionDetailExtensions.tsx :: SessionDetailExtensionContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/sessionDetailExtensions.tsx :: SessionDetailExtensionComponentProps` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/sessionDetailExtensions.tsx :: SessionDetailExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/sessionFormExtensions.tsx :: getSessionFormExtensions` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/registry/sessionFormExtensions.tsx :: SessionFormExtensionContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/sessionFormExtensions.tsx :: SessionFormExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/settingsExtensions.tsx :: getSettingsExtensions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/settingsExtensions.tsx :: SettingsExtensionSlot` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/settingsExtensions.tsx :: SettingsExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/registry/slots.tsx :: SlotProvider` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/registry/slots.tsx :: Slot` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/registry/subjectSlot.ts :: registerSubjectProfileExtension` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/registry/subjectSlot.ts :: SubjectProfileExtension` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/release/releaseInfo.ts :: ReleaseInfo` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/reportExportPolicy.ts :: REPORT_EXPORT_FORMATS` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/reportExportPolicy.ts :: reportExportFormatAllowed` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/core/runtime/workspaceGeneration.tsx :: subscribeWorkspaceGeneration` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/runtime/workspaceGeneration.tsx :: WorkspaceAuthorityCapture` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/theme/effectiveTheme.ts :: mixHex` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/theme/effectiveTheme.ts :: ThemeStyleTarget` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/types/academic.ts :: YearTransitionCurriculumConfigurationSummary` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableAffectedUser` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableAffectedInstructor` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationClosureSummary` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationCohortSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationSubjectSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationSessionsSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationLessonPlansSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationAssessmentsSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationReportingSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationLearnerSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumDisableFinalizationNotificationSnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: TermFormData` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CurriculumFormData` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CohortFormData` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: CohortSubjectFormData` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: SyllabusProgress` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academic.ts :: SubjectProgress` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academicIntelligence.ts :: TeachingPriorityState` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/academicIntelligence.ts :: TeachingPriorityActionType` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assessment.ts :: ASSESSMENT_TYPE_LABELS` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/types/assessment.ts :: ASSESSMENT_GOVERNANCE_LABELS` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/types/assessment.ts :: calculateGrade` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/assessment.ts :: LearnerAssessmentScore` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assessment.ts :: LearnerAssessmentParticipation` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assessment.ts :: GradeInfo` | Removed | Unused client-derived presentation type retired with calculateGrade; not an API payload. |
| `app/core/types/assessment.ts :: ScoreStats` | Removed | Export modifier removed; calculateScoreStats retains the module-local result type. |
| `app/core/types/assignments.ts :: LearnerAssignmentOutcome` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assignments.ts :: LearnerAssignment` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assistant.ts :: AssistantAcademicContextEntity` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assistant.ts :: AssistantTermLifecycleStatus` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/assistant.ts :: AssistantTermContext` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/auth.ts :: WorkspaceGovernanceMode` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/auth.ts :: WorkspaceDefaultActionAuthority` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/errors.ts :: ApiErrorDetail` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/errors.ts :: ApiStructuredError` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/globalUsers.ts :: ROLE_COLORS` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/globalUsers.ts :: ROLE_LABELS` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/globalUsers.ts :: isGloballyActive` | Removed | Unnecessary export modifier removed; local consumers preserved. |
| `app/core/types/globalUsers.ts :: UserMembership` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/globalUsers.ts :: GlobalUserStats` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/globalUsers.ts :: UserOrgMembership` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/grouping.ts :: SharedGroup` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/lessonPlans.ts :: canMarkLessonPlanReviewed` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/lessonPlans.ts :: canScheduleLesson` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/lessonPlans.ts :: canPrepareAssignmentDraft` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/lessonPlans.ts :: canArchiveLessonPlan` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/lessonPlans.ts :: canRestoreLessonPlan` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/lessonPlans.ts :: LessonPlanPreparedAssignmentsResponse` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/plugins.ts :: SOURCE_LABELS` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/plugins.ts :: SOURCE_COLORS` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/plugins.ts :: STATE_COLORS` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/plugins.ts :: STATE_LABELS` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/plugins.ts :: UninstallImpact` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/plugins.ts :: CurriculumSubjectDetail` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/plugins.ts :: CurriculumLevelEntry` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/projects.ts :: ProjectEvaluationContext` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/projects.ts :: ProjectServerError` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: CbcCompetencyDistributionBucket` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportAssessmentCompletion` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportSessionSummary` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportAssignmentSummary` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportPluginSectionSummary` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportPluginSectionMeta` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: CbcPerformanceLevel` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: SubjectSummarySnapshot` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportStudentRef` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportComputedGradePreview` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: ReportComputeResult` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: LearnerReportComputedGrade` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: LearnerReportCbcResult` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: LearnerAssessmentTypeFilter` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: LearnerAssessmentSubjectFilter` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: LearnerAssessmentTermFilter` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/reporting.ts :: LearnerAssessmentAcademicYearFilter` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/schemes.ts :: ExceptionalWeekInput` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: SessionType` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: AttendanceStatus` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: RecordSessionDeliveryPayload` | Retained | app/core/api/sessions.ts, app/core/hooks/useSessions.ts |
| `app/core/types/session.ts :: LearnerAttendanceRecord` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: FineArtsLearnerEvidenceGap` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: MusicPracticalGap` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: AttendanceFormData` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: SessionWithCohorts` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/session.ts :: AttendanceStats` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/student.ts :: EnrollmentTypes` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/student.ts :: TransferTypes` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/core/types/student.ts :: LearnerSelfEnrollment` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/student.ts :: StudentCurrentSubject` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/student.ts :: StudentCommon` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/core/types/student.ts :: StudentDetailSharedFields` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/announcements/components/AnnouncementComponents.tsx :: FeedbackForm` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cambridge/components/CambridgeNavigation.tsx :: CambridgeBreadcrumbSegment` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cambridge/context/CambridgeContext.tsx :: useCambridgeContext` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cambridge/hooks.ts :: useCambridgeSubjects` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cambridge/hooks.ts :: useEnableCambridgeSubject` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cambridge/hooks.ts :: useDisableCambridgeSubject` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cambridge/hooks.ts :: useRenameCambridgeSubject` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cambridge/hooks.ts :: useCatalogueObjective` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cambridge/types.ts :: CambridgeInspectionObjective` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/cambridge/types.ts :: CambridgeInspectionSubstrand` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/cbc/api/musicPracticals.ts :: MusicPracticalAttachmentSupport` | Retained | app/core/types/session.ts |
| `app/plugins/cbc/components/CBCComponents.tsx :: ProgressBar` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/components/CBCComponents.tsx :: BreadcrumbSegment` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/components/reportPolicies/policyScopeOptions.ts :: CbcSubjectProfileOption` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/components/reportPolicies/policyScopeOptions.ts :: CbcCohortSubjectOption` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/components/reportPolicies/routes/CohortReportSetupRoutes.tsx :: ReportSetupScope` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/components/reportPolicies/routes/CohortReportSetupRoutes.tsx :: ComputeFailureState` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/hooks/useCBC.ts :: useStrandsBySubject` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/plugins/cbc/hooks/useCBC.ts :: useStrandsBySubjectProfiles` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useStrandDetailsBySubjectProfiles` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useOutcomesByStrand` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useEvidence` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useStudentProgress` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useClassProgress` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useBulkTagOutcomes` | Removed | Unused declaration removed after abandoned-chain scan. |
| `app/plugins/cbc/hooks/useCBC.ts :: useCohortSummary` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useOutcomeDistribution` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBC.ts :: useTeachingSessions` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/hooks/useCBCInstructorContext.ts :: useCBCInstructorContext` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/hooks/useCbcAssessmentReportResults.ts :: useCbcAssessmentReportResults` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/assessmentReportResults.ts :: CBC_LEVEL_LABELS` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/catalogStatus.ts :: resolveCBCCatalogBadgeKind` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/catalogStatus.ts :: CBCCatalogBadgeKind` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/catalogStatus.ts :: CBCCatalogStatusBadge` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/evidenceEligibility.ts :: AttendanceStatus` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/fineArtsPracticals.ts :: FINE_ARTS_LEARNER_WORKSHEET_EVIDENCE_TYPES` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/fineArtsPracticals.ts :: isFineArtsSubject` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/fineArtsPracticals.ts :: FineArtsWorksheetUiState` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/musicPracticals.ts :: MUSIC_PRACTICAL_EVIDENCE_TYPES` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/musicPracticals.ts :: MUSIC_PRACTICAL_MATRIX_COLUMNS` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/musicPracticals.ts :: isMusicSubject` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/practicalProfiles.ts :: getPracticalProfiles` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/practicalProfiles.ts :: getPracticalProfileByKey` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/practicalProfiles.ts :: buildFineArtsPracticalWorkflowHref` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/cbc/lib/practicalProfiles.ts :: PracticalProfileDefinition` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/visibility.ts :: resolveCBCVisibleProfiles` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/visibility.ts :: matchesCBCVisibleProfile` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/visibility.ts :: matchesCBCSubjectIdentity` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/visibility.ts :: matchesCBCStrandToCohortSubject` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/cbc/lib/visibility.ts :: isCBCStrandVisibleForAssignedCohortSubjects` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/visibility.ts :: buildCBCSubjectOptionsFromProfiles` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/visibility.ts :: getCBCVisibleSubjectId` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/lib/visibility.ts :: buildCBCInstructorSubjectSelections` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/cbc/types/pathways.ts :: CbcSubjectCategory` | Retained | app/core/types/academic.ts, app/core/types/curriculumExtensions.ts, app/core/types/student.ts |
| `app/plugins/cbc/types/pathways.ts :: CbcCombinationSubject` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/cbc/types/reportPolicy.ts :: CbcPolicyOrigin` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/loadPlugin.ts :: loadPluginIds` | Retained | app/plugins/registerAll.ts |
| `app/plugins/manifest.ts :: pluginManifest` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/manifest.ts :: pluginIds` | Retained | app/plugins/registerAll.ts |
| `app/plugins/requests/components/RequestShared.tsx :: timeAgo` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/requests/components/RequestShared.tsx :: PriorityIcon` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/requests/components/RequestShared.tsx :: STATUS_COLORS` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/components/RequestShared.tsx :: PRIORITY_COLORS` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: buildApprovalIntent` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: submitApprovalIntent` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: ApprovalActionKey` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: ApprovalIntentInput` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: ApprovalIntentSubmission` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: ApprovalRequest` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: RequestPriority` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/requests/lib/approvalIntents.ts :: RequestReferenceData` | Removed | Unused re-export removed after dependency-chain scan. |
| `app/plugins/schemes/lib/adaptive.ts :: SchemeTeachingChoice` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/schemes/lib/workflow.ts :: parseWeekInput` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/plugins/schemes/lib/workflow.ts :: FlattenedSubStrandOption` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/schemes/lib/workflow.ts :: DerivedSchemeWeek` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/schemes/lib/workflow.ts :: SchemeTermCalendarStateKind` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/schemes/lib/workflow.ts :: SchemeTermCalendarState` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/schemes/lib/workflow.ts :: DefaultSchemeTitleInput` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/timetable/api/timetable.ts :: TimetableChange` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/timetable/api/timetable.ts :: TimetableIntegrationStatus` | Retained | Supported API contract declaration; preserve boundary vocabulary and payload types. |
| `app/plugins/timetable/lib/access.ts :: TIMETABLE_PERMISSIONS` | Removed | Export modifier only; module-local consumers retained. |
| `app/plugins/timetable/lib/access.ts :: hasTimetableCapability` | Removed | Export modifier only; module-local consumers retained. |
| `app/utils/permissions.ts :: isAdmin` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: isAdminOrAbove` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: isAuthenticated` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: hasRouteAccess` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManageStaff` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManageCurriculum` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManageCohorts` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManageAssessments` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManagePlugins` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canCreateSession` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canMarkAttendance` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canViewReports` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManageRequests` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canManageAnnouncements` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canViewAnnouncements` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canBulkUploadStudents` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/permissions.ts :: canDeleteRecords` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/routeAccess.ts :: routeRules` | Removed | Unused declaration; no external or other module-local consumers. |
| `app/utils/sessionUtils.ts :: getSessionStatus` | Removed | Export modifier only; module-local consumers retained. |
| `app/utils/sessionUtils.ts :: SessionStatus` | Removed | Export modifier only; module-local consumers retained. |
| `app/utils/sessionUtils.ts :: CategorizedSessions` | Removed | Export modifier only; module-local consumers retained. |
| `app/core/api/reporting.ts :: attendanceSummaryAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `app/core/api/reporting.ts :: gradeSummaryAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `app/core/api/reporting.ts :: cohortSummaryAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `app/core/api/reporting.ts :: subjectSummaryAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `app/core/api/assignments.ts :: assignmentRecipientAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `app/core/api/assignments.ts :: assignmentGroupEvaluationAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `app/plugins/cbc/lib/fineArtsPracticals.ts :: buildFineArtsPracticalWorkflowHref` | Retained | fineArtsPracticals.test.mjs namespace import, returned by async loadFineArtsPracticalModule then destructured in closure-evidence route regression. Knip misses this consumer. |
| `app/core/api/academic.ts :: learnerSubjectOptionsAPI` | Removed | Supplemental dependency-chain finding: no remaining consumers after audited hooks/wrappers retired. |
| `postcss.config.mjs :: postcss` | Retained | Config loads @tailwindcss/postcss, supplied as direct devDependency. No direct postcss import or unsupported manifest addition required. |
| `app/core/types/assessment.ts :: EvaluationType.RUBRIC / DESCRIPTIVE / COMPETENCY` | Retained | Supported backend evaluation contract values; analyzer usage does not retire API behavior. |
| `app/core/lib/workspaceGovernance.ts :: canSubmitInternalAdminRequest / shouldShowInternalRequestActions` | Retained | One implementation with two active names; alias consumers preserve compatibility, not duplicate runtime implementation. |

## Audit execution findings

- First cleanup partial: addressed by the itemized removals above. API contract types and supported enum vocabulary retained. Internal consumers retain declarations with only unnecessary exports removed.
- Four dependencies and legacy lesson grouping helper: already resolved by 99190f3; CBC .mjs tests remain discovered.
- Lesson safe deletion: superseded by 2f0def8; preserved, outside cleanup scope.
- Lockfile: fresh npm ci --ignore-scripts --no-audit --no-fund passed in an isolated temporary fixture. Local native-file locks prevented reinstalling in place; use a fresh directory for reproducibility.
- Service worker, selective plugin registration, active routes and dynamically imported registry modules preserved.


## Completion and validation

Original report: **633 findings processed: 530 removed, 103 retained with evidence, 0 blocked**. Eight supplemental chain findings are itemized too (seven removed, one retained). Supported API contract vocabulary, runtime URL registration, source-guarded compatibility contracts and namespace-loaded test behavior explain the retained entries. Four direct dependencies and CBC test discovery were already handled by `99190f3`; no additional direct dependency is unused.

- Toolchain: Node 24.13.0 / npm 11.6.2; Knip 5.88.1.
- Fresh isolated `npm ci --ignore-scripts --no-audit --no-fund`: passed, 444 packages installed. This did not rely on another worktree dependency tree.
- TypeScript including `--noUnusedLocals --noUnusedParameters`: passed, exit 0. The initial generated Next PageProps errors disappeared after a successful production build regenerated route types; no route workaround was added.
- Production `npm run build`: passed, exit 0 (Turbopack, TypeScript, static generation and standalone output).
- Full `npm test -- --maxWorkers=1`: 301 test files passed, one failed; 1518 tests passed, two failed. Both failures are the audit-documented SessionsOverview grouping tests: missing `usePathname` on the `next/navigation` mock. Tests retained. Earlier concurrent runs timed out; serial reruns resolved those timeouts without changing timeout configuration.
- Full ESLint: one pre-existing `react-hooks/globals` error at `app/core/hooks/useAcademic.operationalScope.test.tsx:33` (`latest` assignment in render). That file is unchanged from the starting commit. Scoped ESLint across changed code passed; the final error-channel guard edit also passed ESLint.
- All 26 architecture scripts were executed independently: 21 passed; five retain baseline failures: `check:forms`, `check:workspace`, `check:teaching-memory`, `check:report-size`, `check:errors`.
- Baseline corroboration: an archive of `2f0def8` reproduced the same form, workspace, CBC report-policy navigation, report-size and expired error-copy findings. Forms still flag InstructorManagementPage, LearnerUnenrollWorkflow, ProfileComponents, ProjectEvidenceRecorder and NewRequestPage. Workspace flags include expired ReportsPageClient/AdminSettingsPage/scheme-navigation entries and the admin instructor route. Teaching memory flags CBC navigation capability source text. Report-size flags ClassSubjectReportPage, ComputePage, InstructorCohortSubjectReportPage, LearnerSubjectReportPage and TeacherPerformanceReportPage. Error-copy has existing violations and expired migration baselines. No baseline dates, allowed counts or exclusions were increased.
- Error-channel guard: retired wrapper source reads were replaced by an absence check preventing their reintroduction; passed. Other obsolete source checks now assert active dashboard aggregate, learner reporting scope and theme-toggle behavior.
- Final Knip scan: three file flags (`public/sw.js`, `registerAll.ts`, `reportRouteRegistry.ts`); three value flags (`pluginIds`, `loadPluginIds`, the namespace-loaded Fine Arts route helper). All retained mechanisms are documented above. Remaining type flags represent supported contracts. Zero unused direct dependency flags. Knip exits 1 for these retained inventory items.
- `git diff --check`: passed.

The initial dependency junction pointed into the Phase 3 worktree. An in-place install encountered locked native files; the rollover now has independent dependencies, and the shared dependency tree was restored without modifying Phase 3 tracked files. All changes are frontend-only. No merge, deployment or backend mutation was performed.

Cleanup commits before this validation/lockfile record: `c140827`, `5aeeb23`, `b573a08`, `3224971`. The branch can be rolled back by reverting the cleanup commits. Existing validation debt remains a release limitation; no actionable audit item is blocked.

## Production lockfile correction — 2026-12-11

Deployment of merge commit `d479e3a` failed at the deployment script's line 114, during `npm ci`. Rolldown's optional WASI binding requires `@emnapi/core` and `@emnapi/runtime` at exactly `1.10.0`. Their nested lockfile records had been removed by the first cleanup (`99190f3`), leaving only root `1.11.0` records, which cannot satisfy those exact dependencies. The Windows-only install verification above did not detect the incomplete optional-platform graph; its conclusion about portable install reproducibility was insufficient.

Restored both original nested `1.10.0` records, including integrity hashes and existing dependency metadata, from the pre-cleanup lockfile. This is a 23-line lockfile repair; package.json, selected package versions, install policy and application code are unchanged.

Validation in isolated Linux containers using Node 24.24.0/npm 11.21.3 (`node:24`, image digest `sha256:2eff7bfe375e165896a9398f15ec98647a1882909c9fb31fca16dd3e1dfe3624`):

- Original lockfile: `npm ci --ignore-scripts --no-audit --no-fund --dry-run` reproduced EUSAGE and both missing `1.10.0` entries, exit 1.
- Repaired lockfile: actual `npm ci --no-audit --no-fund` passed, exit 0, installing 449 packages from an empty dependency directory. No legacy-peer-deps, force, omitted optional dependencies or install-script overrides were used. The installed fixture lockfile SHA-256 matches the repaired repository lockfile.
- `npm run build` using that fresh Linux dependency tree passed compilation, TypeScript, static generation and production output, exit 0.
- `git diff --check` passed.

Future lockfile regeneration must be verified with a fresh Linux `npm ci`; a successful Windows install alone does not validate optional-platform dependencies. Reverting this repair restores the known Linux install failure. No deployment or merge was performed.
