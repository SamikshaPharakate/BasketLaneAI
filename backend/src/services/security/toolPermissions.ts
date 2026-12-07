import type { Request } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { logAudit } from '../audit.service.js';
import type { UserRole } from '../../types/index.js';

/** Roles the permission layer understands. 'ai' and 'system' are non-human actors. */
export type ActorRole = UserRole | 'ai' | 'system' | 'customer';

export interface ToolActor {
  id?: string;
  email?: string;
  role: ActorRole;
  name?: string;
}

export interface ToolAction<I = unknown, O = unknown> {
  name: string;
  description: string;
  /** Roles permitted to invoke. Empty = any authenticated actor. */
  allowedRoles: ActorRole[];
  /** If true, the action only creates a pending request — a human must approve later. */
  requiresHumanApproval: boolean;
  /** Optional extra authorization predicate (ownership checks, state checks). */
  authorize?: (input: I, actor: ToolActor) => Promise<boolean> | boolean;
  /** Input shape check beyond transport validation. */
  validate?: (input: I) => void;
  execute: (input: I, actor: ToolActor) => Promise<O>;
}

class ToolRegistry {
  private actions = new Map<string, ToolAction<never, never>>();

  register<I, O>(action: ToolAction<I, O>): void {
    this.actions.set(action.name, action as unknown as ToolAction<never, never>);
  }

  get(name: string): ToolAction<never, never> | undefined {
    return this.actions.get(name);
  }

  names(): string[] {
    return [...this.actions.keys()];
  }
}

export const toolRegistry = new ToolRegistry();

export interface ToolResult<O> {
  success: boolean;
  action: string;
  requiresApproval: boolean;
  data?: O;
}

/**
 * Execute a registered tool action with full authorization, validation,
 * approval gating, and audit recording. The AI can only reach actions
 * registered here — it cannot bypass backend authorization.
 */
export async function executeTool<I, O>(
  name: string,
  input: I,
  actor: ToolActor,
  req?: Request,
): Promise<ToolResult<O>> {
  const action = toolRegistry.get(name);
  if (!action) {
    throw ApiError.forbidden(`Unknown or unregistered action: ${name}`);
  }

  // 1. Role authorization
  if (action.allowedRoles.length > 0 && !action.allowedRoles.includes(actor.role)) {
    await recordDenied(name, actor, 'role_not_permitted', req);
    throw ApiError.forbidden('You do not have permission to perform this action');
  }

  // 2. Input validation hook
  try {
    action.validate?.(input as never);
  } catch (err) {
    await recordDenied(name, actor, 'invalid_input', req);
    throw err;
  }

  // 3. Action-specific authorization (e.g. ownership)
  const allowed = await action.authorize?.(input as never, actor);
  if (allowed === false) {
    await recordDenied(name, actor, 'ownership_or_state_denied', req);
    throw ApiError.forbidden('You do not have permission to perform this action');
  }

  // 4. Execute + audit
  const data = (await action.execute(input as never, actor)) as O;
  await logAudit({
    actor: { id: actor.id, email: actor.email, role: actor.role === 'ai' || actor.role === 'system' ? undefined : actor.role },
    action: `tool.${name}`,
    entity: 'ToolAction',
    metadata: { actorRole: actor.role, requiresApproval: action.requiresHumanApproval },
    req,
  });

  return { success: true, action: name, requiresApproval: action.requiresHumanApproval, data };
}

async function recordDenied(name: string, actor: ToolActor, reason: string, req?: Request): Promise<void> {
  await logAudit({
    actor: { id: actor.id, email: actor.email, role: actor.role === 'ai' || actor.role === 'system' ? undefined : actor.role },
    action: `tool.${name}.denied`,
    entity: 'ToolAction',
    metadata: { actorRole: actor.role, reason },
    req,
  });
}
