const fs = require('fs');
const axios = require('axios');
require('dotenv').config();

async function generateComponent(prompt) {
    console.log("🧠 Consulting Nemotron-3 Super...");
    try {
        const key = process.env.NVIDIA_API_KEY_NEMOTRON || process.env.NVIDIA_API_KEY;
        if (!key) throw new Error("Missing NVIDIA_API_KEY_NEMOTRON (or NVIDIA_API_KEY)");
        const response = await axios.post('https://integrate.api.nvidia.com/v1/chat/completions', {
            model: "nvidia/nemotron-3-super-120b-a12b",
            messages: [{role: "user", content: `Generate a React Tailwind component for: ${prompt}. Return ONLY the code, no markdown.`}],
            temperature: 0.2,
            top_p: 0.7,
            max_tokens: 1024,
        }, {
            headers: { 'Authorization': `Bearer ${key}` }
        });

        const code = response.data.choices[0].message.content;
        const cleanCode = code.replace(/\\\`\\\`\\\`jsx|\\\`\\\`\\\`tsx|\\\`\\\`\\\`/g, '');
        
        fs.writeFileSync('./src/sandbox/GeneratedComponent.tsx', cleanCode);
        console.log("✅ Component physically written to src/sandbox/GeneratedComponent.tsx");
    } catch (err) {
        console.error("❌ Generation Failed:", err.response ? err.response.data : err.message);
    }
}

// Get prompt from terminal argument
const userPrompt = process.argv.slice(2).join(' ');
if (userPrompt) generateComponent(userPrompt);
