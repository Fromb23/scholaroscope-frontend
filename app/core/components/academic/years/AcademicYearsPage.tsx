'use client';

import { extractFieldErrors, resolveAcademicSetupError, resolveErrorMessage, type AppError } from '@/app/core/errors';

import { useCallback, useEffect, useRef, useState } from 'react';
import NextLink from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calendar, Plus, Edit2, Trash2, CheckCircle, ArrowRightLeft } from 'lucide-react';
import { AcademicSetupGate } from '@/app/core/components/academic/setup/AcademicSetupGate';
import { Card } from '@/app/components/ui/Card';
import { Button } from '@/app/components/ui/Button';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/app/components/ui/Table';
import { Badge } from '@/app/components/ui/Badge';
import Modal from '@/app/components/ui/Modal';
import { AppErrorBanner } from '@/app/components/ui/errors';
import { Input } from '@/app/components/ui/Input';
import { Select } from '@/app/components/ui/Select';
import { FormValidationSummary } from '@/app/components/ui/forms';
import { useAcademicYears, useCurricula } from '@/app/core/hooks/useAcademic';
import { academicYearAPI } from '@/app/core/api/academic';
import { useAcademicSetupStatus } from '@/app/core/hooks/useAcademicSetupStatus';
import {
    getAcademicSetupPageState,
    withAcademicSetupMode,
} from '@/app/core/lib/academicSetup';
import { AcademicYear, AcademicYearFormData } from '@/app/core/types/academic';
import { AcademicYearTransitionModal } from './AcademicYearTransitionModal';
import { rolloverContextMatches } from '@/app/core/lib/rolloverNavigation';
import { useAuth } from '@/app/context/AuthContext';
import { hasPermission } from '@/app/utils/permissions';

function getErrorMessage(error: unknown): string {
    return resolveErrorMessage(error, 'An unexpected error occurred.');
}

export function AcademicYearTransitionAction({
    year,
    canManage,
    onOpen,
}: {
    year: AcademicYear;
    canManage: boolean;
    onOpen: () => void;
}) {
    if (!canManage) return null;
    const canOpen = year.transition_eligibility.can_execute || year.transition_progress.count > 0;
    return (
        <>
            {canOpen ? (
                <Button variant="secondary" size="sm" onClick={onOpen}>
                    <ArrowRightLeft className="mr-1 h-4 w-4" />
                    {year.transition_eligibility.can_execute ? 'Transition learners into this year' : 'View transition progress and results'}
                </Button>
            ) : null}
            {!year.transition_eligibility.can_execute && year.transition_eligibility.reason ? (
                <span className="max-w-xs text-xs text-amber-700">
                    {year.transition_eligibility.reason}
                </span>
            ) : null}
        </>
    );
}

