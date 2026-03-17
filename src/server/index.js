/**
 * Guardian-Safe Fastify Backend
 * Orchestrates the NIM pipeline: Parakeet -> PrivacyRouter (Nemotron-Safety) -> Nemotron-3 Super
 */
const fastify = require('fastify')({ logger: true });
const cors = require('@fastify/cors');
const fastifyWebsocket = require('@fastify/websocket');
const fs = require('fs');
const path = require('path');
const PrivacyRouter = require('../skills/PrivacyRouter');

// Keys Provided by User
const PARAKEET_KEY = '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';
const NEMOTRON_KEY = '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';
const LLAMA_SHIELD_KEY = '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';

// Initialize Skills
const privacyRouter = new PrivacyRouter();

// Register plugins
fastify.register(cors, { origin: '*' });
fastify.register(fastifyWebsocket);

const SANDBOX_DIR = path.join(__dirname, '../sandbox');

// Ensure Sandbox directory exists publicly for the iframe
if (!fs.existsSync(SANDBOX_DIR)) {
  fs.mkdirSync(SANDBOX_DIR, { recursive: true });
}

/**
 * Broadcasts messages to all connected WebSocket clients.
 */
function broadcast(payload) {
  fastify.websocketServer.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(payload));
    }
  });
}

/**
 * Live Llama Shield (NIM)
 * Validates and checks intent/PII via Llama LLM before passing to generator.
 */
async function runLlamaShield(text) {
  try {
     const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
       method: 'POST',
       headers: {
         'Authorization': `Bearer ${LLAMA_SHIELD_KEY}`,
         'Content-Type': 'application/json'
       },
       body: JSON.stringify({
         model: 'meta/llama-3.1-8b-instruct',
         messages: [
           {role: 'system', content: 'You are the NemoClaw Privacy Shield. Identify what PII was redacted, format as JSON: {"safe_text": "...", "detected_pii_types": ["EMAIL", "SSN"]}'},
           {role: 'user', content: `Analyze this transcript and enforce safety: "${text}"`}
         ],
         max_tokens: 512
       })
     });
     const data = await response.json();
     return JSON.parse(data.choices[0].message.content.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch(e) {
     fastify.log.error("Llama Shield Failed, falling back to basic string.");
     return { safe_text: text, detected_pii_types: [] };
  }
}

/**
 * Live Nemotron Code Generation (Ghost Builder)
 */
async function generateNemotronCode(safePrompt) {
  broadcast({ type: 'AGENT_LOG', log: { id: `NIMO-${Date.now()}`, inputReceived: `Generating UI component...`, timestamp: new Date().toLocaleTimeString() } });
  
  try {
     const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
       method: 'POST',
       headers: {
         'Authorization': `Bearer ${NEMOTRON_KEY}`,
         'Content-Type': 'application/json'
       },
       body: JSON.stringify({
         model: 'meta/llama-3.1-70b-instruct', // Using 70B instruct on NVIDIA NIMs as a proxy
         messages: [
           {role: 'system', content: 'You are Ghost Builder. Return exactly a JSON object with "code" (raw React component code). Make it a default exported React function component named GeneratedComponent. Use Tailwind classes. Make it a glassmorphic and beautiful UI component based on the user request. Output RAW JSON ONLY (NO Markdown ticks).'},
           {role: 'user', content: safePrompt}
         ],
         max_tokens: 1024
       })
     });
     
     const data = await response.json();
     let content = data.choices[0].message.content;
     content = content.replace(/```json/g, '').replace(/```html/g, '').replace(/```/g, '').trim();
     return JSON.parse(content);
  } catch(e) {
     fastify.log.error("NEMOTRON API ERROR", e);
     // Fallback if NIM times out or fails
     return {
        code: `export default function ErrorGhost() { return <div className="text-white p-4">Error reaching NIM Orchestrator. Check API keys.</div>; }`
     };
  }
}

fastify.register(async (app) => {
  // WebSocket Route for Real-time Dashboard Updates
  app.get('/stream', { websocket: true }, (con, req) => {
    con.socket.send(JSON.stringify({ type: 'CONNECTION_ACK', message: 'Ghost Builder Stream Connected.' }));
    con.socket.on('message', () => {}); // Keep alive
  });

  // Audio Stream Endpoint for Live Voice to Parakeet NIM
  app.get('/api/stream', { websocket: true }, (con, req) => {
    con.socket.on('message', async (message) => {
      app.log.info(`Received audio chunk: ${message.length} bytes`);
      try {
        let transcript = "";
        
        // NVIDIA Parakeet NIM Audio API call
        const formData = new FormData();
        const blob = new Blob([message], { type: 'audio/webm' });
        formData.append('file', blob, 'chunk.webm');
        formData.append('model', 'nvidia/parakeet-ctc-1.6b');
        
        const response = await fetch('https://integrate.api.nvidia.com/v1/audio/transcriptions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${PARAKEET_KEY}` },
          body: formData
        });
        
        const data = await response.json();
        if (!response.ok || data.detail || data.error) {
          throw new Error(JSON.stringify(data));
        }
        transcript = data.text || "";

        if (transcript) {
          app.log.info(`ASR Transcript: ${transcript}`);
          
          // 1. Local Regex PrivacyRouter (Ultra fast synchronous redaction)
          const { redactedTranscript, sanitizationLog } = privacyRouter.redact(transcript);
          if (sanitizationLog && sanitizationLog.length > 0) {
            sanitizationLog.forEach(log => {
               broadcast({ type: 'SANITIZATION_LOG', log });
            });
          }

          // 2. Llama Shield (Deep Inspection)
          const shieldData = await runLlamaShield(redactedTranscript);
          broadcast({ type: 'AGENT_LOG', log: { id: `NIMO-${Date.now()}`, inputReceived: `Llama Shield Verified: "${shieldData.safe_text}"`, timestamp: new Date().toLocaleTimeString() } });

          // 3. Nemotron Code Generation
          const generatedModule = await generateNemotronCode(shieldData.safe_text);

          // 4. Update Sandbox
          const filePath = path.join(SANDBOX_DIR, 'GeneratedComponent.tsx');
          fs.writeFileSync(filePath, generatedModule.code);
          console.log("[FileSystem] Successfully wrote new component: " + filePath);
          broadcast({ type: 'FILE_WRITTEN', path: 'GeneratedComponent.tsx' });
        }
      } catch (err) {
        broadcast({ type: 'AGENT_LOG', log: { id: `NIMO-ERR`, inputReceived: `API Error: ${err.message}`, timestamp: new Date().toLocaleTimeString() } });
        app.log.error("Parakeet ASR Pipeline Error:", err.message);
      }
    });
  });
});

// Start Server
const start = async () => {
  try {
    await fastify.listen({ port: 3001, host: '0.0.0.0' });
    fastify.log.info(`NIM Orchestration Server running on port ${fastify.server.address().port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
