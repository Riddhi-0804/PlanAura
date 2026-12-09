import { Router } from 'express';
import { type AuthenticatedRequest, requireAuth } from '../auth.ts';
import { formatFriendlyAIError, NotFoundError, sendErrorResponse } from '../errors.ts';
import {
  ChatRequestSchema,
  GenerateEventRequestSchema,
  PatchEventPlanRequestSchema,
  validateRequestPayload,
} from '../schemas.ts';
import {
  applyChatModificationToWorkspace,
  importEventFromPayload,
  patchWorkspacePlan,
  type PipelineCheckpoint,
  type PipelineStep,
  runEventGenerationPipeline,
} from '../services/eventService.ts';
import { deleteEventWorkspace, getEventWorkspace, listUserEvents } from '../store.ts';

/**
 * Express router for authenticated event workspace CRUD, imports, SSE generation, and AI chat updates.
 */
export function createEventRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (req: AuthenticatedRequest, res) => {
    try {
      const events = listUserEvents(req.user!.id);
      res.json({ events });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.get('/:id', (req: AuthenticatedRequest, res) => {
    try {
      const eventId = String(req.params.id ?? '');
      const workspace = getEventWorkspace(eventId, req.user!.id);
      if (!workspace) {
        throw new NotFoundError('Event workspace not found.');
      }
      res.json(workspace);
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.delete('/:id', (req: AuthenticatedRequest, res) => {
    try {
      const eventId = String(req.params.id ?? '');
      const deleted = deleteEventWorkspace(eventId, req.user!.id);
      if (!deleted) {
        throw new NotFoundError('Event workspace not found.');
      }
      res.json({ ok: true });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.patch('/:id/plan', (req: AuthenticatedRequest, res) => {
    try {
      const eventId = String(req.params.id ?? '');
      const patch = validateRequestPayload(PatchEventPlanRequestSchema, req.body);
      const updated = patchWorkspacePlan(eventId, req.user!.id, patch);
      res.json(updated);
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.post('/import', (req: AuthenticatedRequest, res) => {
    try {
      const workspace = importEventFromPayload(req.user!.id, req.body);
      res.status(201).json(workspace);
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.post('/generate', async (req: AuthenticatedRequest, res) => {
    let input;
    try {
      input = validateRequestPayload(GenerateEventRequestSchema, req.body);
    } catch (err) {
      sendErrorResponse(res, err);
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (type: string, payload: unknown) => {
      res.write(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    let currentStage: PipelineStep = 'mastermind';

    try {
      const workspace = await runEventGenerationPipeline(
        req.user!.id,
        {
          eventType: input.eventType,
          eventDate: input.eventDate,
          totalBudget: input.totalBudget,
          currency: input.currency,
          guestCount: input.guestCount,
          notes: input.notes,
          resumeFrom: input.resumeFrom,
          checkpoint: input.checkpoint as PipelineCheckpoint | undefined,
        },
        (stepPayload) => sendEvent('agent_step', stepPayload),
        {
          onStageChange: (stage) => {
            currentStage = stage;
          },
        },
      );

      sendEvent('complete', workspace);
      res.end();
    } catch (err) {
      const friendly = formatFriendlyAIError(err);
      sendEvent('pipeline_error', {
        error: friendly.message,
        failedStep: currentStage,
        statusCode: friendly.statusCode,
      });
      res.end();
    }
  });

  router.post('/:id/chat', async (req: AuthenticatedRequest, res) => {
    try {
      const eventId = String(req.params.id ?? '');
      const { message } = validateRequestPayload(ChatRequestSchema, req.body);
      const updatedWorkspace = await applyChatModificationToWorkspace(
        eventId,
        req.user!.id,
        message,
      );
      res.json(updatedWorkspace);
    } catch (err) {
      if (err instanceof NotFoundError) {
        sendErrorResponse(res, err);
        return;
      }
      if (err instanceof Error && err.name === 'ValidationError') {
        sendErrorResponse(res, err);
        return;
      }
      const friendly = formatFriendlyAIError(err);
      res.status(friendly.statusCode).json({ error: friendly.message });
    }
  });

  return router;
}
