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
require('dotenv').config();

// Multi-key support (preferred) with safe fallback to NVIDIA_API_KEY.
// You can set different keys per service without changing code.
const NVIDIA_API_KEY_DEFAULT = process.env.NVIDIA_API_KEY;
const NVIDIA_API_KEY_PARAKEET = process.env.NVIDIA_API_KEY_PARAKEET || NVIDIA_API_KEY_DEFAULT;
const NVIDIA_API_KEY_SAFETY = process.env.NVIDIA_API_KEY_SAFETY || NVIDIA_API_KEY_DEFAULT;
const NVIDIA_API_KEY_NEMOTRON = process.env.NVIDIA_API_KEY_NEMOTRON || NVIDIA_API_KEY_DEFAULT;

if (!NVIDIA_API_KEY_DEFAULT && (!NVIDIA_API_KEY_PARAKEET || !NVIDIA_API_KEY_SAFETY || !NVIDIA_API_KEY_NEMOTRON)) {
  // Don’t hard-exit and “crash” your dev loop — run but surface clear errors per feature.
  fastify.log.warn(
    'No NVIDIA_API_KEY set. Set NVIDIA_API_KEY (single-key) or per-service keys: NVIDIA_API_KEY_PARAKEET / _SAFETY / _NEMOTRON.'
  );
}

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
 * Privacy Router (NIM)
 * All audio text must pass through Nemotron Safety before Ghost Builder sees it.
 */
async function runNemotronSafety(text) {
  if (!NVIDIA_API_KEY_SAFETY) {
    throw new Error('Missing NVIDIA_API_KEY_SAFETY (or NVIDIA_API_KEY).');
  }
  try {
     const call = async (model) => {
       const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
         method: 'POST',
         headers: {
           'Authorization': `Bearer ${NVIDIA_API_KEY_SAFETY}`,
           'Content-Type': 'application/json'
         },
         body: JSON.stringify({
           model,
           messages: [
             {
               role: 'system',
               content:
                 'You are the Guardian-Safe Privacy Router (Shield). You MUST redact any PII in the input. ' +
                 'PII types: SSN, PHONE, CREDIT_CARD, PASSWORD. ' +
                 'Return ONLY valid JSON (no markdown, no prose) with EXACT keys: ' +
                 '{"redacted_text":"...","detected_pii_types":["SSN"],"mask_map":{"SSN":"[MASK:SSN]"}}. ' +
                 'Use the following exact replacement masks when redacting: ' +
                 'SSN -> [MASK:SSN], PHONE -> [MASK:PHONE], CREDIT_CARD -> [MASK:CREDIT_CARD], PASSWORD -> [MASK:PASSWORD].',
             },
             { role: 'user', content: text }
           ],
           max_tokens: 512
         })
       });
       const data = await response.json();
       if (!response.ok) {
         throw new Error(data?.error?.message || data?.detail || `Safety model call failed: ${response.status}`);
       }
       return JSON.parse(
         data.choices[0].message.content.replace(/```json/g, '').replace(/```/g, '').trim()
       );
     };

     try {
       return await call('llama-3.1-nemotron-safety');
     } catch {
       return await call('nvidia/llama-3.1-nemotron-safety');
     }
  } catch(e) {
     fastify.log.error("Nemotron Safety failed, falling back to local redaction only.");
     return {
       redacted_text: text,
       detected_pii_types: [],
       mask_map: {
         SSN: '[MASK:SSN]',
         PHONE: '[MASK:PHONE]',
         CREDIT_CARD: '[MASK:CREDIT_CARD]',
         PASSWORD: '[MASK:PASSWORD]',
       },
     };
  }
}

/**
 * Live Nemotron Code Generation (Ghost Builder)
 */
