'use client';

import { useRef, useSyncExternalStore } from 'react';
import {
  OptimisticViewState,
  OptimisticWorkspaceEngine,
} from '../lib/optimistic-workspace-engine';

export function useOptimisticWorkspace(opts?: {
  onNotFoundRefresh?: () => void | Promise<void>;
}): {
  engine: OptimisticWorkspaceEngine;
  state: OptimisticViewState;
} {
  const onNotFoundRef = useRef(opts?.onNotFoundRefresh);
  onNotFoundRef.current = opts?.onNotFoundRefresh;

  const engineRef = useRef<OptimisticWorkspaceEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new OptimisticWorkspaceEngine({
      onNotFoundRefresh: () => onNotFoundRef.current?.(),
    });
  }

  const engine = engineRef.current;
  const state = useSyncExternalStore(
    engine.subscribe,
    engine.getSnapshot,
    engine.getSnapshot,
  );

  return { engine, state };
}
