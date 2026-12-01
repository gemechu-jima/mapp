import { api } from "./api";
import type { DrawResponse, VoidDrawDto } from "@/types/draw";

function extractErrorMessage(err: any, fallback: string): Error {
  const serverMsg = err?.response?.data?.message || err?.response?.data?.error;
  if (serverMsg && typeof serverMsg === "string") {
    return new Error(serverMsg);
  }
  return err instanceof Error ? err : new Error(fallback);
}

export const DrawService = {
  async drawNow(gameId: number): Promise<DrawResponse> {
    try {
      return (await api.post<DrawResponse>(`/draws/game/${gameId}/draw-now`))
        .data;
    } catch (err) {
      throw extractErrorMessage(err, "Could not run the draw.");
    }
  },

  async voidDraw(
    drawId: number,
    data: VoidDrawDto = {},
  ): Promise<DrawResponse> {
    try {
      return (await api.post<DrawResponse>(`/draws/${drawId}/void`, data)).data;
    } catch (err) {
      throw extractErrorMessage(err, "Could not void this draw.");
    }
  },

  async getOfficialResults(gameId: number): Promise<DrawResponse[]> {
    const res = await api.get<DrawResponse[]>(`/draws/game/${gameId}/results`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async getByGame(gameId: number): Promise<DrawResponse[]> {
    return this.getOfficialResults(gameId);
  },

  async getDrawHistory(): Promise<DrawResponse[]> {
    const res = await api.get<DrawResponse[]>("/draws/history");
    return Array.isArray(res.data) ? res.data : [];
  },

  async resetGame(gameId: number): Promise<void> {
    try {
      await api.delete(`/draws/game/${gameId}`);
    } catch (err) {
      throw extractErrorMessage(err, "Could not reset game draw.");
    }
  },
};
