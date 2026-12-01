export type DrawStatus = 'COMPLETED' | 'VOID';

export interface DrawWinner {
  place: number;
  tierName: string;
  pct: number;
  numberId: number;
  number: number;
  userId: number | null;
  displayName: string;
  prizeAmount: number;
}

export interface DrawResponse {
  id: number;
  gameId: number;
  gameTitle?: string;
  gameTotalNumbers?: number | null;
  numberPrice?: number | string | null;
  status: DrawStatus;
  winners: DrawWinner[];
  confirmedCount: number;
  totalSales: number;
  commissionAmount: number;
  prizePool: number;
  seedHash: string;
  seedRevealed: string;
  drawnBy?: number;
  voidReason?: string | null;
  voidedBy?: number | null;
  voidedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface VoidDrawDto {
  reason?: string;
}

export interface ConfirmedReservation {
  id: number;
  numberId?: number;
  number?: number;
  userId: number;
  gameId: number;
  reservedAt?: string | null;
  confirmedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: number;
    phoneNumber?: string;
    username?: string;
    firstName?: string;
    lastName?: string;
    role?: string;
  };
}