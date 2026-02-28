import React, { useEffect, useRef } from 'react';
import { useVoiceChat } from '../hooks/useVoiceChat';
import { Mic, MicOff, Volume2 } from 'lucide-react';

export function VoiceChatPanel({ roomId }: { roomId: string }) {
  const [isOpen, setIsOpen] = React.useState(false);
  const { isConnected, remoteStreams, error } = useVoiceChat(isOpen ? roomId : '');
  
  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 bg-zinc-900 border border-zinc-800 p-3 rounded-full shadow-xl z-40 hover:bg-zinc-800 transition-colors"
      >
        <MicOff className="w-5 h-5 text-zinc-400" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 bg-zinc-900 border border-zinc-800 p-4 rounded-xl shadow-2xl z-40 w-64">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="font-bold text-sm text-zinc-200">Chat de Voz</span>
        </div>
        <button onClick={() => setIsOpen(false)} className="text-zinc-500 hover:text-zinc-300">
          <Mic className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="mb-3 p-2 bg-red-900/20 border border-red-900/50 rounded text-xs text-red-400">
          {error}
        </div>
      )}
      
      <div className="space-y-2">
        {Object.keys(remoteStreams).length === 0 ? (
          <div className="text-xs text-zinc-500">Aguardando jogadores...</div>
        ) : (
          Object.entries(remoteStreams).map(([id, stream]) => (
            <AudioPlayer key={id} id={id} stream={stream as MediaStream} />
          ))
        )}
      </div>
    </div>
  );
}

function AudioPlayer({ id, stream }: { id: string, stream: MediaStream } & React.HTMLAttributes<HTMLDivElement>) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="flex items-center gap-2 text-xs bg-zinc-800 p-2 rounded">
      <Volume2 className="w-4 h-4 text-zinc-400" />
      <span>Jogador {id.slice(0, 4)}</span>
      <audio ref={audioRef} autoPlay playsInline />
    </div>
  );
}
