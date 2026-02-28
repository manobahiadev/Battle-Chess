import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Chess, Square, Move } from 'chess.js';
import { cn, PIECE_IMAGES } from '../utils/gameLogic';
import { motion } from 'motion/react';

interface ChessBoardProps {
  game: Chess;
  onMove: (from: string, to: string) => void;
  validMoves: string[];
  selectedSquare: string | null;
  onSquareClick: (square: string) => void;
  lastMove: { from: string; to: string } | null;
  boardOrientation: 'white' | 'black';
}

export function ChessBoard({ 
  game, 
  onMove, 
  validMoves, 
  selectedSquare, 
  onSquareClick,
  lastMove,
  boardOrientation = 'white'
}: ChessBoardProps) {
  const board = game.board();
  
  // Flip board if playing as black (not implemented fully yet, defaulting to white view)
  const displayBoard = boardOrientation === 'white' ? board : [...board].reverse().map(row => [...row].reverse());

  const getSquareColor = (row: number, col: number) => {
    const isEvenRow = row % 2 === 0;
    const isEvenCol = col % 2 === 0;
    return (isEvenRow && !isEvenCol) || (!isEvenRow && isEvenCol) 
      ? 'bg-[#769656]' // Dark square (Greenish)
      : 'bg-[#eeeed2]'; // Light square (Cream)
  };

  const isSquareSelected = (square: string) => selectedSquare === square;
  const isSquareValid = (square: string) => validMoves.includes(square);
  const isLastMove = (square: string) => lastMove && (lastMove.from === square || lastMove.to === square);

  return (
    <div className="aspect-square w-full max-w-[600px] mx-auto select-none shadow-2xl rounded-sm overflow-hidden border-4 border-zinc-800">
      <div className="grid grid-rows-8 h-full">
        {displayBoard.map((row, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-8">
            {row.map((piece, colIndex) => {
              // Calculate actual square notation (e.g., "a1", "h8")
              // If orientation is white: row 0 is rank 8, col 0 is file a
              const rank = boardOrientation === 'white' ? 8 - rowIndex : rowIndex + 1;
              const file = boardOrientation === 'white' ? String.fromCharCode(97 + colIndex) : String.fromCharCode(104 - colIndex);
              const square = `${file}${rank}` as Square;
              
              const isSelected = isSquareSelected(square);
              const isValid = isSquareValid(square);
              const isLast = isLastMove(square);
              const isCapture = isValid && piece !== null;

              return (
                <div
                  key={square}
                  onClick={() => onSquareClick(square)}
                  className={cn(
                    "relative flex items-center justify-center cursor-pointer",
                    getSquareColor(rowIndex, colIndex),
                    isSelected && "bg-[#baca44]", // Highlight selected
                    isLast && "bg-[#f5f682]" // Highlight last move
                  )}
                >
                  {/* Rank/File Labels */}
                  {colIndex === 0 && (
                    <span className={cn(
                      "absolute top-0.5 left-0.5 text-[10px] font-bold",
                      (rowIndex + colIndex) % 2 !== 0 ? "text-[#eeeed2]" : "text-[#769656]"
                    )}>
                      {rank}
                    </span>
                  )}
                  {rowIndex === 7 && (
                    <span className={cn(
                      "absolute bottom-0.5 right-0.5 text-[10px] font-bold",
                      (rowIndex + colIndex) % 2 !== 0 ? "text-[#eeeed2]" : "text-[#769656]"
                    )}>
                      {file}
                    </span>
                  )}

                  {/* Valid Move Indicators */}
                  {isValid && !isCapture && (
                    <div className="absolute w-3 h-3 bg-black/20 rounded-full" />
                  )}
                  {isValid && isCapture && (
                    <div className="absolute inset-0 border-[4px] border-black/20 rounded-full" />
                  )}

                  {/* Piece */}
                  {piece && (
                    <motion.img
                      layoutId={`piece-${square}`} // Simple layout ID for now, might need unique IDs for true animation
                      src={PIECE_IMAGES[piece.color === 'w' ? piece.type.toUpperCase() : piece.type]}
                      alt={`${piece.color} ${piece.type}`}
                      className="w-[85%] h-[85%] z-10 drop-shadow-sm"
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
