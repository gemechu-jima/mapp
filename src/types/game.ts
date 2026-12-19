export enum GameStatus {
  PENDING = "PENDING",
  ACTIVE = "ACTIVE",
  DRAWING = "DRAWING",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export interface GameIdProps {
  gameId: number;
}

export interface PrizeDistribution {
  first: number;
  second: number;
  third: number;
  fourth?: number;
}

export interface Game {
  id: number;
  title: string;
  totalNumbers: number;
  status: GameStatus;
  numberPrice: number;
  maxNumbersPerPlayer: number;
  reservationMinutes: number;
  commissionPercent: number;
  prizeDistribution: PrizeDistribution;
  minConfirmedToDraw: number;
  drawAt: string | null;
  autoDraw: boolean;
  onePrizePerPlayer: boolean;
  salesClosedAt: string | null;
  imageUrl?: string | null;
  seedHash?: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface EditableGame {
  id: number;
  title: string;
  totalNumbers?: number;
  numberPrice?: number | string;
  maxNumbersPerPlayer?: number;
  reservationMinutes?: number;
  commissionPercent?: number | string;
  minConfirmedToDraw?: number;
  drawAt?: string | null;
  autoDraw?: boolean;
  onePrizePerPlayer?: boolean;
  salesClosedAt?: string | null;
  imageUrl?: string | null;
  prizeDistribution?: Partial<PrizeDistribution>;
}

export interface CreateGameDto {
  title: string;
  totalNumbers: number;
  numberPrice: number;
  maxNumbersPerPlayer: number;
  reservationMinutes: number;
  commissionPercent: number;
  prizeDistribution: PrizeDistribution;
  minConfirmedToDraw: number;
  drawAt?: string | null;
  autoDraw?: boolean;
  onePrizePerPlayer?: boolean;
  createdBy?: number | string;
}

export interface ResponseGame {
  data: Game[];
  status: 200;
  message: "successfully";
}
