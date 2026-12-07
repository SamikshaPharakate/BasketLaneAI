import type { Request, Response } from 'express';
import * as escService from '../services/escalation.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import { notifyUser } from '../services/notification.service.js';
import { assertOwnership } from '../utils/ownership.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await escService.listEscalations(req.query as never, req.user);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.getEscalation(req.params.id, req.user);
  sendSuccess(res, esc);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  // Customers may only escalate on their own behalf
  await assertOwnership(req.body.customerEmail, req, 'escalation');
  const esc = await escService.createEscalation(req.body);
  void logAudit({ actor: req.user, action: 'escalation.create', entity: 'Escalation', entityId: esc._id?.toString(), metadata: { priority: esc.priority }, req });
  sendCreated(res, esc);
});

export const assign = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.assignEscalation(req.params.id, req.body.agentId, req.user!);
  void logAudit({ actor: req.user, action: 'escalation.assign', entity: 'Escalation', entityId: esc._id?.toString(), metadata: { agentId: req.body.agentId }, req });
  sendSuccess(res, esc);
});

export const resolve = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.resolveEscalation(req.params.id, req.user!, req.body?.note);
  void logAudit({ actor: req.user, action: 'escalation.resolve', entity: 'Escalation', entityId: esc._id?.toString(), req });
  void notifyUser(undefined, 'escalation', 'Escalation resolved', `Escalation for ${esc.customerName} resolved by ${req.user!.name}`, '/escalations');
  sendSuccess(res, esc);
});

export const reopen = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.reopenEscalation(req.params.id, req.user!, req.body?.note);
  void logAudit({ actor: req.user, action: 'escalation.reopen', entity: 'Escalation', entityId: esc._id?.toString(), req });
  void notifyUser(undefined, 'escalation', 'Escalation reopened', `Escalation for ${esc.customerName} was reopened`, '/escalations');
  sendSuccess(res, esc);
});

export const addNote = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.addEscalationNote(req.params.id, req.body.content, req.user!);
  sendSuccess(res, esc);
});
