import { api } from './api';
import type { PaymentProof, SubmitPaymentProofDto, PaymentReviewDto } from '@/types/payment';

function extractErrorMessage(err: any, fallback: string): Error {
  const serverMsg = err?.response?.data?.message || err?.response?.data?.error;
  if (serverMsg && typeof serverMsg === 'string') {
    return new Error(serverMsg);
  }
  return err instanceof Error ? err : new Error(fallback);
}

export const PaymentService = {
  async checkReference(
    reference: string,
    options?: { provider?: string; numberId?: string | number; gameId?: string | number }
  ): Promise<{
    isUnique: boolean;
    detectedProvider: string | null;
    message: string;
    isPendingForCurrent?: boolean;
  }> {
    const params = new URLSearchParams();
    params.set('reference', reference);
    if (options?.provider) params.set('provider', options.provider);
    if (options?.numberId != null) params.set('numberId', String(options.numberId));
    if (options?.gameId != null) params.set('gameId', String(options.gameId));
    return (await api.get(`/payments/check-reference?${params.toString()}`)).data;
  },

  async submitProof(data: SubmitPaymentProofDto): Promise<PaymentProof> {
    try {
      const targetIds = Array.from(
        new Set(
          [...(data.numberIds ?? []), data.numberId]
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
        )
      );

      // If uploading a raw file object without a pre-uploaded proofUrl, send multipart FormData
      if (data.proof && !data.proofUrl) {
        const formData = new FormData();
        if (targetIds[0]) formData.append('numberId', String(targetIds[0]));
        if (targetIds.length > 0) formData.append('numberIds', JSON.stringify(targetIds));
        formData.append('provider', data.provider);
        formData.append('transactionReference', data.transactionReference);
        formData.append('proof', data.proof as any);

        const res = await api.post<PaymentProof | { paymentProof: PaymentProof }>(
          '/payments/proofs',
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return 'paymentProof' in res.data ? res.data.paymentProof : res.data;
      }

      // Standard JSON payload (with Cloudinary proofUrl)
      const res = await api.post<PaymentProof | { paymentProof: PaymentProof }>(
        '/payments/proofs',
        {
          numberId: targetIds[0],
          numberIds: targetIds,
          provider: data.provider,
          transactionReference: data.transactionReference,
          proofUrl: data.proofUrl,
        }
      );
      return 'paymentProof' in res.data ? res.data.paymentProof : res.data;
    } catch (err) {
      throw extractErrorMessage(err, 'Failed to submit payment proof.');
    }
  },

  async getAll(): Promise<PaymentProof[]> {
    const res = await api.get<PaymentProof[]>('/payments');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getMine(): Promise<PaymentProof[]> {
    const res = await api.get<PaymentProof[]>('/payments/me');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getByNumber(numberId: number): Promise<PaymentProof[]> {
    const res = await api.get<PaymentProof[]>(`/payments/reservations/${numberId}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async verify(id: number, data: PaymentReviewDto = {}): Promise<PaymentProof> {
    try {
      return (await api.patch<PaymentProof>(`/payments/${id}/verify`, data)).data;
    } catch (err) {
      throw extractErrorMessage(err, 'Failed to verify payment proof.');
    }
  },

  async reject(id: number, data: PaymentReviewDto): Promise<PaymentProof> {
    try {
      return (await api.patch<PaymentProof>(`/payments/${id}/reject`, data)).data;
    } catch (err) {
      throw extractErrorMessage(err, 'Failed to reject payment proof.');
    }
  },

  async reportMistake(id: number, data: { reason: string }) {
    return (await api.post(`/payments/${id}/mistake-reports`, data)).data;
  },

  async restoreExpiredReservation(id: number): Promise<unknown> {
    return (await api.post(`/numbers/${id}/restore`)).data;
  },
};