export function AcademicYearsPage() {
    const { capabilities, activeOrg, user } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const setupMode = searchParams.get('setup') === '1';
    const blockedNotice = searchParams.get('blocked') === '1';
    const setupStatusQuery = useAcademicSetupStatus({ enabled: setupMode });
    const { academicYears, loading, createAcademicYear, updateAcademicYear, deleteAcademicYear, setCurrentYear } = useAcademicYears();
    const { curricula, loading: curriculaLoading } = useCurricula({ activeOnly: true });
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
    const [formData, setFormData] = useState<AcademicYearFormData>({
        name: '',
        curriculum: '',
        start_date: '',
        end_date: '',
        is_current: false
    });
    const [saving, setSaving] = useState(false);
    const [modalError, setModalError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
    const [pageError, setPageError] = useState<AppError | null>(null);
    const [transitionYear, setTransitionYear] = useState<AcademicYear | null>(null);
    useEffect(() => {
        if (!canRestoreTransition() || !hasPermission(capabilities, 'academic.years.manage') || !hasPermission(capabilities, 'academic.cohorts.manage_setup') || !hasPermission(capabilities, 'learners.manage_placement')) return;
        const year = academicYears.find(year => year.id === Number(searchParams.get('transitionYear')));
        if (year) setTransitionYear(year);
        function canRestoreTransition() { return rolloverContextMatches(searchParams, activeOrg?.id, user?.id); }
    }, [academicYears, searchParams, activeOrg?.id, user?.id, capabilities]);
    const validationSummaryRef = useRef<HTMLDivElement | null>(null);
    const [setupCurrentYearNotice, setSetupCurrentYearNotice] = useState<{
        yearId: number;
    } | null>(null);
    const setupStatus = setupStatusQuery.data ?? null;
    const setupNoticeYear = setupCurrentYearNotice
        ? academicYears.find((year) => year.id === setupCurrentYearNotice.yearId) ?? null
        : null;
    const setupPageState = getAcademicSetupPageState(setupStatus, 'ACADEMIC_YEAR');
    const hasActiveCurricula = curricula.length > 0;
    const canManageYearTransitions = hasPermission(capabilities, 'academic.years.manage')
        && hasPermission(capabilities, 'academic.cohorts.manage_setup')
        && hasPermission(capabilities, 'learners.manage_placement');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setModalError(null);
        setFieldErrors({});
        try {
            const payload = {
                ...formData,
                curriculum: Number(formData.curriculum),
            };
            let savedYear: AcademicYear;
            if (editingYear) {
                savedYear = await updateAcademicYear(editingYear.id, payload);
            } else {
                savedYear = await createAcademicYear(payload);
            }
            setSetupCurrentYearNotice(null);
            if (setupMode && savedYear.is_current) {
                const refreshedStatus = (await setupStatusQuery.refetch()).data;
                router.push(
                    withAcademicSetupMode(
                        refreshedStatus?.next_action.href ?? '/academic/terms',
                    ),
                );
            }
            if (setupMode && !savedYear.is_current) {
                setSetupCurrentYearNotice({
                    yearId: savedYear.id,
                });
            }
            setIsModalOpen(false);
            resetForm();
        } catch (error: unknown) {
            const resolved = resolveAcademicSetupError(error, {
                action: editingYear ? 'update' : 'create',
            });
            const nextFieldErrors = extractFieldErrors((error as { response?: { data?: unknown } })?.response?.data);
            setFieldErrors(nextFieldErrors);
            if (Object.keys(nextFieldErrors).length === 0) {
                setModalError(resolved.message || getErrorMessage(error));
            }
            window.setTimeout(() => {
                validationSummaryRef.current?.focus();
            }, 0);
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (year: AcademicYear) => {
        setEditingYear(year);
        setModalError(null);
        setFieldErrors({});
        setFormData({
            name: year.name,
            curriculum: year.curriculum ?? '',
            start_date: year.start_date,
            end_date: year.end_date,
            is_current: year.is_current
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (year: AcademicYear) => {
        setPageError(null);
        try {
            const impact = await academicYearAPI.getDeletionImpact(year.id);
            if (!impact.eligible) {
                setPageError(resolveAcademicSetupError({
                    status: 409,
                    code: impact.code,
                    message: impact.reason,
                }, { action: 'delete', entityLabel: 'academic year' }));
                return;
            }
            const removalSummary = impact.removes
                .filter((item) => item.count > 0)
                .map((item) => `${item.count} ${item.label}`)
                .join(', ');
            if (confirm(`Delete "${year.name}"? This will remove ${removalSummary}. This cannot be undone.`)) {
                await deleteAcademicYear(year.id);
            }
        } catch (error: unknown) {
            setPageError(resolveAcademicSetupError(error, {
                action: 'delete',
                entityLabel: 'academic year',
            }));
        }
    };

    const handleSetCurrent = async (id: number) => {
        setPageError(null);
        try {
            await setCurrentYear(id);
        } catch (error: unknown) {
            setPageError(resolveAcademicSetupError(error, {
                action: 'update',
                entityLabel: 'academic year',
            }));
            return;
        }
        setSetupCurrentYearNotice(null);
        if (setupMode) {
            const refreshed = await setupStatusQuery.refetch();
            if (refreshed.error) {
                setPageError({
                    kind: 'unknown',
                    title: 'Academic year was updated.',
                    message: 'The year is current, but the next setup step could not be refreshed. Open Academic Setup to continue.',
                    retryable: true,
                    severity: 'warning',
                    channel: 'banner',
                });
                return;
            }
            router.push(
                withAcademicSetupMode(
                    refreshed.data?.next_action.href ?? '/academic/terms',
                ),
            );
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            curriculum: '',
            start_date: '',
            end_date: '',
            is_current: false
        });
        setEditingYear(null);
        setModalError(null);
        setFieldErrors({});
    };

    const openCreateModal = useCallback(() => {
        if (!hasActiveCurricula) {
            setPageError(resolveAcademicSetupError({
                status: 400,
                message: 'Activate a curriculum first.',
            }, {
                action: 'create',
                entityLabel: 'academic year',
            }));
            return;
        }
        setEditingYear(null);
        setModalError(null);
        setFieldErrors({});
        const curriculumParam = Number(searchParams.get('curriculum') ?? '');
        const safeCurriculum = Number.isInteger(curriculumParam)
            && curriculumParam > 0
            && curricula.some((curriculum) => curriculum.id === curriculumParam)
            ? curriculumParam
            : '';
        setFormData({
            name: '',
            curriculum: safeCurriculum,
            start_date: '',
            end_date: '',
            is_current: false,
        });
        setIsModalOpen(true);
    }, [curricula, hasActiveCurricula, searchParams]);

    const closeModal = useCallback(() => {
        setIsModalOpen(false);
        resetForm();
        if (searchParams.get('action') === 'create') {
            const nextParams = new URLSearchParams(searchParams.toString());
            nextParams.delete('action');
            const query = nextParams.toString();
            router.replace(query ? `/academic/years?${query}` : '/academic/years', { scroll: false });
        }
    }, [router, searchParams]);

    const updateField = useCallback(<K extends keyof AcademicYearFormData>(field: K, value: AcademicYearFormData[K]) => {
        setFormData((current) => ({ ...current, [field]: value }));
        setFieldErrors((current) => {
            if (!current[field as string]) return current;
            const next = { ...current };
            delete next[field as string];
            return next;
        });
        setModalError(null);
    }, []);

    useEffect(() => {
        if (loading || curricula.length === 0 || searchParams.get('action') !== 'create' || isModalOpen) {
            return;
        }
        openCreateModal();
    }, [curricula.length, isModalOpen, loading, openCreateModal, searchParams]);

    if (setupMode && setupStatusQuery.isLoading && !setupStatus) {
        return (
            <div className="py-12 text-center">
                <LoadingSpinner size="md" fullScreen={false} message="Loading academic setup..." showMessage={false} />
                <p className="mt-2 text-gray-600">Loading academic setup...</p>
            </div>
        );
    }

    if (setupMode && setupPageState === 'blocked') {
        return (
            <div className="space-y-6">
                <AcademicSetupGate
                    status={setupStatus}
                    stepKey="ACADEMIC_YEAR"
                    setupMode={setupMode}
                    blockedNotice={blockedNotice}
                />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <AcademicSetupGate
                status={setupStatus}
                stepKey="ACADEMIC_YEAR"
                setupMode={setupMode}
                blockedNotice={blockedNotice}
            />
            {pageError ? (
                <AppErrorBanner error={pageError} onDismiss={() => setPageError(null)} />
            ) : null}
            {setupMode && setupCurrentYearNotice && setupNoticeYear ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm">
                            {setupNoticeYear.can_set_current
                                ? 'Academic year created, but it is not current. Set it as current to continue initial setup.'
                                : `${setupNoticeYear.name} was created for future planning. You can prepare its calendar without making it current.`}
                        </p>
                        {setupNoticeYear.can_set_current ? (
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => handleSetCurrent(setupCurrentYearNotice.yearId)}
                            >
                                <CheckCircle className="h-4 w-4" />
                                Set as current year
                            </Button>
                        ) : (
                            <NextLink href={`/academic/terms?setup=1&planning=1&academic_year=${setupNoticeYear.id}&curriculum=${setupNoticeYear.curriculum ?? ''}`}>
                                <Button type="button" size="sm">Prepare calendar</Button>
                            </NextLink>
                        )}
                    </div>
                </div>
            ) : null}
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-900">Academic Years</h1>
                    <p className="text-gray-600 mt-1">Manage academic year configurations</p>
                </div>
                <Button onClick={openCreateModal} disabled={!hasActiveCurricula || curriculaLoading}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Academic Year
                </Button>
            </div>

            {!hasActiveCurricula && !curriculaLoading ? (
                <Card>
                    <div className="space-y-3 p-5">
                        <div>
                            <h2 className="text-base font-semibold text-gray-900">Activate a curriculum first</h2>
                            <p className="mt-1 text-sm text-gray-600">
                                No curriculum is active for this workspace. Activate a curriculum before configuring the academic year.
                            </p>
                        </div>
                        <NextLink href="/admin/settings?tab=plugins&from=academic-setup">
                            <Button type="button">Choose curriculum</Button>
                        </NextLink>
                    </div>
                </Card>
            ) : null}

            {/* Table */}
            <Card>
                {loading ? (
                    <div className="py-12 text-center">
                        <LoadingSpinner size="md" fullScreen={false} message="Loading academic years..." showMessage={false} />
                        <p className="mt-2 text-gray-600">Loading academic years...</p>
                    </div>
                ) : academicYears.length === 0 ? (
                    <div className="py-12 text-center">
                        <Calendar className="mx-auto h-12 w-12 text-gray-400" />
                        <h3 className="mt-2 text-sm font-medium text-gray-900">No academic years found</h3>
                        <p className="mt-1 text-sm text-gray-500">Get started by adding a new academic year</p>
                        <Button className="mt-4" onClick={openCreateModal} disabled={!hasActiveCurricula}>
                            <Plus className="mr-2 h-4 w-4" />
                            Add Academic Year
                        </Button>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Academic Year</TableHead>
                                <TableHead>Curriculum</TableHead>
                                <TableHead>Period</TableHead>
                                <TableHead>Terms</TableHead>
                                <TableHead>Cohorts</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {academicYears.map((year) => (
                                <TableRow key={year.id}>
                                    <TableCell>
                                        <div>
                                            <div className="font-medium text-gray-900">{year.name}</div>
                                            {year.is_current && (
                                                <Badge variant="green" size="sm" className="mt-1">Current</Badge>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <span className="text-sm text-gray-600">
                                            {year.curriculum_name ?? 'Unassigned'}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <div className="text-sm text-gray-600">
                                            {new Date(year.start_date).toLocaleDateString()} - {new Date(year.end_date).toLocaleDateString()}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="blue">{year.terms_count}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="purple">{year.cohorts_count}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            {!year.is_current && year.can_set_current && (
                                                <Button
                                                    variant="primary"
                                                    size="sm"
                                                    onClick={() => handleSetCurrent(year.id)}
                                                >
                                                    <CheckCircle className="w-4 h-4 mr-1" />
                                                    Set Current
                                                </Button>
                                            )}
                                            {!year.is_current && year.current_eligibility === 'FUTURE' ? (
                                                <NextLink href={`/academic/terms?setup=1&planning=1&academic_year=${year.id}&curriculum=${year.curriculum ?? ''}`}>
                                                    <Button variant="secondary" size="sm">
                                                        Prepare {year.name}
                                                    </Button>
                                                </NextLink>
                                            ) : null}
                                            <AcademicYearTransitionAction
                                                year={year}
                                                canManage={canManageYearTransitions}
                                                onOpen={() => setTransitionYear(year)}
                                            />
                                            {!year.is_current && !year.can_set_current ? (
                                                <span className="max-w-xs text-xs text-gray-500">
                                                    {year.current_ineligibility_reason}
                                                </span>
                                            ) : null}
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleEdit(year)}
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </Button>
                                            {year.deletion.eligible ? (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleDelete(year)}
                                                    className="text-red-600 hover:text-red-700"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            ) : (
                                                <span className="max-w-xs text-xs text-gray-500">
                                                    {year.deletion.reason}
                                                </span>
                                            )}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </Card>

            {/* Create/Edit Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={closeModal}
                title={editingYear ? 'Edit Academic Year' : 'Create Academic Year'}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    {modalError ? (
                        <div ref={validationSummaryRef}>
                            <FormValidationSummary
                                id="academic-year-modal-error"
                                fieldErrors={{ correction: modalError }}
                                title="Correction needed"
                                description=""
                            />
                        </div>
                    ) : null}
                    <Input
                        label="Name"
                        placeholder="e.g., 2024, 2024-2025"
                        value={formData.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        error={fieldErrors.name?.[0]}
                        required
                    />

                    <Select
                        label="Curriculum"
                        value={String(formData.curriculum)}
                        onChange={(e) => updateField('curriculum', e.target.value ? Number(e.target.value) : '')}
                        disabled={Boolean(editingYear) || curriculaLoading}
                        error={fieldErrors.curriculum?.[0]}
                        options={[
                            {
                                value: '',
                                label: curriculaLoading ? 'Loading curricula...' : 'Select curriculum',
                            },
                            ...curricula.map((curriculum) => ({
                                value: String(curriculum.id),
                                label: curriculum.name,
                            })),
                        ]}
                        required
                    />

                    <div className="grid grid-cols-2 gap-4">
                        <Input
                            label="Start Date"
                            type="date"
                            value={formData.start_date}
                            onChange={(e) => updateField('start_date', e.target.value)}
                            error={fieldErrors.start_date?.[0]}
                            required
                        />

                        <Input
                            label="End Date"
                            type="date"
                            value={formData.end_date}
                            onChange={(e) => updateField('end_date', e.target.value)}
                            error={fieldErrors.end_date?.[0]}
                            required
                        />
                    </div>

                    <label className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={formData.is_current}
                            onChange={(e) => updateField('is_current', e.target.checked)}
                            className="rounded border-gray-300"
                        />
                        <span className="text-sm text-gray-700">Set as current academic year</span>
                    </label>

                    <div className="flex justify-end gap-3 pt-4">
                        <Button
                            type="button"
                            variant="primary"
                            onClick={closeModal}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={saving || curriculaLoading}>
                            {saving ? 'Saving...' : editingYear ? 'Update' : 'Create'}
                        </Button>
                    </div>
                </form>
            </Modal>
            {transitionYear ? (
                <AcademicYearTransitionModal
                    destinationYear={transitionYear}
                    academicYears={academicYears}
                    curriculumType={curricula.find((curriculum) => curriculum.id === transitionYear.curriculum)?.curriculum_type ?? ''}
                    onClose={() => { setTransitionYear(null); router.replace('/academic/years', { scroll: false }); }}
                />
            ) : null}
        </div>
    );
}
