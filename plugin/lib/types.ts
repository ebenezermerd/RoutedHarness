export type Features = {
  rung: number; calls: number; failedCommands: number; failingTests: number;
  repeatedEdits: number; noProgressTurns: number; cleanTurns: number;
  prefixTokens: number; signalsActive: number; promptChars: number; sensitive: string[]; level: "call" | "subtask";
};
export type Advice = { rung: number; confidence: number; why: string };
export interface Engine { name: string; advise(f: Features): Advice }
export type Rung = { rung: number; model: string; effort: string; label: string };