async function generateNemotronCode(safePrompt) {
  broadcast({ type: 'AGENT_LOG', log: { id: `NIMO-${Date.now()}`, inputReceived: `Generating UI component...`, timestamp: new Date().toLocaleTimeString() } });
  
  if (!NVIDIA_API_KEY_NEMOTRON) {
    return {
      code: `export default function GeneratedComponent() { return <div className="text-white p-4">Missing NVIDIA_API_KEY_NEMOTRON (or NVIDIA_API_KEY).</div>; }`,
    };
  }
  try {
     const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
       method: 'POST',
       headers: {
         'Authorization': `Bearer ${NVIDIA_API_KEY_NEMOTRON}`,
         'Content-Type': 'application/json'
       },
       body: JSON.stringify({
         model: 'nvidia/nemotron-3-super-120b',
         messages: [
           {
             role: 'system',
             content:
               'You are Ghost Builder. Return exactly a JSON object with "code" (raw React component code). ' +
               'The code must be valid TypeScript/TSX for Next.js client components. ' +
               'Export a default React function component named GeneratedComponent. Use Tailwind classes. ' +
               'Make it a glassmorphic, cyber-HUD component based on the user request. ' +
               'Output RAW JSON ONLY (NO markdown, no code fences).',
           },
           { role: 'user', content: safePrompt }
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
  const getWs = (connection) => connection?.socket ?? connection;

  // WebSocket Route for Real-time Dashboard Updates
  app.get('/stream', { websocket: true }, (connection, req) => {
    const ws = getWs(connection);
    ws.send(JSON.stringify({ type: 'CONNECTION_ACK', message: 'Ghost Builder Stream Connected.' }));
    ws.on('message', () => {}); // Keep alive
  });

  // Audio Stream Endpoint for Live Voice to Parakeet NIM
  app.get('/api/stream', { websocket: true }, (connection, req) => {
    const ws = getWs(connection);
    ws.on('message', async (message) => {
      app.log.info(`Received audio chunk: ${message.length} bytes`);
      try {
        if (!NVIDIA_API_KEY_PARAKEET) {
          throw new Error('Missing NVIDIA_API_KEY_PARAKEET (or NVIDIA_API_KEY).');
        }
        let transcript = "";
        
        // NVIDIA Parakeet NIM Audio API call
        const formData = new FormData();
        const blob = new Blob([message], { type: 'audio/webm' });
        formData.append('file', blob, 'chunk.webm');
        formData.append('model', 'nvidia/parakeet-ctc-1.1b');
        
        const response = await fetch('https://integrate.api.nvidia.com/v1/audio/transcriptions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${NVIDIA_API_KEY_PARAKEET}` },
          body: formData
        });
        
        const data = await response.json();
        if (!response.ok || data.detail || data.error) {
          throw new Error(JSON.stringify(data));
        }
        transcript = data.text || "";

        if (transcript) {
          // Never log raw transcript; it may contain PII.
          
          // 1. Local Regex PrivacyRouter (Ultra fast synchronous redaction)
          const { redactedTranscript, sanitizationLog } = privacyRouter.redact(transcript);
          if (sanitizationLog && sanitizationLog.length > 0) {
            sanitizationLog.forEach(log => {
               broadcast({ type: 'SANITIZATION_LOG', log });
            });
          }

          // 2. Nemotron Safety (Deep Inspection)
          const safetyData = await runNemotronSafety(redactedTranscript);
          const beforeText = redactedTranscript;
          const afterText = (safetyData?.redacted_text || redactedTranscript || '').trim();
          broadcast({
            type: 'REDACTION',
            payload: {
              timestamp: new Date().toLocaleTimeString(),
              before: beforeText,
              after: afterText,
              detected_pii_types: safetyData?.detected_pii_types || [],
              mask_map: safetyData?.mask_map || {},
            },
          });

          // 3. Ghost Builder Trigger Gate
          const safeText = afterText;
          const triggerMatch = safeText.match(/^\s*ghost builder\s*:\s*(.+)\s*$/i);
          if (!triggerMatch) {
            broadcast({
              type: 'AGENT_LOG',
              log: {
                id: `NIMO-${Date.now()}`,
                inputReceived: `Waiting for trigger "Ghost Builder: <request>".`,
                timestamp: new Date().toLocaleTimeString(),
              },
            });
            return;
          }
          const request = triggerMatch[1].trim();

          // 4. Nemotron Code Generation (only after safety + trigger)
          const generatedModule = await generateNemotronCode(request);

          // 5. Update Sandbox (CRITICAL: fs.writeFileSync to src/sandbox/GeneratedComponent.tsx)
          const sandboxDir = path.join(process.cwd(), 'src', 'sandbox');
          fs.mkdirSync(sandboxDir, { recursive: true });
          const filePath = path.join(sandboxDir, 'GeneratedComponent.tsx');
          fs.writeFileSync(filePath, generatedModule.code, 'utf8');
          app.log.info(`[FileSystem] Wrote new component: ${filePath}`);
          broadcast({ type: 'BUILD_COMPLETE', path: 'GeneratedComponent.tsx' });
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
    // Bind to localhost for dev reliability (avoids interface enumeration issues on some Node builds).
    await fastify.listen({ port: 3001, host: '127.0.0.1' });
    fastify.log.info(`NIM Orchestration Server running on port ${fastify.server.address().port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();

// Graceful shutdown to avoid EADDRINUSE on restart
const shutdown = async (signal) => {
  try {
    fastify.log.info({ signal }, 'Shutting down server...');
    await fastify.close();
  } catch (err) {
    fastify.log.error(err, 'Error during shutdown');
  } finally {
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
