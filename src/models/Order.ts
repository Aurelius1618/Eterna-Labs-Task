export type OrderStatus =
  | 'pending'
  | 'routing'
  | 'building'
  | 'submitted'
  | 'confirmed'
  | 'failed';

export type DexVenue = 'RAYDIUM' | 'METEORA' | 'MOCK_RAYDIUM' | 'MOCK_METEORA';

export interface Order {
  id: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  status: OrderStatus;
  dex?: DexVenue;
  executedPrice?: number;
  txHash?: string;
  failureReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrderInput {
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
}

export interface OrderStatusUpdate {
  status: OrderStatus;
  dex?: DexVenue;
  executedPrice?: number;
  txHash?: string;
  failureReason?: string | null;
}

