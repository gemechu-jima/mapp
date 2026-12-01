import { api } from './api';
import { GameStatus, type CreateGameDto, type EditableGame, type Game } from '@/types/game';

function normalizeGame(raw: any): Game {
  if (!raw || typeof raw !== 'object') return raw;
  return {
    ...raw,
    totalNumbers: Number(raw.totalNumbers ?? 50),
    numberPrice: Number(raw.numberPrice ?? 100),
    maxNumbersPerPlayer: Number(raw.maxNumbersPerPlayer ?? 10),
    reservationMinutes: Number(raw.reservationMinutes ?? 10),
    commissionPercent: Number(raw.commissionPercent ?? 10),
    minConfirmedToDraw: Number(raw.minConfirmedToDraw ?? 30),
    autoDraw: Boolean(raw.autoDraw),
    onePrizePerPlayer: raw.onePrizePerPlayer !== undefined ? Boolean(raw.onePrizePerPlayer) : true,
    salesClosedAt: raw.salesClosedAt ?? null,
    drawAt: raw.drawAt ?? null,
    seedHash: raw.seedHash ?? null,
  };
}

export const GameService = {
  async create(data: CreateGameDto): Promise<Game> {
    const res = await api.post<Game>('/games', data);
    return normalizeGame(res.data);
  },

  async getAll(): Promise<Game[]> {
    const response = await api.get<Game[] | { success?: boolean; data?: Game[] }>('/games');
    const payload = response.data as Game[] | { success?: boolean; data?: Game[] };
    const list = Array.isArray(payload) ? payload : (payload.data ?? []);
    return list.map(normalizeGame);
  },

  async getById(id: number): Promise<Game> {
    const res = await api.get<Game>(`/games/${id}`);
    return normalizeGame(res.data);
  },

  async update(id: number, data: Partial<Game> | Partial<EditableGame>): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}`, data);
    return normalizeGame(res.data);
  },

  async updateFull(id: number | string, payload: Partial<Game> | Record<string, any>): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}`, payload);
    return normalizeGame(res.data);
  },

  async closeSales(id: number | string): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}`, {
      salesClosedAt: new Date().toISOString(),
    });
    return normalizeGame(res.data);
  },

  async activeGame(id: number): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}/active`);
    return normalizeGame(res.data);
  },

  async closeGame(id: number): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}/close`);
    return normalizeGame(res.data);
  },

  async cancel(id: number): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}/cancel`);
    return normalizeGame(res.data);
  },

  async pending(id: number): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}/pending`);
    return normalizeGame(res.data);
  },

  async drawing(id: number): Promise<Game> {
    const res = await api.patch<Game>(`/games/${id}/drawing`);
    return normalizeGame(res.data);
  },

  async deleteGame(id: number): Promise<void> {
    await api.delete(`/games/${id}`);
  },

  async remove(id: number | string): Promise<void> {
    await api.delete(`/games/${id}`);
  },

  async updateStatus(id: number | string, status: GameStatus): Promise<Game> {
    const numericId = Number(id);

    switch (status) {
      case GameStatus.ACTIVE:
        return this.activeGame(numericId);
      case GameStatus.COMPLETED:
        return this.closeGame(numericId);
      case GameStatus.CANCELLED:
        return this.cancel(numericId);
      case GameStatus.PENDING:
        return this.pending(numericId);
      case GameStatus.DRAWING:
        return this.drawing(numericId);
      default:
        throw new Error(`Unsupported status transition: ${status}`);
    }
  },
};