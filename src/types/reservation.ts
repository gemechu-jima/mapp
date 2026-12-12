import type { User } from './user';
import type { NumberStatus, ReserveNumberDto } from './number';

export const ReservationStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
} as const;

export type ReservationStatus = (typeof ReservationStatus)[keyof typeof ReservationStatus];

export interface ReservationNumber {
  id: number;
  number: number;
  status: NumberStatus | string;
}

export interface ReservationResponse {
  id: number;
  userId: number;
  numberId: number;
  gameId: number;
  status: ReservationStatus;
  reservedAt?: string | null;
  confirmedAt?: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt?: string;
  user?: Partial<User> & { name?: string };
  number?: ReservationNumber;
  gameTitle?: string;
  numberPrice?: number | null;
  game?: { id: number; title?: string; numberPrice?: number | null };
}

export type Reservation = ReservationResponse;

// Reuse ReserveNumberDto directly instead of duplicating fields
export type CreateReservationDto = ReserveNumberDto;