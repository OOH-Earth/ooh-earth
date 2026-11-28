import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { handleSubmitOffline } from './handler.ts';
import { recordOperationalHealth } from './operationalState.ts';

Deno.serve((req) =>
  handleSubmitOffline(req, {
    createClientFromRequest,
    slotIds: (Deno.env.get('SUBMISSION_SLOTS') ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
    recordHealth: (outcome, durationMs, errorCode) =>
      recordOperationalHealth(req, 'submitOffline', outcome, durationMs, {
        createClientFromRequest,
        error_code: errorCode,
      }),
  }),
);
