import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const PIECE_VALUES: Record<string, number> = {
  p: 10, // Pawn
  n: 30, // Knight
  b: 30, // Bishop
  r: 50, // Rook
  q: 90, // Queen
  k: 1000, // King (though rarely battles)
};

export const PIECE_NAMES: Record<string, string> = {
  p: 'Peão',
  n: 'Cavalo',
  b: 'Bispo',
  r: 'Torre',
  q: 'Rainha',
  k: 'Rei',
};

export const PIECE_IMAGES: Record<string, string> = {
  p: 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg',
  n: 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Chess_ndt45.svg',
  b: 'https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg',
  r: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg',
  q: 'https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg',
  k: 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg',
  P: 'https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg',
  N: 'https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg',
  B: 'https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg',
  R: 'https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg',
  Q: 'https://upload.wikimedia.org/wikipedia/commons/1/15/Chess_qlt45.svg',
  K: 'https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg',
};

export const PIECE_DESCRIPTIONS: Record<string, string> = {
  p: 'um bravo soldado com lança, avançando',
  n: 'um cavalo de guerra selvagem, empinando e coiceando',
  b: 'um clérigo de batalha místico, entoando orações',
  r: 'um golem de pedra maciço, esmagando o chão',
  q: 'uma feiticeira poderosa com magia negra e raios',
  k: 'um rei blindado com espada lendária, gritando',
};

export const PIECE_ACTIONS: Record<string, string[]> = {
  p: ['estoca a lança', 'avança', 'bloqueia com escudo', 'grita'],
  n: ['dá coice', 'atropela', 'relincha furiosamente', 'investe'],
  b: ['entoa', 'lança fogo sagrado', 'reza', 'golpeia com cajado'],
  r: ['esmaga', 'quebra o chão', 'permanece firme', 'ruge'],
  q: ['lança raios', 'congela o tempo', 'comanda', 'explode energia'],
  k: ['corta com espada', 'comanda tropas', 'apara', 'executa'],
};

export type BattleResult = {
  attacker: string;
  defender: string;
  attackerValue: number;
  defenderValue: number;
  winProbability: number;
  winner: 'attacker' | 'defender';
  roll: number;
};

export function calculateBattle(attackerType: string, defenderType: string): BattleResult {
  const attVal = PIECE_VALUES[attackerType.toLowerCase()] || 10;
  const defVal = PIECE_VALUES[defenderType.toLowerCase()] || 10;
  
  // Base probability calculation
  // If equal, 50/50.
  // If Attacker is stronger, odds increase.
  // If Defender is stronger, odds decrease.
  
  // Sigmoid-like or Ratio based?
  // Simple ratio: Attacker / (Attacker + Defender)
  // Example: Queen (90) vs Pawn (10) -> 90 / 100 = 90% win rate for Queen.
  // Example: Pawn (10) vs Queen (90) -> 10 / 100 = 10% win rate for Pawn.
  
  // Let's add a small "chaos" factor or base chance so nothing is 0% or 100% (except maybe King?)
  // Actually the ratio method works well for "realistic" feel.
  
  const total = attVal + defVal;
  const winProbability = attVal / total;
  
  const roll = Math.random();
  const winner = roll < winProbability ? 'attacker' : 'defender';
  
  return {
    attacker: attackerType,
    defender: defenderType,
    attackerValue: attVal,
    defenderValue: defVal,
    winProbability,
    winner,
    roll
  };
}
