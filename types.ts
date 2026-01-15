export interface CardState {
  bgUrl: string;
  content: string;
  textColor: string;
  fontSize: number;
  fontFamily: string;
  textX: number; // Center X Percentage 0-100
  textY: number; // Center Y Percentage 0-100
  boxWidth: number; // Percentage of container width 0-100
  boxHeight: number; // Percentage of container height 0-100
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface AIGeneratedImage {
  imageUrl: string;
}