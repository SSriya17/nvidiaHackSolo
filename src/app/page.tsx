"use client";

import React, { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Shield, ShieldAlert, Cpu, Activity, Server, Lock, PlayCircle, Mic, MicOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { startAudioStream } from '../audio_handler';

const GhostComponent = dynamic(() => import('../sandbox/GeneratedComponent'), { 
  ssr: false, 
  loading: () => <div className="text-blue-400 animate-pulse font-mono flex items-center gap-2"><Cpu className="w-5 h-5"/> Compiling Matrix...</div> 
});

export default function Home() {
  const [sanitizedLogs, setSanitizedLogs] = useState([]);
  const [agentLogs, setAgentLogs] = useState([]);
  const [redactionFeed, setRedactionFeed] = useState([]);
  const [isAgentActive, setIsAgentActive] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0); // For forcing Ghost Sandbox React remount
  
  const [isListening, setIsListening] = useState(false);
  
  const ws = useRef(null);
  const audioWsRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const stopAudioRef = useRef<null | (() => void)>(null);

  const redactForHud = (text: string) => {
    if (!text) return text;
    return text
      .replace(/\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g, '[REDACTED SSN]')
      .replace(/\b(?:password|pass|pwd)\s*[:=]\s*[^\s,;]+/gi, '[REDACTED PASSWORD]');
  };

  useEffect(() => {
    // 1. Establish General Orchestrator WebSocket Connection
    ws.current = new WebSocket('ws://localhost:3001/stream');
    
    ws.current.onopen = () => {
      setIsAgentActive(true);
      setAgentLogs(prev => [{ id: 'SYS', timestamp: new Date().toLocaleTimeString(), inputReceived: 'WebSocket Connected. Pipeline Ready.' }, ...prev]);
    };

    ws.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        switch (data.type) {
          case 'SANITIZATION_LOG':
            setSanitizedLogs(prev => [data.log, ...prev].slice(0, 10)); // Keep last 10
            break;
          case 'REDACTION':
            setRedactionFeed(prev => [data.payload, ...prev].slice(0, 20));
            break;
          case 'AGENT_LOG':
            setAgentLogs(prev => [data.log, ...prev].slice(0, 10));
            break;
          case 'BUILD_COMPLETE':
            setRefreshKey(prev => prev + 1); 
            break;
          default:
            break;
        }
      } catch (err) {
        console.error("WS Parse Error:", err);
      }
    };

    ws.current.onclose = () => setIsAgentActive(false);

    return () => {
      ws.current?.close();
      stopListening();
    };
  }, []);

  const drawWaveform = () => {
    if (!canvasRef.current || !analyserRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyserRef.current.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 2;
        ctx.fillStyle = `rgb(${Math.min(barHeight + 50, 255)}, 185, 0)`; // Nemo Green variant
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
      }
    };
    draw();
  };

  const startListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);

      // Dedicated WS for raw audio streaming (real getUserMedia stream, no mocks)
      const audio = await startAudioStream({
        url: 'ws://127.0.0.1:3001/api/stream',
        onError: (e) => console.error('Audio stream error', e),
      });
      audioWsRef.current = audio.ws as any;
      mediaRecorderRef.current = audio.recorder as any;
      stopAudioRef.current = audio.stop;

      setIsListening(true);
      setTimeout(drawWaveform, 100);
    } catch (err) {
      console.error("Mic init error:", err);
    }
  };

  const stopListening = () => {
    stopAudioRef.current?.();
    if (audioContextRef.current) audioContextRef.current.close();
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) stopListening();
    else startListening();
  };

  return (
    <main className="flex flex-col h-screen w-full p-4 lg:p-6 text-white overflow-hidden relative">
      <motion.header 
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="glass-panel w-full h-20 mb-6 flex items-center justify-between px-8 z-10"
      >
        <div className="flex items-center gap-4">
          <div className="p-3 bg-nemogreen-400/20 rounded-xl border border-nemogreen-400/50">
            <Shield className="text-nemogreen-400 w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              Guardian-Safe
            </h1>
            <p className="text-xs text-gray-400 font-mono">NVIDIA OpenShell Sandbox v1.0 | MODE: OVERDRIVE</p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center flex-1 mx-12">
            <button 
                onClick={toggleListening}
                className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all shadow-lg ${isListening ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/50' : 'bg-nemogreen-400 hover:bg-nemogreen-500 text-black shadow-nemogreen-400/50'}`}
            >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                {isListening ? "Stop Listening" : "Start Listening"}
            </button>
            <div className="h-6 w-32 mt-1">
                <canvas ref={canvasRef} className="w-full h-full opacity-80" />
            </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-mono text-gray-300">Policy: Sandboxed</span>
          </div>
          <div className="h-8 w-[1px] bg-glass-border"></div>
          <div className="flex items-center gap-3 bg-glass-300 px-4 py-2 rounded-full border border-glass-border">
            <div className={`w-2.5 h-2.5 rounded-full ${isAgentActive ? 'bg-nemogreen-400 animate-pulse' : 'bg-red-500'}`}></div>
            <span className="text-sm font-medium font-mono whitespace-nowrap">Nemotron: {isAgentActive ? 'Always-On' : 'Offline'}</span>
          </div>
        </div>
      </motion.header>

      {/* Main Grid */}
      <div className="flex flex-1 gap-6 overflow-hidden z-10 w-full h-full">

        <motion.section 
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="w-1/4 glass-panel flex flex-col h-full overflow-hidden shrink-0"
        >
          <div className="p-4 border-b border-glass-border flex justify-between items-center bg-black/20">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-nemogreen-400" />
              <h2 className="text-sm font-semibold tracking-wide">Redaction Console</h2>
            </div>
            <span className="text-[10px] px-2 py-1 rounded-md bg-white/10 text-gray-300 font-mono uppercase">Live</span>
          </div>
          
          <div className="p-4 flex-1 overflow-y-auto space-y-3">
            {redactionFeed.map((item, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-black/30 border border-red-500/30 rounded-lg p-3 text-xs relative"
              >
                 <div className="flex justify-between mb-1">
                  <span className="font-mono font-bold text-red-400 bg-red-400/10 px-1.5 rounded">
                    MASKED: {(item.detected_pii_types || []).join(', ') || 'NONE'}
                  </span>
                  <span className="text-gray-500 font-mono">{item.timestamp}</span>
                </div>
                <div className="mt-2 space-y-2 font-mono">
                  <div>
                    <div className="text-[10px] text-gray-500 uppercase tracking-widest">Before</div>
                    <div className="text-gray-300 break-words">{redactForHud(item.before)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-nemogreen-400 uppercase tracking-widest">After</div>
                    <div className="text-nemogreen-200 break-words">{redactForHud(item.after)}</div>
                  </div>
                </div>
              </motion.div>
            ))}
            {redactionFeed.length === 0 && (
                <div className="h-full flex items-center justify-center text-gray-500 text-xs font-mono text-center">Waiting for Parakeet ASR...</div>
            )}
          </div>
        </motion.section>

        {/* Ghost Builder Sandbox */}
        <motion.section 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex-1 glass-panel flex flex-col h-full overflow-hidden border-2 border-blue-500/20 shadow-[0_0_30px_rgba(59,130,246,0.1)] relative"
        >
             <div className="p-4 border-b border-glass-border flex justify-between items-center bg-black/40">
                <div className="flex items-center gap-3">
                <PlayCircle className="w-5 h-5 text-blue-400 animate-pulse" />
                <h2 className="text-lg font-semibold tracking-wide text-blue-100">Agent Sandbox</h2>
                </div>
                <span className="text-xs px-2 py-1 rounded-md bg-blue-500/20 text-blue-300 font-mono tracking-widest">/public/sandbox</span>
            </div>
            
            <div className="flex-1 bg-black/60 relative w-full h-full flex flex-col items-center justify-center overflow-auto p-4">
                <GhostComponent key={refreshKey} />
            </div>
        </motion.section>

         {/* Nemotron Engine */}
         <motion.section 
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="w-[30%] glass-panel flex flex-col h-full overflow-hidden shrink-0"
        >
          <div className="p-4 border-b border-glass-border flex justify-between items-center bg-black/20">
            <div className="flex items-center gap-3">
              <Cpu className="w-4 h-4 text-blue-400" />
              <h2 className="text-sm font-semibold tracking-wide">Nemotron Engine</h2>
            </div>
          </div>

          <div className="p-4 flex-1 overflow-y-auto space-y-3">
            {agentLogs.map((log, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-black/20 border border-blue-500/20 rounded-lg p-3 font-mono text-xs relative overflow-hidden group"
              >
                 <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500/50"></div>
                 <div className="flex justify-between items-start mb-2 pl-2">
                  <span className="text-blue-300 bg-blue-500/10 px-1.5 py-0.5 rounded mr-2">{log.id}</span>
                  <span className="text-gray-500">{log.timestamp}</span>
                </div>
                <div className="pl-2">
                  <p className="text-gray-300 leading-relaxed mb-1">
                    <span className="text-blue-400">{`>`}</span> {redactForHud(log.inputReceived)}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

      </div>
    </main>
  );
}
