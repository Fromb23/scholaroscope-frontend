'use client';

import { useEffect, useRef, useState } from 'react';
import { resolveAcademicSetupError, type AppError } from '@/app/core/errors';
import { createClientMutationId } from '@/app/core/lib/clientMutationId';
import { placementAPI, type ConfigurationAction, type PlacementReceipt, type PlacementSchool, type PlacementSnapshot } from './placementApi';

export function usePlacementSetup(enrollmentId: number, initialPlacementId: number | null, refreshLobby: () => void) {
  const [placementId, setPlacementId] = useState(initialPlacementId);
  const [snapshot, setSnapshot] = useState<PlacementSnapshot | null>(null);
  const [error, setError] = useState<AppError>();
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<(() => void) | null>(null);
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const mounted = useRef(false);
  const running = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (placementId === null) return;
    let current = true;
    placementAPI.snapshot(placementId).then(value => {
      if (current && value.placement_id === placementId) setSnapshot(value);
    }).catch(reason => {
      if (current) setError(resolveAcademicSetupError(reason, { action: 'load', entityLabel: 'placement' }));
    });
    return () => { current = false; };
  }, [placementId, reload]);

  function refresh() {
    setSnapshot(null);
    setReload(value => value + 1);
  }

  function run(request: () => Promise<PlacementReceipt>, success: string, updateLobby = false) {
    if (running.current || !mounted.current) return;
    running.current = true;
    setBusy(true);
    setError(undefined);
    setNotice('');
    void request().then(result => {
      if (!mounted.current) return;
      setRetry(null);
      setNotice(result.mutation?.replayed ? 'The earlier submission was accepted. Showing the latest placement.' : success);
      if (result.placement_id !== undefined && result.placement_id !== placementId) {
        setSnapshot(null);
        setPlacementId(result.placement_id);
      } else {
        refresh();
      }
      if (updateLobby) refreshLobby();
    }).catch(reason => {
      if (!mounted.current) return;
      const resolved = resolveAcademicSetupError(reason, { action: 'save', entityLabel: 'placement' });
      setError(resolved);
      const uncertain = ['network', 'server', 'unknown'].includes(resolved.kind)
        || resolved.rawStatus === 429 || resolved.rawStatus === 408
        || resolved.serverCode === 'academic_configuration_retry_required';
      setRetry(uncertain ? () => () => run(request, success, updateLobby) : null);
      if (!uncertain && (resolved.kind === 'permission' || resolved.kind === 'authentication'
        || resolved.kind === 'not_found' || resolved.kind === 'tenant_scope'
        || resolved.serverCode === 'tp_placement_inactive' || resolved.serverCode === 'tp_academic_period_unavailable')) {
        refresh();
        refreshLobby();
      }
      if (resolved.serverCode === 'academic_configuration_revision_conflict'
        || resolved.serverCode === 'academic_configuration_conflict') refresh();
    }).finally(() => {
      running.current = false;
      if (mounted.current) setBusy(false);
    });
  }

  function begin(school: PlacementSchool) {
    if (placementId !== null || retry) return;
    run(() => placementAPI.begin(enrollmentId, school), 'Placement school saved.', true);
  }

  function configure(action: ConfigurationAction, data: Record<string, unknown>) {
    if (!snapshot || snapshot.activated_at || retry) return;
    const command = { operation_id: createClientMutationId('tp-setup'), expected_revision: snapshot.revision, action, data };
    run(() => placementAPI.configure(snapshot.placement_id, command),
      action === 'validate' ? 'Placement configuration validated.' : 'Placement configuration saved.', action === 'validate');
  }

  function activate() {
    if (!snapshot?.validated_at || snapshot.activated_at || retry) return;
    const command = { operation_id: createClientMutationId('tp-activate'), expected_revision: snapshot.revision };
    run(() => placementAPI.activate(snapshot.placement_id, command), 'Placement activated. Academic configuration is locked.', true);
  }

  function reassign(school: PlacementSchool, reason: string) {
    if (!snapshot || retry) return;
    const command = { operation_id: createClientMutationId('tp-reassign'), expected_revision: snapshot.revision, school, reason };
    run(() => placementAPI.reassign(snapshot.placement_id, command), 'School reassigned. Set up the new placement environment.', true);
  }

  return { placementId, snapshot, error, busy, retry, notice, refresh, begin, configure, activate, reassign };
}
