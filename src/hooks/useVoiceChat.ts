import { useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';

const STUN_SERVERS = {
  iceServers: [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:global.stun.twilio.com:3478"
      ]
    }
  ]
};

export function useVoiceChat(roomId: string) {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [peers, setPeers] = useState<string[]>([]);
  const socketRef = useRef<any>(null);
  const userStream = useRef<MediaStream | null>(null);
  const peersRef = useRef<{ [key: string]: any }>({});
  const [remoteStreams, setRemoteStreams] = useState<{ [key: string]: MediaStream }>({});

  useEffect(() => {
    // Initialize Socket
    socketRef.current = io();
    
    // Get User Media
    navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      .then(stream => {
        userStream.current = stream;
        
        socketRef.current?.emit("join-room", roomId, socketRef.current.id);

        socketRef.current?.on("user-connected", (userId: string) => {
          console.log("User connected:", userId);
          createPeer(userId, socketRef.current!.id, stream);
        });

        socketRef.current?.on("user-disconnected", (userId: string) => {
            const peer = peersRef.current[userId];
            if (peer) {
                peer.close();
                delete peersRef.current[userId];
                setRemoteStreams(prev => {
                    const newStreams = { ...prev };
                    delete newStreams[userId];
                    return newStreams;
                });
            }
        });

        socketRef.current?.on("offer", handleReceiveOffer);
        socketRef.current?.on("answer", handleReceiveAnswer);
        socketRef.current?.on("ice-candidate", handleReceiveIceCandidate);
        
        setIsConnected(true);
      })
      .catch(err => {
        console.error("Error accessing microphone:", err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            setError("Permissão de microfone negada. Verifique as configurações do seu navegador.");
        } else {
            setError("Erro ao acessar microfone: " + err.message);
        }
      });

    return () => {
      socketRef.current?.disconnect();
      userStream.current?.getTracks().forEach(track => track.stop());
      Object.values(peersRef.current).forEach((peer: any) => peer.close());
    };
  }, [roomId]);

  function createPeer(targetId: string, myId: string, stream: MediaStream) {
    const peer = new RTCPeerConnection(STUN_SERVERS);
    peersRef.current[targetId] = peer;

    stream.getTracks().forEach(track => peer.addTrack(track, stream));

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit("ice-candidate", {
          target: targetId,
          candidate: event.candidate
        });
      }
    };

    peer.ontrack = (event) => {
      setRemoteStreams(prev => ({ ...prev, [targetId]: event.streams[0] }));
    };

    peer.createOffer().then(offer => {
      peer.setLocalDescription(offer);
      socketRef.current?.emit("offer", {
        target: targetId,
        sdp: offer
      });
    });
  }

  function handleReceiveOffer(payload: any) {
    const senderId = payload.sender;
    const peer = new RTCPeerConnection(STUN_SERVERS);
    peersRef.current[senderId] = peer;

    if (userStream.current) {
        userStream.current.getTracks().forEach(track => peer.addTrack(track, userStream.current!));
    }

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit("ice-candidate", {
          target: senderId,
          candidate: event.candidate
        });
      }
    };

    peer.ontrack = (event) => {
        setRemoteStreams(prev => ({ ...prev, [senderId]: event.streams[0] }));
    };

    peer.setRemoteDescription(payload.sdp);
    peer.createAnswer().then(answer => {
      peer.setLocalDescription(answer);
      socketRef.current?.emit("answer", {
        target: senderId,
        sdp: answer
      });
    });
  }

  function handleReceiveAnswer(payload: any) {
    const peer = peersRef.current[payload.sender];
    if (peer) {
      peer.setRemoteDescription(payload.sdp);
    }
  }

  function handleReceiveIceCandidate(payload: any) {
    const peer = peersRef.current[payload.sender];
    if (peer && payload.candidate) {
      peer.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(e => console.error(e));
    }
  }

  return { isConnected, remoteStreams, error };
}
