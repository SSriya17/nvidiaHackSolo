"use client";

import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Cpu, Activity, Server, Locks } from 'lucide-react';
import { motion } from 'framer-motion';

// Mock Data Streams
const mockSanitizationLogs = [
  { id: 1, type: 'SSN', original: '***-**-6789', timestamp: '10:42:01 AM', status: 'Redacted' },
  { id: 2, type: 'CREDIT_CARD', original: '****-****-****-3456', timestamp: '10:42:15 AM', status: 'Redacted' },
  { id: 3, type: 'EMAIL', original: 'j***@company.com', timestamp: '10:43:05 AM', status: 'Redacted' },
];

const mockAgentLogs = [
  { id: 'ACT-9182', inputReceived: '[REDACTED SSN] received, initiating secure verification flow.', timestamp: '10:42:02 AM' },
  { id: 'ACT-1029', inputReceived: 'Processing payment update for [REDACTED CREDIT_CARD]', timestamp: '10:42:16 AM' },
  { id: 'ACT-4451', inputReceived: 'Sending confirmation to [REDACTED EMAIL]', timestamp: '10:43:06 AM' }
];

export default function Home() {
  const [sanitizedLogs, setSanitizedLogs] = useState(mockSanitizationLogs);
  const [agentLogs, setAgentLogs] = useState(mockAgentLogs);
  const [isAgentActive, setIsAgentActive] = useState(true);

  // Simulate incoming real-time logs
  useEffect(() => {
    const interval = setInterval(() => {
      // Logic for adding mock logs real-time could go here
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="flex flex-col h-screen w-full p-6 text-white overflow-hidden relative">
      
      {/* Header Bar */}
      <motion.header 
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="glass-panel w-full h-20 mb-6 flex items-center justify-between px-8"
      >
        <div className="flex items-center gap-4">
          <div className="p-3 bg-nemogreen-400/20 rounded-xl border border-nemogreen-400/50">
            <Shield className="text-nemogreen-400 w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              Guardian-Safe
            </h1>
            <p className="text-xs text-gray-400 font-mono">NVIDIA OpenShell Sandbox v1.0</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-mono text-gray-300">Policy: Local Strict</span>
          </div>
          <div className="h-8 w-[1px] bg-glass-border"></div>
          <div className="flex items-center gap-3 bg-glass-300 px-4 py-2 rounded-full border border-glass-border">
            <div className={`w-2.5 h-2.5 rounded-full ${isAgentActive ? 'bg-nemogreen-400 animate-pulse' : 'bg-red-500'}`}></div>
            <span className="text-sm font-medium font-mono">Nemotron-3 Super: {isAgentActive ? 'Always-On' : 'Offline'}</span>
          </div>
        </div>
      </motion.header>

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-12 gap-6 overflow-hidden">
        
        {/* Left Column: Privacy Router (Sanitization Logs) */}
        <motion.section 
          initial={{ x: -50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="col-span-12 md:col-span-5 glass-panel flex flex-col h-full overflow-hidden"
        >
          <div className="p-5 border-b border-glass-border flex justify-between items-center bg-black/20">
            <div className="flex items-center gap-3">
              <Locks className="w-5 h-5 text-nemogreen-400" />
              <h2 className="text-lg font-semibold tracking-wide">Privacy Router Intercepts</h2>
            </div>
            <span className="text-xs px-2 py-1 rounded-md bg-white/10 text-gray-300 font-mono">Real-time</span>
          </div>
          
          <div className="p-5 flex-1 overflow-y-auto space-y-4">
            {sanitizedLogs.map((log) => (
              <motion.div 
                key={log.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-black/30 border border-red-500/30 rounded-lg p-4 relative"
              >
                <div className="absolute top-0 right-0 p-2 opacity-50"><ShieldAlert className="w-4 h-4 text-red-400"/></div>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-mono font-bold text-red-400 bg-red-400/10 px-2 py-1 rounded">MATCH: {log.type}</span>
                  <span className="text-xs text-gray-500 font-mono">{log.timestamp}</span>
                </div>
                <p className="font-mono text-sm text-gray-300 mt-2 line-through decoration-red-500/50 decoration-2">
                  {log.original}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-nemogreen-400"></div>
                  <span className="text-xs text-nemogreen-400 font-medium tracking-wide border-b border-nemogreen-400/30">Safely Redacted Locally</span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Right Column: Agent Action Logs (Nemotron) */}
        <motion.section 
          initial={{ x: 50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="col-span-12 md:col-span-7 glass-panel flex flex-col h-full overflow-hidden"
        >
          <div className="p-5 border-b border-glass-border flex justify-between items-center bg-black/20">
            <div className="flex items-center gap-3">
              <Cpu className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-semibold tracking-wide">Nemotron Reasoning Engine Logs</h2>
            </div>
             <div className="flex gap-2 items-center">
                 <Activity className="w-4 h-4 text-blue-400" />
                 <span className="text-xs px-2 py-1 rounded-md bg-blue-500/20 text-blue-300 font-mono">Sanitized Input Stream</span>
             </div>
          </div>

          <div className="p-5 flex-1 overflow-y-auto space-y-4">
            {agentLogs.map((log) => (
              <motion.div 
                key={log.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-black/20 border border-blue-500/20 rounded-lg p-4 font-mono relative overflow-hidden group hover:border-blue-500/40 transition-colors"
              >
                 <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500/50 group-hover:bg-blue-400 transition-colors"></div>
                 <div className="flex justify-between items-start mb-3 pl-3">
                  <span className="text-xs text-blue-300 bg-blue-500/10 px-2 py-1 rounded">{log.id}</span>
                  <span className="text-xs text-gray-500">{log.timestamp}</span>
                </div>
                <div className="pl-3">
                  <p className="text-sm text-gray-300 leading-relaxed">
                    {`>`} {log.inputReceived}
                  </p>
                  <p className="text-xs text-nemogreen-400 mt-2 bg-nemogreen-400/10 inline-block px-2 py-1 rounded">Action Executed inside Container</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

      </div>
    </main>
  );
}
