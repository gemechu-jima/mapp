import { NumberService } from './number.service';
import type { GameNumber } from '@/types/number';
import type { ReservationResponse, CreateReservationDto } from '@/types/reservation';

function toReservationResponse(n: GameNumber): ReservationResponse {
  const status = n.status === 'RESERVED' ? 'PENDING' : n.status;
  return {
    id: n.id,
    userId: n.userId ?? 0,
    numberId: n.numberId || n.id,
    gameId: n.gameId,
    status: status as ReservationResponse['status'],
    reservedAt: n.reservedAt ?? null,
    confirmedAt: n.confirmedAt ?? null,
    expiresAt: n.expiresAt ?? null,
    createdAt: n.createdAt || new Date().toISOString(),
    updatedAt: n.updatedAt,
    user: n.user ?? undefined,
    number: {
      id: n.id,
      number: n.number,
      status: n.status,
    },
    gameTitle: n.gameTitle,
    numberPrice: (n as any).numberPrice ?? (n as any).game?.numberPrice ?? null,
    game: (n as any).game ?? undefined,
  };
}

export const ReservationService = {
  async createReservation(data: CreateReservationDto): Promise<ReservationResponse> {
    const res = await NumberService.reserve(data);
    return toReservationResponse(res);
  },

  async reserve(data: CreateReservationDto): Promise<ReservationResponse> {
    const res = await NumberService.reserve(data);
    return toReservationResponse(res);
  },

  async getAll(): Promise<ReservationResponse[]> {
    const list = await NumberService.getAllActive();
    return list.map(toReservationResponse);
  },

  async getByGame(gameId: number): Promise<ReservationResponse[]> {
    const list = await NumberService.getReservedByGame(gameId);
    return list.map(toReservationResponse);
  },

  async getConfirmedByGame(gameId: number): Promise<ReservationResponse[]> {
    const list = await NumberService.getConfirmedByGame(gameId);
    return list.map(toReservationResponse);
  },

  async getByUser(userId: number | string): Promise<ReservationResponse[]> {
    const list = await NumberService.getByUser(userId);
    return list.map(toReservationResponse);
  },

  async getMine(): Promise<ReservationResponse[]> {
    const list = await NumberService.getMine();
    return list.map(toReservationResponse);
  },

  async getPublic(): Promise<ReservationResponse[]> {
    const list = await NumberService.getAllActive();
    return list.map(toReservationResponse);
  },

  async confirm(id: number): Promise<ReservationResponse> {
    const res = await NumberService.confirm(id);
    return toReservationResponse(res);
  },

  async cancel(id: number): Promise<ReservationResponse> {
    const res = await NumberService.cancel(id);
    return toReservationResponse(res);
  },

  async restoreExpired(id: number): Promise<ReservationResponse> {
    const res = await NumberService.restore(id);
    return toReservationResponse(res);
  },
};