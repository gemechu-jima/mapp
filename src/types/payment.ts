export type PaymentProvider =
  | "CBE"
  | "TELEBIRR"
  | "CBE_BIRR"
  | "AWASH"
  | "DASHEN"
  | "OTHER";

export type PaymentStatus = "UNDER_REVIEW" | "VERIFIED" | "REJECTED";

export interface PaymentProof {
  id: number;
  numberId?: number | null;
  numberIds?: number[];
  userId: number;
  gameId: number;
  amount: number | string;
  provider: PaymentProvider | string;
  transactionReference: string;
  proofUrl: string;
  status: PaymentStatus;
  reviewNote?: string | null;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  user?: {
    id: number;
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
  } | null;
  game?: {
    id: number;
    title: string;
    numberPrice?: number | string;
  } | null;
  number?: {
    id: number;
    number: number;
    status: string;
  } | null;
}

export interface SubmitPaymentProofDto {
  numberId?: number;
  numberIds?: number[];
  provider: PaymentProvider | string;
  transactionReference: string;
  proofUrl?: string;
  proof?: { uri: string; name: string; type: string } | File;
}

export interface PaymentReviewDto {
  note?: string;
  reason?: string;
}
