/**
 * DOSA AI Express Server
 * Author: Mayuresh
 *
 * Unified single-server backend handling:
 * - Anthropic Claude AI chat (standard & SSE streaming)
 * - Dosa Vision food photo analysis
 * - Real Wikimedia Commons dosa image search
 * - Serving the built React frontend (client/dist)
 */

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { Anthropic } = require('@anthropic-ai/sdk');
const { buildSystemPrompt, matchSecretEasterEgg } = require('./services/dosaKnowledge');

dotenv.config();
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
const PORT = process.env.PORT || 3001;
const CLAUDE_MODEL = process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-20241022';

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Multer in-memory storage for food photo vision analysis (max 5MB, images only)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed (JPEG, PNG, WebP, GIF).'), false);
    }
  }
});

// Initialize Anthropic client only when a real key is provided
function getConfiguredApiKey() {
  const key = (process.env.ANTHROPIC_API_KEY || '').trim();
  if (!key || key === 'your_key_here' || key === 'your_anthropic_api_key_here') {
    return null;
  }
  return key;
}

const apiKey = getConfiguredApiKey();
let anthropic = null;
if (apiKey) {
  anthropic = new Anthropic({ apiKey });
} else {
  console.warn('⚠️  ANTHROPIC_API_KEY is not configured. Live Claude Chat and Dosa Vision will return configuration errors until set.');
}

function buildMissingKeyPayload(featureName) {
  return {
    error: `Anthropic API key is not configured for ${featureName}.`,
    code: 'MISSING_API_KEY',
    requiredEnvVar: 'ANTHROPIC_API_KEY',
    instructions: 'Add ANTHROPIC_API_KEY=sk-ant-... to .env or server/.env and restart the server.',
    hasApiKey: false
  };
}

function stripHtmlTags(str = '') {
  return String(str).replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();
}

// ----------------------------------------------------------------------------
// 1. HEALTH CHECK & SYSTEM STATUS
// ----------------------------------------------------------------------------
app.get('/api/status', (req, res) => {
  const configured = Boolean(anthropic);
  res.json({
    status: 'online',
    appName: 'DOSA AI',
    founder: 'Mayuresh',
    hasApiKey: configured,
    model: configured ? CLAUDE_MODEL : null,
    missingEnvVars: configured ? [] : ['ANTHROPIC_API_KEY'],
    timestamp: new Date().toISOString()
  });
});

// ----------------------------------------------------------------------------
// 2. CONVERSATIONAL AI CHAT (Anthropic Claude + SSE Streaming + Secret Commands)
// ----------------------------------------------------------------------------
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, mode = 'adaptive', stream = false } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Invalid messages array provided.' });
    }

    const validMode = ['pure', 'hybrid', 'adaptive'].includes(mode) ? mode : 'adaptive';
    const lastMessage = messages[messages.length - 1]?.content || '';

    // Check hidden Easter Egg commands before requiring external LLM
    const secretEgg = matchSecretEasterEgg(lastMessage);
    if (secretEgg) {
      if (stream) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.write(`data: ${JSON.stringify({ text: secretEgg.response })}\n\n`);
        res.write(
          `data: ${JSON.stringify({
            done: true,
            easterEgg: {
              id: secretEgg.id,
              title: secretEgg.title,
              mascotMood: secretEgg.mascotMood
            }
          })}\n\n`
        );
        return res.end();
      }

      return res.json({
        response: secretEgg.response,
        mode: validMode,
        easterEgg: {
          id: secretEgg.id,
          title: secretEgg.title,
          mascotMood: secretEgg.mascotMood
        }
      });
    }

    // Do NOT silently fake AI responses when ANTHROPIC_API_KEY is missing
    if (!anthropic) {
      return res.status(503).json(buildMissingKeyPayload('AI Chat'));
    }

    const systemPrompt = buildSystemPrompt(validMode);
    const formattedMessages = messages.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '')
    }));

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const claudeStream = anthropic.messages.stream({
        model: CLAUDE_MODEL,
        max_tokens: 1200,
        system: systemPrompt,
        messages: formattedMessages
      });

      claudeStream.on('text', textChunk => {
        res.write(`data: ${JSON.stringify({ text: textChunk })}\n\n`);
      });

      claudeStream.on('error', err => {
        console.error('Chat Stream Error:', err.message);
        res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
        res.end();
      });

      await claudeStream.finalMessage();
      res.write(`data: ${JSON.stringify({ done: true, mode: validMode })}\n\n`);
      return res.end();
    }

    const response = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1200,
      system: systemPrompt,
      messages: formattedMessages
    });

    const assistantText = response.content[0]?.text || '';
    res.json({
      response: assistantText,
      mode: validMode
    });
  } catch (err) {
    console.error('Chat API Error:', err.message);
    if (!res.headersSent) {
      res.status(err.status || 500).json({
        error: 'Failed to generate AI response.',
        details: err.message
      });
    } else {
      res.end();
    }
  }
});

