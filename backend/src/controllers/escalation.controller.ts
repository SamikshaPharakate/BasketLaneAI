import type { Request, Response } from 'express';
import * as escService from '../services/escalation.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await escService.listEscalations(req.query as never);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.getEscalation(req.params.id);
  sendSuccess(res, esc);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.createEscalation(req.body);
  sendCreated(res, esc);
});

export const assign = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.assignEscalation(req.params.id, req.body.agentId, req.user!);
  sendSuccess(res, esc);
});

export const resolve = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.resolveEscalation(req.params.id, req.user!, req.body?.note);
  sendSuccess(res, esc);
});

export const reopen = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.reopenEscalation(req.params.id, req.user!, req.body?.note);
  sendSuccess(res, esc);
});

export const addNote = asyncHandler(async (req: Request, res: Response) => {
  const esc = await escService.addEscalationNote(req.params.id, req.body.content, req.user!);
  sendSuccess(res, esc);
});
