import { z } from 'zod';

export const caseFormSchema = z.object({
  personName: z.string().min(2, 'Person name must be at least 2 characters').max(120),
  age: z.number().int().min(0).max(120).optional(),
  gender: z.enum(['male', 'female', 'other', 'unknown']).optional(),
  heightCm: z.number().int().min(0).max(300).optional(),
  clothing: z.string().max(500).optional(),
  bag: z.string().max(300).optional(),
  distinguishingMarks: z.string().max(500).optional(),
  priority: z.enum(['normal', 'high', 'critical']),
  autoVerify: z.boolean(),
  allowTraining: z.boolean(),
  lastSeenPlaceText: z.string().max(240).optional(),
  lastSeenLat: z.number().min(-90).max(90).optional(),
  lastSeenLng: z.number().min(-180).max(180).optional(),
  lastSeenTime: z.string().optional(),
  reporterName: z.string().max(120).optional(),
  reporterPhone: z.string().max(40).optional(),
  reporterRelation: z.string().max(80).optional(),
});

export type CaseFormValues = z.infer<typeof caseFormSchema>;
