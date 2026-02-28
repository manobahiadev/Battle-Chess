import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BattleResult, PIECE_NAMES, PIECE_IMAGES, PIECE_DESCRIPTIONS, PIECE_ACTIONS } from '../utils/gameLogic';
import { Swords, Shield, Skull, Trophy, Video, Loader2, Zap, Key, Gamepad2, Sparkles, Flame } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

// Add window type for AI Studio
declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

const BATTLE_PHRASES = {
  attacks: {
    default: ["JAB!", "DIRETO!", "CRUZADO!", "UPPERCUT!", "GANCHO!"],
    n: ["COICE VOADOR!", "PATADA!", "INVESTIDA!", "RELINCHO DE GUERRA!", "SALTO MORTAL!"],
    b: ["PUNIÇÃO DIVINA!", "CAJADO NA CARA!", "EXORCISMO!", "LUZ CEGANTE!", "AMÉM!"],
    r: ["ESMAGAMENTO!", "ROLO COMPRESSOR!", "DEMOLIÇÃO!", "TIJOLADA!", "FORTALEZA!"],
    q: ["RAIO MORTAL!", "DOMINAÇÃO!", "MAGIA PURA!", "CHECKMATE!", "RAINHA MÁ!"],
    k: ["ESPADA REAL!", "ORDEM SUPREMA!", "GOLPE DO REI!", "MAJESTADE!", "COROAÇÃO!"],
    p: ["CORAGEM!", "PEQUENO GIGANTE!", "FURADA!", "ESTILINGUE!", "DAVIZINHO!"]
  },
  defenses: {
    default: ["BLOQUEIO!", "ESQUIVA!", "ABSORVEU!", "NEM DOEU!", "PAREDE!"],
    n: ["SALTO LATERAL!", "CAMBALHOTA!", "REFLEXO RÁPIDO!", "SAIU CORRENDO!", "DIBRE!"],
    b: ["ESCUDO DE FÉ!", "PROTEÇÃO DIVINA!", "MILAGRE!", "SANTO FORTE!", "AURA!"],
    r: ["PEDRA!", "IMPENETRÁVEL!", "TANQUE!", "BLINDAGEM!", "MURO!"],
    q: ["TELEPORTE!", "BARREIRA MÁGICA!", "INTOCÁVEL!", "REFLEXO!", "DESVIO!"],
    k: ["GUARDA REAL!", "ARMADURA DE OURO!", "RESISTÊNCIA!", "IMPONÊNCIA!", "ESCUDO!"],
    p: ["AGUENTOU!", "SOBREVIVEU!", "ESCONDIDINHO!", "SORTE!", "CAPACETE!"]
  },
  wins: {
    attacker: ["K.O.!", "VITÓRIA PERFEITA!", "MASSACRE!", "O CAMPEÃO!", "LENDÁRIO!"],
    defender: ["VIRADA ÉPICA!", "CONTRA-GOLPE FATAL!", "DEFESA IMPENETRÁVEL!", "O MUNDO GIROU!", "SURPRESA!"]
  }
};

interface BattleOverlayProps {
  battle: BattleResult | null;
  onComplete: () => void;
}

type BattlePhase = 'intro' | 'fighting' | 'result';
type MoveType = 'idle' | 'punch' | 'kick' | 'jump_attack' | 'special' | 'hit' | 'block';

// Piece Stats for Boxing
const PIECE_STATS: Record<string, { hp: number, power: number, speed: number }> = {
    p: { hp: 100, power: 10, speed: 10 },
    n: { hp: 300, power: 30, speed: 30 },
    b: { hp: 300, power: 30, speed: 30 },
    r: { hp: 500, power: 50, speed: 20 },
    q: { hp: 900, power: 90, speed: 50 },
    k: { hp: 1000, power: 20, speed: 10 }, // King is tanky but weak attacker usually
};

