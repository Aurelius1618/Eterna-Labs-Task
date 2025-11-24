import { z } from 'zod';

export const SUPPORTED_TOKENS = ['SOL', 'USDC', 'RAY', 'USDT'] as const;

export const marketOrderSchema = z
  .object({
    tokenIn: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => SUPPORTED_TOKENS.includes(val as (typeof SUPPORTED_TOKENS)[number]), {
        message: 'Unsupported tokenIn'
      }),
    tokenOut: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => SUPPORTED_TOKENS.includes(val as (typeof SUPPORTED_TOKENS)[number]), {
        message: 'Unsupported tokenOut'
      }),
    amountIn: z.coerce.number().positive('amountIn must be greater than zero')
  })
  .refine((data) => data.tokenIn !== data.tokenOut, {
    message: 'tokenIn and tokenOut must differ'
  });

export type MarketOrderSchema = z.infer<typeof marketOrderSchema>;

