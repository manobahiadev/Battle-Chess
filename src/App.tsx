import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Chess, Move, Square } from 'chess.js';
import { ChessBoard } from './components/ChessBoard';
import { BattleOverlay } from './components/BattleOverlay';
import { calculateBattle, BattleResult, cn } from './utils/gameLogic';
import { Bot, User, RefreshCw, Trophy, AlertTriangle } from 'lucide-react';
import { motion } from 'motion/react';

import { VoiceChatPanel } from './components/VoiceChatPanel';

type GameMode = 'pvp' | 'pve';

export default function App() {
  const [game, setGame] = useState(new Chess());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [validMoves, setValidMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [battle, setBattle] = useState<BattleResult | null>(null);
  const [pendingMove, setPendingMove] = useState<{ from: string; to: string } | null>(null);
  const [gameMode, setGameMode] = useState<GameMode>('pve');
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w'); // Player is always white in PvE for now
  const [gameStatus, setGameStatus] = useState<string>('');
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [roomId, setRoomId] = useState('lobby-1'); // Default room for now

  // Bot Logic
  const makeBotMove = useCallback(() => {
    if (game.isGameOver() || battle) return;

    const moves = game.moves({ verbose: true });
    if (moves.length === 0) return;

    // Simple AI: Prioritize captures that are favorable, otherwise random
    // But remember, captures trigger battles!
    // So we should calculate Expected Value of captures.
    
    let bestMove = moves[0];
    let maxScore = -Infinity;

    // Shuffle moves to add variety if scores are equal
    const shuffledMoves = moves.sort(() => Math.random() - 0.5);

    for (const move of shuffledMoves) {
      let score = 0;
      
      if (move.flags.includes('c') || move.flags.includes('e')) { // Capture or En Passant
        // Calculate battle odds
        const attacker = move.piece;
        const defender = game.get(move.to)?.type || 'p'; // En passant target is pawn
        
        const battleResult = calculateBattle(attacker, defender);
        // EV = (WinProb * ValueOfTarget) - (LoseProb * ValueOfSelf)
        // This is a rough heuristic
        const ev = (battleResult.winProbability * battleResult.defenderValue) - 
                   ((1 - battleResult.winProbability) * battleResult.attackerValue);
        
        score = ev;
      } else {
        // Non-capture moves: slight preference for center control or development?
        // For now, just random small noise
        score = Math.random() * 5; 
      }

      if (score > maxScore) {
        maxScore = score;
        bestMove = move;
      }
    }

    // Execute the chosen move
    handleMove(bestMove.from, bestMove.to);

  }, [game, battle]);

  // Trigger bot move if it's bot's turn
  useEffect(() => {
    if (gameMode === 'pve' && turn !== playerColor && !battle && !game.isGameOver()) {
      const timer = setTimeout(() => {
        makeBotMove();
      }, 500 + Math.random() * 500); // Small delay for realism
      return () => clearTimeout(timer);
    }
  }, [turn, gameMode, playerColor, battle, game, makeBotMove]);

  const onSquareClick = (square: string) => {
    // If it's bot's turn in PvE, ignore clicks
    if (gameMode === 'pve' && turn !== playerColor) return;
    if (battle) return; // Cannot move during battle

    // If clicking the same square, deselect
    if (selectedSquare === square) {
      setSelectedSquare(null);
      setValidMoves([]);
      return;
    }

    // If clicking a valid move square, execute move
    if (validMoves.includes(square) && selectedSquare) {
      handleMove(selectedSquare, square);
      return;
    }

    // Select new piece
    const piece = game.get(square as Square);
    if (piece && piece.color === turn) {
      setSelectedSquare(square);
      const moves = game.moves({ square: square as Square, verbose: true });
      setValidMoves(moves.map(m => m.to));
    } else {
      setSelectedSquare(null);
      setValidMoves([]);
    }
  };

  const handleMove = (from: string, to: string) => {
    const moveAttempt = game.moves({ verbose: true }).find(m => m.from === from && m.to === to);
    if (!moveAttempt) return;

    const isCapture = moveAttempt.flags.includes('c') || moveAttempt.flags.includes('e');
    const targetPiece = game.get(to as Square);
    
    // Note: En Passant capture target isn't on 'to' square, it's on the passed pawn's square.
    // Logic for En Passant battle:
    let defenderType = targetPiece?.type;
    if (moveAttempt.flags.includes('e')) {
        defenderType = 'p'; // En Passant is always capturing a pawn
    }

    if (isCapture && defenderType) {
      // Trigger Battle
      const attackerType = moveAttempt.piece;
      const result = calculateBattle(attackerType, defenderType);
      
      setBattle(result);
      setPendingMove({ from, to });
      // Don't update game state yet, wait for battle resolution
    } else {
      // Normal Move
      const result = game.move({ from, to, promotion: 'q' }); // Auto-promote to Queen for simplicity
      if (result) {
        updateGameState(result);
      }
    }
  };

  const resolveBattle = () => {
    if (!battle || !pendingMove) return;

    const { winner, attacker, defender } = battle;
    const { from, to } = pendingMove;

    // Check if King died
    const isKingDeath = (winner === 'defender' && attacker.toLowerCase() === 'k') || 
                        (winner === 'attacker' && defender.toLowerCase() === 'k'); // Defender King shouldn't die in standard chess but here maybe?
    
    // Actually, if Attacker wins, they capture the piece. If the piece was a King, game over.
    // If Defender wins, Attacker dies. If Attacker was King, game over.

    if (winner === 'attacker') {
      // Standard capture
      // If capturing King (which is usually illegal in chess but valid here if we allow it), game over.
      const targetPiece = game.get(to as Square);
      const isTargetKing = targetPiece?.type === 'k';

      const result = game.move({ from, to, promotion: 'q' });
      if (result) {
        if (isTargetKing) {
           setGameStatus(`Xeque-mate! ${turn === 'w' ? 'Brancas' : 'Pretas'} vencem por Batalha!`);
           // We might want to stop the game here.
           // chess.js might not recognize this as checkmate if we just captured the King.
           // But standard chess.js won't allow capturing the King usually.
           // Wait, chess.js `move` will return null if the move is illegal (e.g. capturing King).
           // So if we are in a state where King is under attack, we can't capture it?
           // Actually, you can't move into check.
           // But if you are *attacking* the King, it means the King is in check.
           // You can't capture the King in chess.js.
           // So `game.move` will fail if `to` is the King's square?
           // No, you can't make a move that captures the King because the King must move out of check.
           // If the player *could* capture the King, it implies the previous move was illegal or it's a variant.
           // In this variant, if you *can* make a move that captures a piece, it's a valid move.
           // But chess.js enforces standard rules.
           // So you will never trigger a battle against a King because you can't legally capture a King.
           // EXCEPT: If we are just playing standard chess rules for movement, you never capture the King.
           // So the "Defender is King" case only happens if the King is the *Attacker*.
        }
        updateGameState(result);
      }
    } else {
      // Defender wins! Attacker dies.
      // If Attacker was King, Game Over.
      const attackerPiece = game.get(from as Square);
      const isAttackerKing = attackerPiece?.type === 'k';

      if (isAttackerKing) {
        setGameStatus(`Fim de Jogo! Rei das ${turn === 'w' ? 'Brancas' : 'Pretas'} morreu em batalha!`);
        // Remove King and end game
        const newGame = new Chess(game.fen());
        newGame.remove(from as Square);
        setGame(newGame);
        setBattle(null);
        setPendingMove(null);
        return;
      }

      // 1. Create new game state to manipulate
      const newGame = new Chess(game.fen());
      
      // 2. Remove attacker
      newGame.remove(from as Square);
      
      // 3. Flip turn manually
      const currentFen = newGame.fen();
      const tokens = currentFen.split(' ');
      tokens[1] = tokens[1] === 'w' ? 'b' : 'w'; // Switch turn
      tokens[3] = '-'; // Clear en passant
      const finalFen = tokens.join(' ');
      
      try {
        // Load the new state. 
        // Note: chess.js might validate the FEN. If the King is in check in the new position (because the attacker was blocking),
        // and it's the other player's turn, it might be valid or invalid depending on whose turn it is.
        // If we flip the turn, it's now the opponent's turn.
        // If the opponent is in check, that's fine.
        // If the *current* player (who just lost the piece) is in check after the piece is gone...
        // Wait. If I (White) attack with a Knight, and lose. Knight is gone.
        // Now it's Black's turn.
        // If my King is now in check because the Knight was blocking... 
        // It's Black's turn, so Black can capture my King? No, you can't be in check on your opponent's turn.
        // Wait. If I make a move, and my piece dies, and that piece was blocking a check...
        // Then I am in check on my opponent's turn? That's impossible in chess.
        // You cannot end your turn in check.
        // So, if the "Battle" results in me being in check, was the move legal?
        // In this variant, you take the risk. If you die and leave your King exposed, you might lose immediately next turn?
        // Or is it an illegal move to attack if losing would put you in check?
        // That's too complex to pre-calculate.
        // Let's just allow it. If you are in check on opponent's turn, they can capture your King?
        // chess.js won't allow capturing King.
        // But they can checkmate you easily.
        
        newGame.load(finalFen);
        setGame(newGame);
        setTurn(newGame.turn());
        setLastMove(null);
        checkGameOver(newGame);
      } catch (e) {
        console.error("Error updating FEN", e);
        // Fallback: just reset or show error
      }
    }

    setBattle(null);
    setPendingMove(null);
    setSelectedSquare(null);
    setValidMoves([]);
  };

  const updateGameState = (move: Move) => {
    // Create a new instance to trigger re-render
    const newGame = new Chess(game.fen());
    setGame(newGame);
    setTurn(newGame.turn());
    setLastMove({ from: move.from, to: move.to });
    checkGameOver(newGame);
    
    setSelectedSquare(null);
    setValidMoves([]);
  };

  const checkGameOver = (currentBoard: Chess) => {
    if (currentBoard.isCheckmate()) {
      setGameStatus(`Xeque-mate! ${currentBoard.turn() === 'w' ? 'Pretas' : 'Brancas'} vencem!`);
    } else if (currentBoard.isDraw()) {
      setGameStatus('Empate!');
    } else if (currentBoard.isCheck()) {
      setGameStatus(`${currentBoard.turn() === 'w' ? 'Brancas' : 'Pretas'} em Xeque!`);
    } else {
      setGameStatus('');
    }
  };

  const resetGame = () => {
    const newGame = new Chess();
    setGame(newGame);
    setTurn('w');
    setLastMove(null);
    setBattle(null);
    setPendingMove(null);
    setGameStatus('');
    setValidMoves([]);
    setSelectedSquare(null);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col items-center py-8 px-4">
      <BattleOverlay battle={battle} onComplete={resolveBattle} />

      {/* Header */}
      <header className="w-full max-w-4xl flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-red-600 to-orange-600 p-2 rounded-lg">
            <Trophy className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Xadrez de Batalha</h1>
            <p className="text-xs text-zinc-400">Capturas são conquistadas, não dadas.</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800">
            <button
              onClick={() => { setGameMode('pve'); resetGame(); }}
              className={cn(
                "px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2",
                gameMode === 'pve' ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              <Bot className="w-4 h-4" /> PvE
            </button>
            <button
              onClick={() => { setGameMode('pvp'); resetGame(); }}
              className={cn(
                "px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2",
                gameMode === 'pvp' ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              <User className="w-4 h-4" /> PvP
            </button>
          </div>
          
          <button
            onClick={() => {
                const url = window.location.href;
                navigator.clipboard.writeText(url).then(() => {
                    alert("Link do jogo copiado! Compartilhe com um amigo.");
                });
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-lg shadow-lg transition-colors flex items-center gap-2"
          >
            <User className="w-4 h-4" /> Convidar
          </button>

          <button
            onClick={resetGame}
            className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors"
            title="Reiniciar Jogo"
          >
            <RefreshCw className="w-5 h-5 text-zinc-400" />
          </button>
        </div>
      </header>

      {/* Voice Chat */}
      <VoiceChatPanel roomId={roomId} />

      {/* Main Game Area */}
      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8">
        
        {/* Board Section */}
        <div className="flex flex-col items-center">
          <div className="w-full max-w-[600px] mb-4 flex justify-between items-center text-sm font-mono text-zinc-500">
            <div className={cn("flex items-center gap-2", turn === 'b' && "text-yellow-500 font-bold")}>
              <div className="w-3 h-3 rounded-full bg-black border border-zinc-600" />
              Pretas {gameMode === 'pve' ? '(Bot)' : '(Jogador 2)'}
            </div>
            <div className={cn("flex items-center gap-2", turn === 'w' && "text-yellow-500 font-bold")}>
              <div className="w-3 h-3 rounded-full bg-white" />
              Brancas {gameMode === 'pve' ? '(Você)' : '(Jogador 1)'}
            </div>
          </div>

          <ChessBoard
            game={game}
            onMove={handleMove}
            validMoves={validMoves}
            selectedSquare={selectedSquare}
            onSquareClick={onSquareClick}
            lastMove={lastMove}
            boardOrientation={playerColor === 'w' ? 'white' : 'black'}
          />
          
          {gameStatus && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 px-6 py-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-full flex items-center gap-2"
            >
              <AlertTriangle className="w-5 h-5" />
              <span className="font-medium">{gameStatus}</span>
            </motion.div>
          )}
        </div>

        {/* Sidebar / Info */}
        <div className="space-y-6">
          {/* Rules Card */}
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-zinc-100 mb-4">Regras de Batalha</h3>
            <ul className="space-y-3 text-sm text-zinc-400">
              <li className="flex gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>Capturas <strong>não são garantidas</strong>.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>Ao atacar, ocorre uma batalha baseada na força da peça.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>Se o <strong>Atacante</strong> vencer, ele toma a casa.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>Se o <strong>Defensor</strong> vencer, o atacante é destruído!</span>
              </li>
            </ul>
          </div>

          {/* Piece Values */}
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-zinc-100 mb-4">Níveis de Poder</h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { name: 'Peão', val: 10 },
                { name: 'Cavalo', val: 30 },
                { name: 'Bispo', val: 30 },
                { name: 'Torre', val: 50 },
                { name: 'Rainha', val: 90 },
              ].map(p => (
                <div key={p.name} className="flex justify-between items-center bg-zinc-950 p-2 rounded border border-zinc-800">
                  <span className="text-zinc-400 text-sm">{p.name}</span>
                  <span className="text-zinc-100 font-mono font-bold">{p.val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
