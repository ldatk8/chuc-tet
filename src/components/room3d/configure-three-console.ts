'use client';

import * as THREE from 'three';

const IGNORED_UPSTREAM_R3F_CLOCK_WARNING =
  'THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.';

const PATCHED_MARKER = Symbol.for('chuc-tet.three-console-patched');

type ThreeConsoleType = 'log' | 'warn' | 'error';
type ThreeConsoleHandler = ((
  type: ThreeConsoleType,
  message: string,
  ...params: unknown[]
) => void) & {
  [PATCHED_MARKER]?: boolean;
};

interface ThreeStackTraceLike {
  isStackTrace?: boolean;
  getError?: (message: string) => Error;
}

/**
 * Filters the known upstream `@react-three/fiber@9` `new THREE.Clock()` deprecation
 * warning emitted on `three@0.183+` via Three.js's official `setConsoleFunction` hook,
 * while forwarding all other Three.js logs, warnings, and errors untouched.
 */
export function configureThreeConsole(): void {
  const existing = THREE.getConsoleFunction() as ThreeConsoleHandler | null;
  if (existing?.[PATCHED_MARKER]) {
    return;
  }

  const handler: ThreeConsoleHandler = (type, message, ...params) => {
    if (type === 'warn' && message === IGNORED_UPSTREAM_R3F_CLOCK_WARNING) {
      return;
    }

    if (existing) {
      existing(type, message, ...params);
      return;
    }

    const firstParam = params[0] as ThreeStackTraceLike | undefined;
    const formatted =
      firstParam?.isStackTrace && typeof firstParam.getError === 'function'
        ? [firstParam.getError(message)]
        : [message, ...params];

    if (type === 'error') {
      console.error(...formatted);
    } else if (type === 'warn') {
      console.warn(...formatted);
    } else {
      console.log(...formatted);
    }
  };

  handler[PATCHED_MARKER] = true;
  THREE.setConsoleFunction(handler);
}
