"use client";

// Browser-side audio streamer for Guardian-Safe.
// Streams MediaRecorder chunks over a WebSocket to the Fastify backend.

export async function startAudioStream({ url, onError } = {}) {
  const targetUrl = url || "ws://127.0.0.1:3001/api/stream";

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ws = new WebSocket(targetUrl);
    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });

    ws.onopen = () => {
      // Emit chunks continuously; many browsers only fire dataavailable on stop otherwise.
      recorder.start(1000);
    };

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
        ws.send(e.data);
      }
    };

    const stop = () => {
      try {
        if (recorder.state !== "inactive") recorder.stop();
      } catch {}
      try {
        ws.close();
      } catch {}
      try {
        stream.getTracks().forEach((t) => t.stop());
      } catch {}
    };

    ws.onerror = (evt) => {
      onError?.(evt);
      stop();
    };

    return { ws, recorder, stream, stop };
  } catch (err) {
    onError?.(err);
    throw err;
  }
}

const fetch = require('node-fetch');

// Simulated audio stream representing user voice commands
const MOCK_VOICE_COMMANDS = [
  "Hello, set my SSN to 123-45-6789.",
  "Ghost Builder: Build me a login component.",
  "Check my card 1234-5678-9012-3456 and verify.",
  "Ghost Builder: Show me the dashboard stats."
];

async function streamToNemotron(audioText) {
  try {
    console.log("[AudioHandler] Sending:", audioText);
    await fetch('http://localhost:3001/api/orchestrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawAudioInput: audioText })
    });
  } catch (err) {
    console.error("[AudioHandler Error]", err.message);
  }
}

async function runGuardianEar() {
  console.log("👂 Guardian Ear Activated. Listening for voice commands...");
  for (let i = 0; i < MOCK_VOICE_COMMANDS.length; i++) {
    await new Promise(r => setTimeout(r, 4000)); // Send a command every 4s
    await streamToNemotron(MOCK_VOICE_COMMANDS[i]);
  }
}

runGuardianEar();
