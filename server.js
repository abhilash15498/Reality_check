const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

/* ── Tiny .env loader ───────────────────────────────────── */
try {
  const lines = fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !process.env[key]) process.env[key] = val;
  }
} catch { /* .env is optional */ }

/* ── HTTP Server ────────────────────────────────────────── */
const server = http.createServer((req, res) => {

  /* ── API: Analyze ──────────────────────────────────────── */
  if (req.url === '/api/analyze' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', async () => {
      try {
        const { idea, roastMode } = JSON.parse(body);
        
        console.log(`\n🚀 [API REQUEST] Analyzing Idea: "${idea.substring(0, 50)}${idea.length > 50 ? '...' : ''}"`);
        console.log(`   Mode: ${roastMode ? '🔥 Roast' : '📊 Standard'}`);
        
        const result = await analyzeIdea(idea, roastMode);
        
        console.log(`✅ [API SUCCESS] Sent response back to browser.`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        console.error('❌ Analyze error:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  /* ── API: Feedback ─────────────────────────────────────── */
  if (req.url === '/api/feedback' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        console.log('📝 Feedback:', JSON.parse(body));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success' }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  /* ── Static File Server ────────────────────────────────── */
  let reqUrl = req.url.split('?')[0]; // Strip query params
  let filePath = reqUrl === '/' ? '/index.html' : reqUrl;
  
  const absPath = path.join(PUBLIC_DIR, filePath);
  
  // Prevent directory traversal attacks (ensure path remains inside PUBLIC_DIR)
  if (!absPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  
  const ext = path.extname(absPath).toLowerCase();
  const mimeTypes = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  };

  fs.readFile(absPath, (err, content) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500);
      res.end(err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
    } else {
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      res.end(content);
    }
  });
});

/* ── Groq API Integration ─────────────────────────────── */
async function analyzeIdea(idea, roast) {
  const apiKey = process.env.GROQ_API_KEY;

  if (apiKey) {
    return await callGroq(idea, roast, apiKey);
  }

  // Fallback: simulated response (no API key set)
  console.warn('⚠  No GROQ_API_KEY found — using simulated response.');
  return simulateAnalysis(idea, roast);
}

async function callGroq(idea, roast, apiKey) {
  const url = `https://api.groq.com/openai/v1/chat/completions`;

  const systemInstruction = roast
    ? `You are a brutally sarcastic but secretly helpful startup critic. 
       Roast the idea with sharp, witty humor while sneaking in real insights.
       Be entertaining and punchy — but never mean-spirited.
       Respond ONLY with valid JSON, no markdown, no preamble.`
    : `You are a world-class startup analyst, market researcher, and venture advisor.
       Provide deep, specific, data-driven analysis. Be honest and actionable.
       Respond ONLY with valid JSON, no markdown, no preamble, no explanation outside JSON.`;

  const prompt = `
Analyze this startup idea: "${idea}"
${roast ? 'Apply brutal sarcastic roast mode.' : ''}

Return ONLY a JSON object with this exact structure:
{
  "score": <integer 0-10>,
  "verdict": "<one punchy sentence summarizing the opportunity or roasting it>",
  "marketDemand": {
    "level": "<Low|Medium|High|Very High>",
    "percentage": <integer 0-100, realistic market opportunity score>,
    "summary": "<2-3 specific sentences about market size, growth trends, demand signals>"
  },
  "competitors": [
    "<specific real competitor or category with brief context>",
    "<specific real competitor or category>",
    "<specific real competitor or category>"
  ],
  "monetization": [
    "<concrete monetization strategy with brief rationale>",
    "<concrete monetization strategy>",
    "<concrete monetization strategy>"
  ],
  "audience": ["<segment 1>", "<segment 2>", "<segment 3>", "<segment 4>"],
  "risks": "<2-3 specific, concrete risk factors the founder must address>",
  "roadmap": [
    {
      "phase": "Week 1–2",
      "title": "Validate",
      "tasks": [
        "<specific validation task>",
        "<specific validation task>",
        "<specific validation task>"
      ]
    },
    {
      "phase": "Week 3–6",
      "title": "Build MVP",
      "tasks": [
        "<specific MVP build task>",
        "<specific MVP build task>",
        "<specific MVP build task>"
      ]
    },
    {
      "phase": "Month 2",
      "title": "Launch",
      "tasks": [
        "<specific launch task>",
        "<specific launch task>",
        "<specific launch task>"
      ]
    },
    {
      "phase": "Month 3+",
      "title": "Scale",
      "tasks": [
        "<specific scaling task>",
        "<specific scaling task>",
        "<specific scaling task>"
      ]
    }
  ],
  "roast": ${roast ? '"<3-5 sentence savage but funny roast. Be creative and memorable.>"' : 'null'}
}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt }
      ],
      temperature: roast ? 1.0 : 0.7,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || '';
  
  let clean = text.replace(/```json|```/gi, '').trim();
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    clean = clean.substring(firstBrace, lastBrace + 1);
  }
  
  return JSON.parse(clean);
}

/* ── Fallback Simulation ─────────────────────────────────── */
function simulateAnalysis(idea, roast) {
  const kw = idea.toLowerCase();
  let score = Math.floor(Math.random() * 4) + 4;
  let market = { level: 'Medium', percentage: 50 + Math.floor(Math.random() * 20), summary: 'The market shows moderate growth in this sector.' };
  let risks = 'High barrier to entry due to established players.';
  let steps = ['Conduct primary market research', 'Build a lean MVP', 'Validate with 10 real users'];
  let competitors = ['Market incumbents', 'Low-cost alternatives'];
  let monetization = ['B2B SaaS', 'Tiered Subscriptions', 'Enterprise Licensing'];
  let audience = ['Industry professionals', 'Early adopters', 'Tech-savvy consumers'];

  if (kw.includes('ai') || kw.includes('intelligence')) {
    score += 2; market.level = 'Very High'; market.percentage = 82;
    market.summary = 'AI sector is booming with massive VC interest, but competition is fierce.';
    risks = 'Rapidly evolving technology could make your solution obsolete quickly.';
    competitors = ['OpenAI', 'Anthropic', 'Google DeepMind'];
    steps.unshift('Choose a specific niche to avoid competing with Big Tech');
  } else if (kw.includes('delivery') || kw.includes('food')) {
    score -= 1; market.level = 'High'; market.percentage = 65;
    market.summary = 'Highly saturated market with razor-thin margins.';
    risks = 'Logistic complexities and high customer acquisition costs.';
  } else if (kw.includes('health') || kw.includes('medical')) {
    score += 1; market.level = 'High'; market.percentage = 74;
    market.summary = 'Significant demand for digital transformation in healthcare.';
    risks = 'Heavy regulatory requirements (HIPAA, GDPR, etc.)';
    steps.unshift('Consult with legal and compliance experts early');
  }

  return {
    score: Math.min(10, score),
    verdict: roast ? 'A spectacular failure in the making.' : (score > 7 ? 'Strong potential, highly viable.' : 'Promising, but needs better execution.'),
    marketDemand: market,
    competitors,
    monetization,
    audience,
    risks,
    roadmap: [
      { phase: 'Week 1–2',  title: 'Validate', tasks: ['Interview 20 potential customers', 'Define your unique value proposition', 'Map out the core problem clearly'] },
      { phase: 'Week 3–6',  title: 'Build MVP', tasks: ['Identify the single core feature', 'Build the smallest working version', 'Set up basic analytics tracking'] },
      { phase: 'Month 2',   title: 'Launch',   tasks: ['Onboard your first 10 paying users', 'Launch on Product Hunt & Reddit', 'Collect and prioritize feedback'] },
      { phase: 'Month 3+',  title: 'Scale',    tasks: ['Optimize CAC through targeted ads', 'Build referral and word-of-mouth loop', 'Explore partnerships and integrations'] },
    ],
    roast: roast ? `I've seen smarter ideas from a broken toaster. "${idea}"? Groundbreaking... not.` : null,
  };
}

/* ── Start ───────────────────────────────────────────────── */
server.listen(PORT, () => {
  const hasKey = !!process.env.GROQ_API_KEY;
  console.log(`\n  ╔════════════════════════════════════════╗`);
  console.log(`  ║   REALITY CHECK SERVER                 ║`);
  console.log(`  ║   http://localhost:${PORT}               ║`);
  console.log(`  ║   Groq AI: ${hasKey ? '✅ Connected' : '⚠  No API key (simulated)'}             ║`);
  console.log(`  ╚════════════════════════════════════════╝\n`);
});