export function BattleOverlay({ battle, onComplete }: BattleOverlayProps) {
  const [phase, setPhase] = useState<BattlePhase>('intro');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [battleLog, setBattleLog] = useState<string[]>([]);
  
  // Boxing State
  const [attackerHP, setAttackerHP] = useState(100);
  const [defenderHP, setDefenderHP] = useState(100);
  const [maxAttackerHP, setMaxAttackerHP] = useState(100);
  const [maxDefenderHP, setMaxDefenderHP] = useState(100);
  const [timer, setTimer] = useState(99);
  const [combo, setCombo] = useState(0);
  const [activeButton, setActiveButton] = useState<string | null>(null); // For controller visual
  
  // Animation States
  const [attMove, setAttMove] = useState<MoveType>('idle');
  const [defMove, setDefMove] = useState<MoveType>('idle');
  const [particles, setParticles] = useState<{id: number, x: number, y: number, color: string}[]>([]);

  // Reset state when battle changes
  useEffect(() => {
    if (battle) {
      setPhase('intro');
      setVideoUrl(null);
      setBattleLog([]);
      setAttMove('idle');
      setDefMove('idle');
      setParticles([]);
      
      const attStats = PIECE_STATS[battle.attacker.toLowerCase()] || PIECE_STATS['p'];
      const defStats = PIECE_STATS[battle.defender.toLowerCase()] || PIECE_STATS['p'];
      
      setAttackerHP(attStats.hp);
      setMaxAttackerHP(attStats.hp);
      setDefenderHP(defStats.hp);
      setMaxDefenderHP(defStats.hp);
      setTimer(99);
      setCombo(0);
    }
  }, [battle]);

  const playSound = (type: 'clash' | 'win' | 'lose' | 'punch' | 'kick' | 'special' | 'bell') => {
    let url = "";
    if (type === 'clash') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/pang/potted_plant.mp3"; 
    if (type === 'win') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/pause.wav"; 
    if (type === 'lose') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/explosion_01.wav";
    if (type === 'punch') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/player_shoot.wav"; 
    if (type === 'kick') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/alien_shoot.wav"; 
    if (type === 'special') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/bonus.wav"; 
    if (type === 'bell') url = "https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/bonus.wav"; 

    if (url) {
      const audio = new Audio(url);
      audio.volume = 0.5;
      audio.play().catch(e => console.log("Audio play failed", e));
    }
  };

  const speak = (text: string, rate: number = 1.2, pitch: number = 1.0) => {
      if ('speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'pt-BR';
          utterance.rate = rate;
          utterance.pitch = pitch;
          window.speechSynthesis.speak(utterance);
      }
  };

  const spawnParticles = (x: number, y: number, color: string) => {
      const id = Date.now();
      setParticles(prev => [...prev, { id, x, y, color }]);
      setTimeout(() => {
          setParticles(prev => prev.filter(p => p.id !== id));
      }, 500);
  };

  const startBattle = () => {
    setPhase('fighting');
    playSound('bell');
    speak("Luta!", 1.5, 1.2);
    
    if (!battle) return;

    const attType = battle.attacker.toLowerCase();
    const defType = battle.defender.toLowerCase();
    const isAttackerWinner = battle.winner === 'attacker';
    
    // Simulate fight sequence
    let currentAttHP = maxAttackerHP;
    let currentDefHP = maxDefenderHP;
    
    const rounds = 12; 
    const intervalTime = 1200; // Slower to allow animations

    let round = 0;
    const fightInterval = setInterval(() => {
        round++;
        
        // Determine who hits this round
        let attackerHits = Math.random() > 0.5; 
        if (isAttackerWinner) {
            attackerHits = Math.random() > 0.25; 
        } else {
            attackerHits = Math.random() > 0.75; 
        }

        // Determine Move Type
        const moveRoll = Math.random();
        let moveType: MoveType = 'punch';
        if (moveRoll > 0.9) moveType = 'special';
        else if (moveRoll > 0.6) moveType = 'jump_attack';
        else if (moveRoll > 0.3) moveType = 'kick';

        // Controller visual
        setActiveButton(attackerHits ? 'A' : 'B');
        setTimeout(() => setActiveButton(null), 300);

        if (attackerHits) {
            // Attacker hits Defender
            setAttMove(moveType);
            setDefMove('hit');
            
            // Calculate Damage
            const stats = PIECE_STATS[attType] || PIECE_STATS['p'];
            let multiplier = 1;
            if (moveType === 'kick') multiplier = 1.2;
            if (moveType === 'jump_attack') multiplier = 1.5;
            if (moveType === 'special') multiplier = 2.5;

            const damage = Math.floor((Math.random() * 10 + stats.power / 2) * multiplier);
            currentDefHP = Math.max(0, currentDefHP - damage);
            setDefenderHP(currentDefHP);
            
            // Sound & FX
            playSound(moveType === 'special' ? 'special' : moveType === 'kick' ? 'kick' : 'punch');
            spawnParticles(60, 50, 'red'); // Right side hit

            // Reset animations
            setTimeout(() => {
                setAttMove('idle');
                setDefMove('idle');
            }, 800);
            
            // Log
            if (Math.random() > 0.5 || moveType === 'special') {
                const phrase = BATTLE_PHRASES.attacks[attType as keyof typeof BATTLE_PHRASES.attacks] 
                             ? BATTLE_PHRASES.attacks[attType as keyof typeof BATTLE_PHRASES.attacks][Math.floor(Math.random() * 5)]
                             : BATTLE_PHRASES.attacks.default[Math.floor(Math.random() * 5)];
                setBattleLog(prev => [...prev.slice(-2), phrase]);
            }
            setCombo(c => c + 1);

        } else {
            // Defender hits Attacker
            setDefMove(moveType);
            setAttMove('hit');

            const stats = PIECE_STATS[defType] || PIECE_STATS['p'];
            let multiplier = 1;
            if (moveType === 'kick') multiplier = 1.2;
            if (moveType === 'jump_attack') multiplier = 1.5;
            if (moveType === 'special') multiplier = 2.5;

            const damage = Math.floor((Math.random() * 10 + stats.power / 2) * multiplier);
            currentAttHP = Math.max(0, currentAttHP - damage);
            setAttackerHP(currentAttHP);

            playSound(moveType === 'special' ? 'special' : moveType === 'kick' ? 'kick' : 'punch');
            spawnParticles(40, 50, 'yellow'); // Left side hit

            setTimeout(() => {
                setDefMove('idle');
                setAttMove('idle');
            }, 800);
            
            if (Math.random() > 0.5 || moveType === 'special') {
                const phrase = BATTLE_PHRASES.attacks[defType as keyof typeof BATTLE_PHRASES.attacks]
                             ? BATTLE_PHRASES.attacks[defType as keyof typeof BATTLE_PHRASES.attacks][Math.floor(Math.random() * 5)]
                             : BATTLE_PHRASES.attacks.default[Math.floor(Math.random() * 5)];
                setBattleLog(prev => [...prev.slice(-2), phrase]);
            }
            setCombo(0);
        }

        // End condition
        if (round >= rounds || currentAttHP <= 0 || currentDefHP <= 0) {
            clearInterval(fightInterval);
            finishFight(isAttackerWinner);
        }

    }, intervalTime);
  };

  const finishFight = (isAttackerWinner: boolean) => {
      // Ensure HP reflects winner
      if (isAttackerWinner) {
          setDefenderHP(0);
          setAttackerHP(prev => Math.max(prev, 10)); // Survivor has at least 10 HP
          setDefMove('hit'); // Stay down
      } else {
          setAttackerHP(0);
          setDefenderHP(prev => Math.max(prev, 10));
          setAttMove('hit');
      }

      setTimeout(() => {
          setPhase('result');
          playSound(isAttackerWinner ? 'win' : 'lose');
          speak(isAttackerWinner ? "K.O.! Vitória do atacante!" : "K.O.! Defesa venceu!");
      }, 1500);
  };

  const generateBattleVideo = async () => {
    if (!battle) return;
    setIsGenerating(true);
    try {
      let apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
      
      if (window.aistudio) {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          if (!hasKey) {
              await window.aistudio.openSelectKey();
          }
          apiKey = process.env.API_KEY; 
      }

      if (!apiKey) {
         console.warn("API Key not found in env, trying to proceed...");
      }

      const ai = new GoogleGenAI({ apiKey: apiKey || '' });
      
      const attDesc = PIECE_DESCRIPTIONS[battle.attacker.toLowerCase()] || 'uma peça de xadrez';
      const defDesc = PIECE_DESCRIPTIONS[battle.defender.toLowerCase()] || 'uma peça de xadrez';
      
      const prompt = `Cinematic boxing match: ${attDesc} vs ${defDesc} in a ring. Intense action, sweat, dynamic lighting, 4k resolution, fighting game style.`;
      
      console.log("Generating video with prompt:", prompt);

      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: '16:9'
        }
      });

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({operation: operation});
      }

      const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (uri) {
          const response = await fetch(uri, {
            method: 'GET',
            headers: { 'x-goog-api-key': apiKey || '' },
          });
          const blob = await response.blob();
          const localUrl = URL.createObjectURL(blob);
          setVideoUrl(localUrl);
      }
    } catch (error: any) {
      console.error("Video generation failed:", error);
      
      let errorMessage = "Falha ao gerar vídeo. Tente novamente.";
      
      if (error.message?.includes('403') || error.status === 403 || error.code === 403) {
          errorMessage = "Permissão negada (403). O modelo Veo requer um projeto do Google Cloud com faturamento ativado. Selecione uma chave de API válida.";
      } else if (error.message?.includes('404')) {
          errorMessage = "Modelo não encontrado. O modelo Veo pode não estar disponível para sua chave.";
      }

      alert(errorMessage);
    } finally {
      setIsGenerating(false);
    }
  };

  if (!battle) return null;

  const isAttackerWinner = battle.winner === 'attacker';
  const attackerName = PIECE_NAMES[battle.attacker.toLowerCase()];
  const defenderName = PIECE_NAMES[battle.defender.toLowerCase()];
  const winPercent = Math.round(battle.winProbability * 100);

  const attackerImg = PIECE_IMAGES[battle.attacker.toUpperCase()]; 
  const defenderImg = PIECE_IMAGES[battle.defender.toLowerCase()];

  // Animation Variants
  const attackerVariants = {
      idle: { y: [0, 5, 0], x: 0, rotate: 0, scale: 1, transition: { repeat: Infinity, duration: 2 } },
      punch: { x: [0, 100, 0], rotate: [0, 15, 0], transition: { duration: 0.4, ease: "backOut" } },
      kick: { x: [0, 80, 0], rotate: [0, -45, 0], y: [0, -20, 0], transition: { duration: 0.5, ease: "circOut" } },
      jump_attack: { x: [0, 150, 0], y: [0, -150, 0], rotate: [0, 360, 0], scale: [1, 1.2, 1], transition: { duration: 0.8, ease: "easeInOut" } },
      special: { scale: [1, 2, 1], filter: ["brightness(1)", "brightness(2) hue-rotate(90deg)", "brightness(1)"], x: [0, 50, -50, 50, 0], transition: { duration: 1 } },
      hit: { x: [0, -30, 10, -10, 0], filter: ["brightness(1)", "brightness(3)", "brightness(1)"], rotate: [0, -10, 10, 0], transition: { duration: 0.4 } }
  };

  const defenderVariants = {
      idle: { y: [0, 5, 0], x: 0, rotate: 0, scale: 1, transition: { repeat: Infinity, duration: 2 } },
      punch: { x: [0, -100, 0], rotate: [0, -15, 0], transition: { duration: 0.4, ease: "backOut" } },
      kick: { x: [0, -80, 0], rotate: [0, 45, 0], y: [0, -20, 0], transition: { duration: 0.5, ease: "circOut" } },
      jump_attack: { x: [0, -150, 0], y: [0, -150, 0], rotate: [0, -360, 0], scale: [1, 1.2, 1], transition: { duration: 0.8, ease: "easeInOut" } },
      special: { scale: [1, 2, 1], filter: ["brightness(1)", "brightness(2) hue-rotate(-90deg)", "brightness(1)"], x: [0, -50, 50, -50, 0], transition: { duration: 1 } },
      hit: { x: [0, 30, -10, 10, 0], filter: ["brightness(1)", "brightness(3)", "brightness(1)"], rotate: [0, 10, -10, 0], transition: { duration: 0.4 } }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4"
      >
        {/* Background Video Layer */}
        {videoUrl && (
            <div className="absolute inset-0 z-0 opacity-40">
                <video src={videoUrl} autoPlay loop className="w-full h-full object-cover" />
            </div>
        )}

        <div className="relative z-10 w-full max-w-5xl flex flex-col items-center">
            
          {/* FIGHTING GAME HUD */}
          <div className="w-full flex justify-between items-center mb-4 px-4 bg-black/50 p-4 rounded-b-xl border-b-2 border-zinc-700 backdrop-blur-sm">
              {/* Attacker Health */}
              <div className="flex-1 mr-8">
                  <div className="flex justify-between text-yellow-400 font-bold mb-1 font-mono tracking-widest text-xl">
                      <span>{attackerName.toUpperCase()}</span>
                      <span>{Math.round((attackerHP/maxAttackerHP)*100)}%</span>
                  </div>
                  <div className="h-8 bg-zinc-900 border-4 border-zinc-600 skew-x-[-20deg] relative overflow-hidden shadow-[0_0_15px_rgba(234,179,8,0.3)]">
                      <motion.div 
                          className="h-full bg-gradient-to-r from-yellow-600 via-yellow-400 to-yellow-200"
                          initial={{ width: "100%" }}
                          animate={{ width: `${(attackerHP/maxAttackerHP)*100}%` }}
                          transition={{ type: "spring", stiffness: 100 }}
                      />
                  </div>
              </div>

              {/* Timer */}
              <div className="w-24 h-24 bg-zinc-900 border-4 border-zinc-500 rounded-lg flex items-center justify-center text-5xl font-black text-white shadow-2xl z-20 transform rotate-45 overflow-hidden">
                  <div className="transform -rotate-45 text-yellow-500 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
                    {timer}
                  </div>
              </div>

              {/* Defender Health */}
              <div className="flex-1 ml-8">
                  <div className="flex justify-between text-red-400 font-bold mb-1 font-mono tracking-widest text-xl">
                      <span>{Math.round((defenderHP/maxDefenderHP)*100)}%</span>
                      <span>{defenderName.toUpperCase()}</span>
                  </div>
                  <div className="h-8 bg-zinc-900 border-4 border-zinc-600 skew-x-[20deg] relative overflow-hidden shadow-[0_0_15px_rgba(248,113,113,0.3)]">
                      <motion.div 
                          className="h-full bg-gradient-to-l from-red-600 via-red-400 to-red-200 absolute right-0"
                          initial={{ width: "100%" }}
                          animate={{ width: `${(defenderHP/maxDefenderHP)*100}%` }}
                          transition={{ type: "spring", stiffness: 100 }}
                      />
                  </div>
              </div>
          </div>

          {/* Battle Arena (Stadium) */}
          <div className="relative w-full h-[500px] bg-zinc-900 rounded-xl border-4 border-zinc-800 overflow-hidden flex items-end justify-center shadow-2xl mb-6 group">
            
            {/* Stadium Background */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-zinc-800 via-zinc-900 to-black opacity-80"></div>
            
            {/* Spotlights */}
            <div className="absolute top-0 left-1/4 w-32 h-full bg-white/5 skew-x-12 blur-xl animate-pulse"></div>
            <div className="absolute top-0 right-1/4 w-32 h-full bg-white/5 -skew-x-12 blur-xl animate-pulse delay-700"></div>

            {/* Floor */}
            <div className="absolute bottom-0 w-full h-32 bg-gradient-to-b from-zinc-800 to-zinc-950 transform perspective-[1000px] rotateX(60deg)"></div>

            {/* Particles */}
            {particles.map(p => (
                <motion.div
                    key={p.id}
                    initial={{ scale: 0, opacity: 1 }}
                    animate={{ scale: 2, opacity: 0, x: Math.random() * 100 - 50, y: Math.random() * 100 - 50 }}
                    className="absolute z-40 w-8 h-8 rounded-full blur-sm"
                    style={{ left: `${p.x}%`, top: `${p.y}%`, backgroundColor: p.color }}
                />
            ))}
            
            {/* Attacker Sprite */}
            <motion.div
                variants={attackerVariants}
                animate={attMove}
                className="absolute left-20 bottom-20 z-20 origin-bottom"
            >
                <img src={attackerImg} alt={attackerName} className="w-48 h-48 drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)]" />
                {/* Aura for special */}
                {attMove === 'special' && (
                    <motion.div className="absolute inset-0 bg-yellow-500/30 blur-xl rounded-full" animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity }} />
                )}
            </motion.div>

            {/* VS / KO Text */}
            <div className="absolute top-1/3 z-30 text-center w-full pointer-events-none">
                <AnimatePresence mode='wait'>
                    {phase === 'intro' && (
                        <motion.div 
                            initial={{ scale: 0, rotate: -180 }} 
                            animate={{ scale: 1.5, rotate: 0 }}
                            className="text-8xl font-black italic text-transparent bg-clip-text bg-gradient-to-b from-white to-zinc-400 drop-shadow-[0_0_20px_rgba(255,255,255,0.5)]"
                        >
                            VS
                        </motion.div>
                    )}
                    {phase === 'fighting' && combo > 1 && (
                        <motion.div
                            initial={{ scale: 0, y: 50 }}
                            animate={{ scale: 1.5, y: 0 }}
                            exit={{ scale: 0, opacity: 0 }}
                            className="text-6xl font-black text-yellow-400 italic drop-shadow-[0_5px_0_rgba(0,0,0,1)] stroke-black text-stroke-2"
                        >
                            {combo} HITS!
                        </motion.div>
                    )}
                    {phase === 'result' && (
                        <motion.div
                            initial={{ scale: 5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="text-9xl font-black text-red-600 drop-shadow-[0_0_50px_rgba(255,0,0,0.8)] stroke-white text-stroke-4"
                        >
                            K.O.
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Defender Sprite */}
            <motion.div
                variants={defenderVariants}
                animate={defMove}
                className="absolute right-20 bottom-20 z-20 origin-bottom"
            >
                <img src={defenderImg} alt={defenderName} className="w-48 h-48 drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] scale-x-[-1]" />
                {/* Aura for special */}
                {defMove === 'special' && (
                    <motion.div className="absolute inset-0 bg-red-500/30 blur-xl rounded-full" animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity }} />
                )}
            </motion.div>

          </div>

          {/* CONTROLLER OVERLAY */}
          <div className="w-full max-w-2xl bg-zinc-900 rounded-3xl p-6 flex justify-between items-center border-b-8 border-black shadow-2xl relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-zinc-800 to-zinc-900 opacity-50"></div>
              
              {/* D-Pad */}
              <div className="relative w-32 h-32 bg-zinc-800 rounded-full border-4 border-black flex items-center justify-center shadow-inner">
                  <div className="w-10 h-32 bg-black absolute rounded-sm" />
                  <div className="w-32 h-10 bg-black absolute rounded-sm" />
                  {/* Animated Press */}
                  <motion.div 
                    animate={phase === 'fighting' ? { x: [0, 10, -10, 0], y: [0, 10, -10, 0] } : {}}
                    transition={{ repeat: Infinity, duration: 0.3 }}
                    className="w-10 h-10 bg-zinc-700 rounded-full z-10 border-2 border-zinc-600" 
                  />
              </div>

              {/* Center Info */}
              <div className="text-center z-10">
                  <div className="text-xs text-zinc-500 font-mono mb-2 tracking-widest">PRO FIGHT STICK</div>
                  <Gamepad2 className="w-12 h-12 text-zinc-600 mx-auto" />
                  <div className="flex gap-2 mt-2 justify-center">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse delay-75"></div>
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse delay-150"></div>
                  </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-6 z-10">
                  <div className="flex flex-col gap-4 mt-8">
                    <motion.div 
                        animate={activeButton === 'B' ? { scale: 0.9, y: 4, backgroundColor: "#1d4ed8" } : { scale: 1, y: 0, backgroundColor: "#2563eb" }}
                        className="w-16 h-16 rounded-full border-b-8 border-blue-900 flex items-center justify-center font-bold text-white text-xl shadow-xl cursor-pointer"
                    >
                        K
                    </motion.div>
                  </div>
                  <div className="flex flex-col gap-4">
                    <motion.div 
                        animate={activeButton === 'A' ? { scale: 0.9, y: 4, backgroundColor: "#b91c1c" } : { scale: 1, y: 0, backgroundColor: "#dc2626" }}
                        className="w-16 h-16 rounded-full border-b-8 border-red-900 flex items-center justify-center font-bold text-white text-xl shadow-xl cursor-pointer"
                    >
                        P
                    </motion.div>
                  </div>
              </div>
          </div>

          {/* Action Buttons (Start/Continue) */}
          <div className="mt-6 w-full max-w-md space-y-3 z-50">
             {phase === 'intro' && (
                 <button
                    onClick={startBattle}
                    className="w-full py-4 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-3xl rounded-xl shadow-[0_6px_0_rgb(161,98,7)] active:shadow-none active:translate-y-1 transition-all uppercase tracking-widest flex items-center justify-center gap-4"
                >
                    <Swords className="w-8 h-8" /> FIGHT! <Swords className="w-8 h-8" />
                </button>
             )}
             
             {phase === 'result' && (
                 <>
                    <button
                        onClick={onComplete}
                        className="w-full py-4 bg-white hover:bg-zinc-200 text-black font-bold text-xl rounded-xl shadow-lg uppercase tracking-wider"
                    >
                        Continuar
                    </button>
                    {!videoUrl && (
                        <button
                            onClick={generateBattleVideo}
                            disabled={isGenerating}
                            className="w-full py-3 bg-zinc-800 text-zinc-300 font-medium rounded-xl flex items-center justify-center gap-2 border border-zinc-700 hover:bg-zinc-700 transition-colors"
                        >
                            {isGenerating ? <Loader2 className="animate-spin" /> : <Video />}
                            Gerar Replay (Veo AI)
                        </button>
                    )}
                 </>
             )}
          </div>

        </div>
      </motion.div>
    </AnimatePresence>
  );
}
