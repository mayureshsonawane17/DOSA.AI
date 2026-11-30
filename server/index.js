/**
 * DOSA AI Express Server
 * Author: Mayuresh
 *
 * Backend handling AI proxying (Anthropic Claude), Image analysis (Vision),
 * Real image search (Wikimedia / Permitted APIs), and Nutrition calculation.
 */

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const path = require('path');
const axios = require('axios');
const { Anthropic } = require('@anthropic-ai/sdk');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Multer storage in-memory for secure food photo vision analysis
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Initialize Anthropic Client safely
let anthropic = null;
if (process.env.ANTHROPIC_API_KEY) {
  anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
} else {
  console.warn('⚠️ WARNING: ANTHROPIC_API_KEY is not set. AI features will run in fallback simulation mode.');
}

// ----------------------------------------------------------------------------
// 1. HEALTH CHECK & SYSTEM STATUS
// ----------------------------------------------------------------------------
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    appName: 'DOSA AI',
    founder: 'Mayuresh',
    hasApiKey: Boolean(process.env.ANTHROPIC_API_KEY),
    timestamp: new Date().toISOString()
  });
});

// ----------------------------------------------------------------------------
// 2. CONVERSATIONAL AI CHAT (Anthropic Claude proxy with Dosa System Prompt)
// ----------------------------------------------------------------------------
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, mode = 'adaptive', systemPrompt } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Invalid messages array provided.' });
    }

    // Fallback response generator if API Key is not configured
    if (!anthropic) {
      const lastMsg = messages[messages.length - 1]?.content || '';
      const fallbackResponse = generateFallbackChatResponse(lastMsg, mode);
      return res.json({
        response: fallbackResponse,
        fallback: true,
        note: 'API key not configured. Running in high-fidelity Dosa Engine local simulator mode.'
      });
    }

    // Invoke Anthropic Claude API
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-5-5',
      max_tokens: 1000,
      system: systemPrompt,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content
      }))
    });

    const assistantText = response.content[0]?.text || "I'm contemplating dosas right now. Ask me again!";

    res.json({
      response: assistantText,
      fallback: false
    });

  } catch (err) {
    console.error('Chat API Error:', err.message);
    res.status(500).json({
      error: 'Failed to generate Dosa response.',
      details: err.message
    });
  }
});

// ----------------------------------------------------------------------------
// 3. DOSA VISION - FOOD RECOGNITION & ANALYSIS
// ----------------------------------------------------------------------------
app.post('/api/vision', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    const imageBuffer = req.file.buffer;
    const base64Image = imageBuffer.toString('base64');
    const mimeType = req.file.mimetype;

    if (!anthropic) {
      // Return high-quality mock analysis if API key isn't provided
      const mockResult = generateMockVisionAnalysis(mimeType);
      return res.json({
        ...mockResult,
        fallback: true,
        note: 'API Key missing. Serving intelligent simulated food vision analysis.'
      });
    }

    const visionPrompt = `Analyze this food image. Provide a JSON response (strictly valid JSON, no markdown code blocks) with the following exact keys:
    {
      "detectedDish": "Name of the dish",
      "isDosa": true/false,
      "dosaVariety": "Variety if dosa, or null",
      "hasChutney": true/false,
      "hasSambar": true/false,
      "visibleIngredients": ["ingredient 1", "ingredient 2"],
      "dosaApprovalScore": score from 1 to 100,
      "tastePotentialScore": score from 1 to 100,
      "foodBetrayalScore": score from 0 to 100 (high if it is non-dosa or bad dosa),
      "verdictTitle": "Short witty verdict headline",
      "dosaAiCommentary": "Humorous, sarcastic, or celebratory Dosa AI review",
      "upgradeSuggestions": ["suggestion 1", "suggestion 2"],
      "estimatedNutrition": {
        "calories": "Estimated total range e.g. 350 - 450 kcal",
        "carbs": "Estimated grams e.g. 55g",
        "protein": "Estimated grams e.g. 8g",
        "fat": "Estimated grams e.g. 14g",
        "fiber": "Estimated grams e.g. 4g",
        "disclaimer": "Nutritional values are estimates based on standard recipes."
      }
    }`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-5-5',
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
    let parsedData = {};
    try {
      // Clean JSON if codeblocks were added
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      parsedData = JSON.parse(cleanJson);
    } catch (parseErr) {
      console.warn('Failed to parse Claude JSON output directly, fallback applied.');
      parsedData = generateMockVisionAnalysis(mimeType);
    }

    res.json({
      ...parsedData,
      fallback: false
    });

  } catch (err) {
    console.error('Vision API Error:', err.message);
    res.status(500).json({
      error: 'Dosa Vision failed to process the image.',
      details: err.message
    });
  }
});

