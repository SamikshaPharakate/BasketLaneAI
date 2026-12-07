import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid work email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['admin', 'agent']),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().min(2, 'Full name must be at least 2 characters'),
    email: z.string().email('Enter a valid work email address'),
    department: z.string().min(2, 'Department is required'),
    role: z.enum(['admin', 'agent']),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const articleSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  category: z.enum([
    'Shipping & Delivery',
    'Refunds & Billing',
    'Returns & Cancellations',
    'Account & Security',
    'Product & Warranty',
  ]),
  summary: z.string().min(12, 'Summary must be at least 12 characters'),
  content: z.string().min(30, 'Article body must be at least 30 characters'),
  tags: z.string().min(2, 'Provide at least one comma-separated tag'),
  status: z.enum(['Published', 'Draft']),
});

export type ArticleFormValues = z.infer<typeof articleSchema>;

export const escalationNoteSchema = z.object({
  content: z.string().min(4, 'Internal note must be at least 4 characters').max(600, 'Max 600 characters'),
});

export type EscalationNoteValues = z.infer<typeof escalationNoteSchema>;

export const teamMemberSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email required'),
  role: z.enum(['admin', 'agent']),
  department: z.string().min(2, 'Department is required'),
});

export type TeamMemberFormValues = z.infer<typeof teamMemberSchema>;

export const settingsSchema = z.object({
  business: z.object({
    companyName: z.string().min(2, 'Company name is required'),
    supportEmail: z.string().email('Valid support email required'),
    storeDomain: z.string().min(3, 'Store domain is required'),
    timezone: z.string().min(2, 'Timezone is required'),
  }),
  ai: z.object({
    modelName: z.string().min(2),
    confidenceThreshold: z.coerce.number().min(0.3).max(0.99),
    autoEscalateLowConfidence: z.boolean(),
    strictPromptGuard: z.boolean(),
    maxContextMessages: z.coerce.number().int().min(4).max(50),
  }),
  refundPolicy: z.object({
    returnWindowDays: z.coerce.number().int().min(1).max(365),
    requireHumanApprovalAbove: z.coerce.number().min(0).max(10000),
    autoRestockFeePercent: z.coerce.number().min(0).max(50),
    allowPartialRefunds: z.boolean(),
  }),
  escalation: z.object({
    slaMinutesCritical: z.coerce.number().int().min(5).max(1440),
    slaMinutesHigh: z.coerce.number().int().min(10).max(2880),
    defaultAssignee: z.string().min(2),
    autoAssignRoundRobin: z.boolean(),
  }),
  notifications: z.object({
    emailOnEscalation: z.boolean(),
    emailOnSecurityAlert: z.boolean(),
    slackWebhookEnabled: z.boolean(),
    dailyDigest: z.boolean(),
  }),
});

export type SettingsFormValues = z.infer<typeof settingsSchema>;