// ----------------------------------------------------------------------------
// 3. DOSA VISION - HONEST FOOD RECOGNITION & ANALYSIS
// ----------------------------------------------------------------------------
app.post('/api/vision', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    if (!anthropic) {
      return res.status(503).json(buildMissingKeyPayload('Dosa Vision'));
    }

    const base64Image = req.file.buffer.toString('base64');
    const mimeType = req.file.mimetype;

    const visionPrompt = `Analyze this food photograph honestly and playfully as DOSA AI.
STRICT HONESTY RULES:
- Only identify dishes and ingredients that are genuinely visible in the photograph.
- Express uncertainty clearly when an item, variety, or accompaniment cannot be determined reliably from pixels alone.
- NEVER claim to taste food through a photograph, and NEVER claim to know hidden ingredients, exact quantities, or unseen cooking methods.
- Present Dosa Approval Score, Taste Potential Score, and Food Betrayal Score explicitly as lighthearted entertainment/opinion scores, NOT scientific or nutritional measurements.

Return ONLY valid JSON (no markdown code fences) with these exact keys:
{
  "detectedDish": "Likely dish name (or 'Unclear / Non-food image' if ambiguous)",
  "confidenceNote": "Brief note on visual certainty or ambiguity",
  "isDosa": true or false,
  "dosaVariety": "Likely dosa variety if identifiable, or null",
  "hasChutney": true or false,
  "hasSambar": true or false,
  "visibleIngredients": ["only clearly visible ingredients/components"],
  "accompaniments": ["visible sides/chutneys/drinks, or empty array"],
  "dosaApprovalScore": integer 0-100 (entertainment opinion score),
  "tastePotentialScore": integer 0-100 (entertainment opinion score),
  "foodBetrayalScore": integer 0-100 (entertainment opinion score; higher if non-dosa),
  "verdictTitle": "Short witty headline",
  "dosaAiCommentary": "Playful, honest Dosa AI commentary grounded only in what is visible",
  "upgradeSuggestions": ["practical or playful serving suggestions"],
  "uncertaintyNote": "Clear reminder of what cannot be known from a photo alone (taste, hidden ingredients, exact oil/ghee, fermentation, exact calories)",
  "scoreDisclaimer": "All scores are subjective entertainment ratings, not scientific measurements."
}`;

    const response = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1200,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mimeType,
                data: base64Image
              }
            },
            {
              type: 'text',
              text: visionPrompt
            }
          ]
        }
      ]
    });

    const text = response.content[0]?.text || '';
    const cleanJson = text.replace(/```json/gi, '').replace(/```/g, '').trim();

    let parsedData;
    try {
      parsedData = JSON.parse(cleanJson);
    } catch (parseErr) {
      return res.status(502).json({
        error: 'Vision model returned an unreadable response format. Please try again.',
        details: parseErr.message
      });
    }

    res.json({
      ...parsedData,
      scoreDisclaimer:
        parsedData.scoreDisclaimer ||
        'All scores are subjective entertainment ratings, not scientific measurements.',
      uncertaintyNote:
        parsedData.uncertaintyNote ||
        'Visual inspection cannot measure taste, hidden ingredients, exact quantities, or cooking methods.'
    });
  } catch (err) {
    console.error('Vision API Error:', err.message);
    res.status(err.status || 500).json({
      error: 'Dosa Vision failed to process the image.',
      details: err.message
    });
  }
});

// ----------------------------------------------------------------------------
// 4. REAL DOSA IMAGE SEARCH SERVICE (Wikimedia Commons API — No Fake Fallbacks)
// ----------------------------------------------------------------------------
app.get('/api/search-images', async (req, res) => {
  try {
    const rawQuery = (req.query.q || 'dosa').toString().trim();
    const query = rawQuery || 'dosa';
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 8));

    const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrnamespace=6&gsrlimit=${limit}&prop=imageinfo&iiprop=url|extmetadata|user|mime&iiurlwidth=800&format=json&origin=*`;

    const wikiRes = await axios.get(wikiUrl, {
      timeout: 8000,
      headers: { 'User-Agent': 'DosaAI/1.0 (FoodBot; Mayuresh)' }
    });

    const pages = wikiRes.data?.query?.pages;
    const images = [];

    if (pages) {
      Object.values(pages).forEach(page => {
        const info = page.imageinfo?.[0];
        if (
          info &&
          (info.mime === 'image/jpeg' || info.mime === 'image/png' || info.mime === 'image/webp')
        ) {
          const meta = info.extmetadata || {};
          const artist = stripHtmlTags(meta.Artist?.value) || info.user || 'Wikimedia Contributor';
          const license =
            stripHtmlTags(meta.LicenseShortName?.value) || 'See Wikimedia Commons page';
          const credit = stripHtmlTags(meta.Credit?.value) || null;

          images.push({
            id: page.pageid,
            title: page.title.replace(/^File:/, '').replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
            url: info.url,
            thumbUrl: info.thumburl || info.url,
            photographer: artist,
            credit,
            license,
            source: 'Wikimedia Commons',
            sourceUrl: info.descriptionurl || 'https://commons.wikimedia.org'
          });
        }
      });
    }

    res.json({
      query,
      count: images.length,
      source: 'Wikimedia Commons',
      images
    });
  } catch (err) {
    console.error('Image Search Error:', err.message);
    res.status(502).json({
      error: 'Unable to fetch images from Wikimedia Commons.',
      details: err.message
    });
  }
});

// ----------------------------------------------------------------------------
// 5. STATIC ASSET SERVING & SPA FALLBACK (Unified Single Server)
// ----------------------------------------------------------------------------
const clientDistPath = path.join(__dirname, '../client/dist');

app.get('/favicon.ico', (req, res) => res.status(204).end());

if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
}

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  const indexPath = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  return res.status(503).send('Frontend build not found. Run "npm run build" first.');
});

// Global error handler (including Multer file size/type rejections)
app.use((err, req, res, next) => {
  console.error('Server Error:', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Image file size exceeds the 5MB limit.' });
  }
  return res.status(err.status || 400).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 DOSA AI Unified Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