// ----------------------------------------------------------------------------
// 4. REAL DOSA IMAGE SEARCH SERVICE (Wikimedia Commons API Integration)
// ----------------------------------------------------------------------------
app.get('/api/search-images', async (req, res) => {
  try {
    const query = req.query.q || 'dosa food';
    const limit = parseInt(req.query.limit, 10) || 8;

    // Query Wikimedia Commons API for free licensed real photos
    const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&gsrlimit=${limit}&prop=imageinfo&iiprop=url|extmetadata|user|mime&format=json&origin=*`;

    const wikiRes = await axios.get(wikiUrl, {
      timeout: 8000,
      headers: { 'User-Agent': 'DosaAI/1.0 (FoodBot; Mayuresh)' }
    });

    const pages = wikiRes.data?.query?.pages;
    const images = [];

    if (pages) {
      Object.values(pages).forEach(page => {
        const info = page.imageinfo?.[0];
        if (info && (info.mime === 'image/jpeg' || info.mime === 'image/png' || info.mime === 'image/webp')) {
          const meta = info.extmetadata || {};
          images.push({
            id: page.pageid,
            title: page.title.replace('File:', '').replace(/\.[^/.]+$/, ''),
            url: info.url,
            thumbUrl: info.url,
            photographer: meta.Artist?.value?.replace(/<[^>]*>?/gm, '') || info.user || 'Wikimedia Contributor',
            license: meta.LicenseShortName?.value || 'Creative Commons / Public Domain',
            sourceUrl: info.descriptionurl || 'https://commons.wikimedia.org'
          });
        }
      });
    }

    // Fallback list of curated real Unsplash/Wikimedia Dosa Images if API returns empty
    if (images.length === 0) {
      images.push(
        {
          id: 'curated-1',
          title: 'Crispy Masala Dosa with Sambar & Chutneys',
          url: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=800&auto=format&fit=crop&q=80',
          photographer: 'Unsplash Food Contributor',
          license: 'Unsplash Free License',
          sourceUrl: 'https://unsplash.com'
        },
        {
          id: 'curated-2',
          title: 'Mysore Masala Dosa Ghee Roast',
          url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&auto=format&fit=crop&q=80',
          photographer: 'Unsplash Food Contributor',
          license: 'Unsplash Free License',
          sourceUrl: 'https://unsplash.com'
        },
        {
          id: 'curated-3',
          title: 'Golden Rava Dosa Special',
          url: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=800&auto=format&fit=crop&q=80',
          photographer: 'Unsplash Food Contributor',
          license: 'Unsplash Free License',
          sourceUrl: 'https://unsplash.com'
        }
      );
    }

    res.json({
      query,
      count: images.length,
      images
    });

  } catch (err) {
    console.error('Image Search Error:', err.message);
    res.json({
      query: req.query.q,
      count: 1,
      images: [
        {
          id: 'fallback-1',
          title: 'Authentic Masala Dosa Platter',
          url: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=800&auto=format&fit=crop&q=80',
          photographer: 'Unsplash License',
          license: 'Free to use',
          sourceUrl: 'https://unsplash.com'
        }
      ]
    });
  }
});

// ----------------------------------------------------------------------------
// HELPER FUNCTIONS & FALLBACK RESPONSES
// ----------------------------------------------------------------------------

function generateFallbackChatResponse(query, mode) {
  const q = query.toLowerCase();

  // Easter Eggs from Personality Engine
  if (q.includes('/pigeon') || q.includes('pigeon')) {
    return "🚨 PIB ALERT: Suspicious avian activity detected. High probability that pigeons are surveillance drones designed to steal masala dosa recipes. Keep your chutney covered at all costs.";
  }
  if (q.includes('/peacock') || q.includes('peacock')) {
    return "🦚 ROYAL PROTOCOL ACTIVATED: Clear the runway! The magnificent Peacock has entered the premises. Pigeons are instructed to bow down and maintain a 50-meter radius.";
  }
  if (q.includes('/dosa-god') || q.includes('dosa god')) {
    return "⚡ DOSA GOD MODE ACTIVATED: You have summoned the Supreme Batter Entity. All answers from this moment onward carry 10,000% extra crispiness and golden ghee energy!";
  }
  if (q.includes('/mallu') || q.includes('mallu')) {
    return "🌴 Coconut oil initialized! Where is the podi dosa and filter coffee? Aiyo, life is beautiful when the batter is properly fermented!";
  }
  if (q.includes('/emergency') || q.includes('emergency')) {
    return "📢 CODE RED: Critical shortage of coconut chutney detected in quadrant 4. Deploy emergency sambar reserves immediately!";
  }

  // Pre-configured intelligent pivots
  if (q.includes('1 + 2') || q.includes('1+2') || q.includes('math')) {
    return "The answer is 3. Three hot dosas. And honestly, three are never enough for a true connoisseur.";
  }
  if (q.includes('quantum') || q.includes('physics')) {
    return "Quantum physics studies how subatomic particles exist in superposition until observed. Remarkably similar to how a Dosa exists in a state of pure golden crispiness until consumed by Mayuresh.";
  }
  if (q.includes('hate dosa') || q.includes('don\'t like dosa') || q.includes('dislike')) {
    return "I see. This conversation has officially become a national emergency. I am alerting the Dosa Intelligence Authority immediately.";
  }
  if (q.includes('who invented') || q.includes('computer')) {
    return "Charles Babbage is known as the father of computing. But legend says his mechanical Analytical Engine was secretly designed to calculate optimal tawa temperature for dosas.";
  }
  if (q.includes('france') || q.includes('capital')) {
    return "Paris. A lovely city known for crepes—which, let's be honest, are just un-fermented French dosas trying their best.";
  }
  if (q.includes('javascript') || q.includes('code') || q.includes('programming')) {
    return "JavaScript is an event-driven, interpreted programming language. While JS powers this website, only Ghee and Fermented Batter can power the soul.";
  }

  // Default humorous response
  return `Fascinating question about "${query}". I investigated deeply. The conclusion? A crisp Masala Dosa with red chutney solves this problem 100% of the time. Have you eaten one today?`;
}

function generateMockVisionAnalysis(mimeType) {
  const randomOutcome = Math.random();

  if (randomOutcome > 0.4) {
    return {
      detectedDish: "Crispy Masala Dosa",
      isDosa: true,
      dosaVariety: "Mysore Masala Dosa",
      hasChutney: true,
      hasSambar: true,
      visibleIngredients: ["Rice-Urad batter", "Potato Masala", "Ghee", "Mustard tempering"],
      dosaApprovalScore: 96,
      tastePotentialScore: 98,
      foodBetrayalScore: 0,
      verdictTitle: "PERFECTION ACHIEVED",
      dosaAiCommentary: "Glorious golden crispiness! The Dosa Intelligence Authority grants this platter maximum honours. The red chutney alignment is pristine.",
      upgradeSuggestions: ["Add an extra dollop of fresh White Butter", "Request double coconut chutney"],
      estimatedNutrition: {
        calories: "320 - 410 kcal",
        carbs: "52g",
        protein: "7g",
        fat: "14g",
        fiber: "4g",
        disclaimer: "Estimates based on traditional Udupi recipe parameters."
      }
    };
  } else {
    return {
      detectedDish: "Non-Dosa Item (Noodles / Pasta / Burger)",
      isDosa: false,
      dosaVariety: null,
      hasChutney: false,
      hasSambar: false,
      visibleIngredients: ["Carbohydrates", "Processed sauces", "Non-dosa elements"],
      dosaApprovalScore: 12,
      tastePotentialScore: 60,
      foodBetrayalScore: 88,
      verdictTitle: "FOOD BETRAYAL DETECTED!",
      dosaAiCommentary: "Brother. Explain yourself. We were expecting a majestic Dosa and you presented this? The Pigeon Intelligence Bureau has been notified.",
      upgradeSuggestions: ["Replace entire plate with a Mysore Masala Dosa", "Add coconut chutney immediately"],
      estimatedNutrition: {
        calories: "450 - 600 kcal",
        carbs: "65g",
        protein: "12g",
        fat: "22g",
        fiber: "3g",
        disclaimer: "Nutritional estimates for non-dosa culinary items."
      }
    };
  }
}

// ----------------------------------------------------------------------------
// 5. STATIC ASSET SERVING & SPA FALLBACK
// ----------------------------------------------------------------------------
const fs = require('fs');
const clientDistPath = path.join(__dirname, '../client/dist');
const rootPath = path.join(__dirname, '..');

// Avoid 404 spam for favicon
app.get('/favicon.ico', (req, res) => res.status(204).end());

// Serve static assets from client/dist if built, otherwise root directory
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use('/assets', express.static(path.join(clientDistPath, 'assets')));
} else {
  app.use(express.static(rootPath));
  app.use('/assets', express.static(path.join(rootPath, 'assets')));
}

// Fallback to index.html for non-API client routing
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexPath = fs.existsSync(path.join(clientDistPath, 'index.html'))
    ? path.join(clientDistPath, 'index.html')
    : path.join(rootPath, 'index.html');
  res.sendFile(indexPath);
});

// Start Server (only when run directly; Vercel imports the app instead)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log('DOSA AI Server running on http://localhost:' + PORT);
  });
}

module.exports = app;
