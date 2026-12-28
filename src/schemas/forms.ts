import { z } from 'zod';

export const quickSipSchema = z.object({
  monthlyAmount: z
    .number({ error: 'Enter a valid amount' })
    .finite('Enter a valid amount')
    .min(500, 'Minimum monthly SIP is ₹500')
    .max(10000000, 'Maximum monthly SIP is ₹1,00,00,000'),
  years: z
    .number({ error: 'Enter valid years' })
    .finite('Enter valid years')
    .min(1, 'Enter at least 1 year')
    .max(50, 'Maximum horizon is 50 years'),
  expectedReturnPct: z
    .number({ error: 'Enter a valid return rate' })
    .finite('Enter a valid return rate')
    .min(0, 'Return cannot be negative')
    .max(30, 'Use a realistic assumption up to 30% p.a.'),
});

export type QuickSipFormValues = z.infer<typeof quickSipSchema>;

export const contactInquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name').max(100),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^[+\d\s()-]{8,20}$/.test(val), 'Enter a valid phone number'),
  topic: z.enum([
    'Mutual Fund Research',
    'Calculators & Tools',
    'Portfolio X-Ray',
    'Data Accuracy Report',
    'General Inquiry',
  ]),
  message: z.string().trim().min(10, 'Please include at least 10 characters').max(1500),
});

export type ContactInquiryValues = z.infer<typeof contactInquirySchema>;

export const searchSchema = z.object({
  query: z.string().trim().max(120),
});
