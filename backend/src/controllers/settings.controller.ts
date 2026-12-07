import type { Request, Response } from 'express';
import { z } from 'zod';
import * as settingsService from '../services/settings.service.js';
import { sendSuccess } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

const settingsPatchSchema = z
  .object({
    business: z
      .object({
        companyName: z.string().max(120).optional(),
        supportEmail: z.string().email().optional(),
        storeDomain: z.string().max(200).optional(),
        timezone: z.string().max(60).optional(),
      })
      .partial()
      .optional(),
    ai: z
      .object({
        modelName: z.string().max(120).optional(),
        confidenceThreshold: z.number().min(0).max(1).optional(),
        autoEscalateLowConfidence: z.boolean().optional(),
        strictPromptGuard: z.boolean().optional(),
        maxContextMessages: z.number().int().min(1).max(200).optional(),
      })
      .partial()
      .optional(),
    refundPolicy: z
      .object({
        returnWindowDays: z.number().int().min(0).optional(),
        requireHumanApprovalAbove: z.number().min(0).optional(),
        autoRestockFeePercent: z.number().min(0).max(100).optional(),
        allowPartialRefunds: z.boolean().optional(),
      })
      .partial()
      .optional(),
    escalation: z
      .object({
        slaMinutesCritical: z.number().int().min(1).optional(),
        slaMinutesHigh: z.number().int().min(1).optional(),
        defaultAssignee: z.string().max(120).optional(),
        autoAssignRoundRobin: z.boolean().optional(),
      })
      .partial()
      .optional(),
    notifications: z
      .object({
        emailOnEscalation: z.boolean().optional(),
        emailOnSecurityAlert: z.boolean().optional(),
        slackWebhookEnabled: z.boolean().optional(),
        dailyDigest: z.boolean().optional(),
      })
      .partial()
      .optional(),
  })
  .strict();

export const get = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await settingsService.getSettings());
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const parsed = settingsPatchSchema.parse(req.body);
  const updated = await settingsService.updateSettings(parsed);
  void logAudit({
    actor: req.user,
    action: 'settings.update',
    entity: 'AppSettings',
    metadata: { sections: Object.keys(parsed) },
    req,
  });
  sendSuccess(res, updated);
});
