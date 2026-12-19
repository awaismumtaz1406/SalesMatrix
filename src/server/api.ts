import { createClient } from '@supabase/supabase-js';
import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();


const app = express();


app.disable('x-powered-by');
app.use('/api', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
// Per-instance abuse protection; distributed quotas are still required in production.
const requestWindows = new Map<string, { count: number; expires: number }>();
app.use('/api', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const now = Date.now();
  for (const [key, window] of requestWindows) {
    if (window.expires <= now) requestWindows.delete(key);
  }
  const key = req.ip || 'unknown';
  let window = requestWindows.get(key);
  if (!window) {
    if (requestWindows.size >= 10000) return res.status(503).json({ error: 'Service busy' });
    window = { count: 0, expires: now + 60000 };
    requestWindows.set(key, window);
  }
  if (window.count >= 20) {
    res.setHeader('Retry-After', String(Math.ceil((window.expires - now) / 1000)));
    return res.status(429).json({ error: 'Too many requests' });
  }
  window.count++;
  next();
});
// Verify tokens against the deployment's trusted Supabase project, never a client-supplied URL.
app.use('/api', async (req, res, next) => {
  if (req.method !== 'POST') return next();
  const token = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '')?.[1];
  if (!token || token.length > 8192) return res.status(401).json({ error: 'Authentication required' });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(503).json({ error: 'Authentication unavailable' });
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: 'Invalid session' });
    next();
  } catch {
    return res.status(503).json({ error: 'Authentication unavailable' });
  }
});
app.use(express.json({ limit: '4mb' }));

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing. Please ensure your API key is configured.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Model alias: Nano-Banana -> gemini-3.1-flash-lite-image
const NANO_BANANA_MODEL = 'gemini-3.1-flash-lite-image';
const COPY_TEXT_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_TEXT_MODEL = 'gemini-flash-latest';

// Accept only canonical, bounded image data URLs with matching file signatures.
const parseBase64Image = (dataUrl: unknown) => {
  if (typeof dataUrl !== 'string' || dataUrl.length > 4 * 1024 * 1024) return null;
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match || match[2].length % 4 !== 0) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 3 * 1024 * 1024 || bytes.toString('base64') !== match[2]) return null;
  const mimeType = match[1];
  const valid = mimeType === 'image/png'
    ? bytes.length >= 24 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    : mimeType === 'image/jpeg'
      ? bytes.length >= 4 && bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
      : bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return valid ? { mimeType, data: match[2] } : null;
};

// API: Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    model: NANO_BANANA_MODEL,
    
  });
});

// API: AI Corporate Sales Analysis
app.post('/api/analyze-data', async (req: Request, res: Response) => {
  try {
    const { summary, question, sampleCount, topCategory, topRegion, topSalesRep } = req.body || {};
    
    if (!summary || typeof summary !== 'object' || !['totalSales','cogs','grossProfit','operatingExpenses','netProfit','grossMargin','netMargin','opexRatio','avgOrderValue','totalOrders','totalUnits'].every(key => typeof summary[key] === 'number' && Number.isFinite(summary[key])) || (question !== undefined && (typeof question !== 'string' || question.length > 4000))) {
      return res.status(400).json({ error: 'Invalid financial summary or question' });
    }
    const validSegment = (segment: any, metric: 'share' | 'deals') => segment == null || (typeof segment === 'object' && typeof segment.name === 'string' && segment.name.length <= 256 && typeof segment.sales === 'number' && Number.isFinite(segment.sales) && typeof segment[metric] === 'number' && Number.isFinite(segment[metric]));
    if (!validSegment(topCategory, 'share') || !validSegment(topRegion, 'share') || !validSegment(topSalesRep, 'deals') || (sampleCount !== undefined && (!Number.isSafeInteger(sampleCount) || sampleCount < 0))) {
      return res.status(400).json({ error: 'Invalid segment or sample count' });
    }
    let source = 'gemini';
    let analysis = '';
    try {
      const ai = getGeminiClient();
      const prompt = `You are an elite Chief Revenue Officer & Senior Financial Analyst.
Analyze the following corporate P&L performance dataset:
- Total Sales: $${summary?.totalSales?.toLocaleString()}
- Cost of Goods Sold (COGS): $${summary?.cogs?.toLocaleString()}
- Gross Profit: $${summary?.grossProfit?.toLocaleString()} (Gross Margin: ${summary?.grossMargin?.toFixed(1)}%)
- Operating Expenses (OPEX): $${summary?.operatingExpenses?.toLocaleString()} (${summary?.opexRatio?.toFixed(1)}% of Sales)
- Net Profit: $${summary?.netProfit?.toLocaleString()} (Net Margin: ${summary?.netMargin?.toFixed(1)}%)
- Total Transactions: ${summary?.totalOrders}
- Total Units Sold: ${summary?.totalUnits}
- Average Order Value: $${summary?.avgOrderValue?.toFixed(2)}
- Top Product Category: ${topCategory?.name} ($${topCategory?.sales?.toLocaleString()} - ${topCategory?.share?.toFixed(1)}% share)
- Top Operating Region: ${topRegion?.name} ($${topRegion?.sales?.toLocaleString()} - ${topRegion?.share?.toFixed(1)}% share)
- Top Sales Rep: ${topSalesRep?.name} ($${topSalesRep?.sales?.toLocaleString()} - ${topSalesRep?.deals} deals)
- Sample Transactions Analyzed: ${sampleCount}

User Query: "${question || 'Executive financial briefing analyzing Total Sales, COGS, Gross Profit, Operating Expenses, and Net Profit with tactical optimization recommendations'}"

Format your response as an executive briefing with concise, high-impact bullet points and tactical recommendations. Focus on P&L flow, COGS reduction, OPEX discipline, gross and net margin preservation, regional growth vectors, and quota management.`;

      const response = await ai.models.generateContent({
        model: COPY_TEXT_MODEL,
        contents: prompt,
      });
      analysis = response.text || '';
    } catch (e: any) {
      console.warn('Gemini analysis unavailable');
      source = 'local-summary';
      analysis = `### Local financial summary (AI unavailable)\n\n` +
        `• **1. Total Sales**: Closed **$${summary?.totalSales?.toLocaleString()}** across **${summary?.totalOrders}** contracts.\n` +
        `• **2. Cost of Goods Sold (COGS)**: **$${summary?.cogs?.toLocaleString()}** representing direct delivery and unit licensing.\n` +
        `• **3. Gross Profit**: **$${summary?.grossProfit?.toLocaleString()}** delivering a **${summary?.grossMargin?.toFixed(1)}%** gross margin.\n` +
        `• **4. Operating Expenses (OPEX)**: **$${summary?.operatingExpenses?.toLocaleString()}** invested across sales, marketing, and distribution.\n` +
        `• **5. Net Profit (Bottom Line)**: Retained **$${summary?.netProfit?.toLocaleString()}** with a **${summary?.netMargin?.toFixed(1)}%** net profit margin.\n\n` +
        `• **Tactical Recommendation**: Review discount and operating expense trends before setting targets.`;
    }

    res.json({ analysis, source });
  } catch (error: any) {
    res.status(500).json({ error: 'Analysis failed' });
  }
});

const validProduct = (product: any): boolean => {
  if (!product || typeof product !== 'object' || Array.isArray(product) ||
      typeof product.name !== 'string' || !product.name.trim() || product.name.length > 256) return false;
  const fields = ['category', 'description', 'primaryColor', 'secondaryColor', 'accentColor', 'signatureDetails', 'aesthetic', 'tagline'];
  if (!fields.every(key => product[key] == null || (typeof product[key] === 'string' && product[key].length <= 4000))) return false;
  const materials = product.materials;
  return materials == null || (typeof materials === 'string' && materials.length <= 4000) ||
    (Array.isArray(materials) && materials.length <= 50 && materials.every(item => typeof item === 'string' && item.length <= 256));
};
const validMedium = (key: unknown): key is string => typeof key === 'string' && key.trim().length > 0 && key.length <= 128;

// API: Generate Master Product Anchor Shot
app.post('/api/generate-master', async (req: Request, res: Response) => {
  try {
    const { product } = req.body || {};
    if (!validProduct(product)) {
      return res.status(400).json({ error: 'Product details are required' });
    }

    const ai = getGeminiClient();

    const prompt = `A pristine, award-winning studio hero product photograph of "${product.name}", a premium ${product.category}.
Product Description & Form: ${product.description}.
Materials and Finishes: ${Array.isArray(product.materials) ? product.materials.join(', ') : product.materials}.
Color Scheme: Primary color ${product.primaryColor}, secondary color ${product.secondaryColor}, with ${product.accentColor} accent highlights.
Signature Details: ${product.signatureDetails || 'Minimalist elegance, precise geometric contours, subtle debossed branding'}.
Design Aesthetic: ${product.aesthetic || 'Modern minimalist, clean architectural lines'}.
Tagline/Logo concept on product: "${product.tagline || product.name}".
Environment: Floating or standing on a sleek museum-grade pedestal in a high-end minimalist studio with soft directional diffusion lighting, subtle soft shadows, 8k resolution, crisp product photography.
CRITICAL CONSTRAINT: Absolutely NO people, no humans, no faces, no hands, no fingers, no silhouettes. Solely the standalone product in immaculate studio isolation.`;

    const response = await ai.models.generateContent({
      model: NANO_BANANA_MODEL,
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: '1:1',
        },
      },
    });

    let generatedImageUrl = '';
    let textResponse = '';

    if (response.candidates && response.candidates[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          generatedImageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          textResponse += part.text;
        }
      }
    }

    if (!generatedImageUrl) {
      return res.status(500).json({
        error: 'Image generation returned no image. Please try again.',
      });
    }

    res.json({
      imageUrl: generatedImageUrl,
      promptUsed: prompt,
      textNotes: textResponse,
    });
  } catch (error: any) {
    console.error('Master product image generation failed');
    res.status(500).json({
      error: 'Generation failed',
    });
  }
});

// Helper for medium prompts
const getMediumPrompt = (
  mediumKey: string,
  product: any,
  aspectRatio: string
) => {
  const materialsList = Array.isArray(product.materials) ? product.materials.join(', ') : product.materials;
  const productDesignSpec = `[PRODUCT DESIGN SPECIFICATIONS:
Name: ${product.name}
Category: ${product.category}
Form & Appearance: ${product.description}
Materials & Texture: ${materialsList}
Palette: Primary ${product.primaryColor}, Secondary ${product.secondaryColor}, Accent ${product.accentColor}
Signature Detailing: ${product.signatureDetails}
Tagline: "${product.tagline || ''}"]`;

  let mediumContext = '';

  switch (mediumKey) {
    case 'billboard':
      mediumContext = `A colossal, high-impact outdoor highway or metropolitan skyline billboard advertisement towering above an open urban road at dusk. The billboard features an epic commercial display of the EXACT same product shown in the reference image. The billboard layout prominently displays the compelling, legible brand tagline: "${product.tagline || product.name}" rendered in bold, modern, crisp architectural typography with high contrast against the sky. Architectural spotlights illuminate the billboard structure against a twilight sky with city building silhouettes. Ultra-photorealistic outdoor perspective shot from a low-angle vehicle vantage point. The tagline text is crisp, clean, and seamlessly integrated into the billboard artwork.`;
      break;

    case 'newspaper':
      mediumContext = `A striking full-page advertisement printed inside a premium broadsheet newspaper (Sunday edition, financial or design paper) laid flat open on a dark oak studio table. The ad prominently displays the EXACT same product shown in the reference image. The advertisement layout features the compelling brand tagline: "${product.tagline || product.name}" printed as a crisp, legible, dignified editorial headline in classic serif typography with high-contrast newsprint black ink. Tactile newsprint paper texture, fine halftone print dot pattern, macro flatlay angle capturing the authentic crinkled newsprint edge and open newspaper fold.`;
      break;

    case 'social_post':
      mediumContext = `A viral, aesthetically pleasing social media feed advertisement and square lifestyle creative for the product. The EXACT same product shown in the reference image is artfully placed alongside complementary minimalist props (such as a smooth travertine slab, architectural geometric pedestal, and casting soft palm/foliage shadows). The creative features a modern graphic overlay badge with the bold, legible brand tagline: "${product.tagline || product.name}" in clean, readable typography complementing the aesthetic. Sunny golden-hour ray of light, immaculate depth of field, top-down 45-degree angle, tailored for an Instagram / Pinterest design feed.`;
      break;

    case 'subway':
      mediumContext = `A large backlit advertising lightbox poster mounted on the polished concrete wall of an ultra-modern, serene underground subway transit terminal. The ad poster prominently features the EXACT same product shown in the reference image, crisp and vibrant under uniform internal illumination. Sleek reflective granite floor, brushed stainless steel architectural elements, atmospheric transit lighting, quiet and empty platform.`;
      break;

    case 'magazine':
      mediumContext = `A double-page spread advertisement inside a glossy high-end architectural and fashion magazine (like Kinfolk or Monocle) resting open on a polished stone surface. The advertisement showcases the EXACT same product from the reference image in high-fashion editorial framing with bespoke Swiss serif typography, generous white space, and rich print gloss reflections.`;
      break;

    case 'retail_vitrine':
      mediumContext = `A luxury boutique flagship store window vitrine display. The EXACT same product from the reference image is elevated on a bespoke illuminated brushed-metal pedestal inside a spotless glass showcase. Warm museum spotlighting, architectural background shelving with soft bokeh, reflections on the ultra-clear glass, high-end gallery retail ambiance.`;
      break;

    case 'digital_kiosk':
      mediumContext = `A tall vertical interactive smart digital advertising kiosk / bus shelter display on an upscale city sidewalk on a rainy evening. The glowing high-resolution digital display screen displays the EXACT same product from the reference image with vibrant color contrast. Wet asphalt reflecting vibrant city lights, rain droplets on the display casing, dramatic vertical framing.`;
      break;

    case 'merch_tote':
      mediumContext = `A heavy organic cotton canvas tote bag merchandise mockup laid flat on a neutral linen backdrop. The tote bag features a high-definition screen-printed artistic graphic and branding illustration of the EXACT same product from the reference image, complete with clean typography and brand mark. Crisp natural daylight, detailed textile weave texture.`;
      break;

    default:
      mediumContext = `A high-end advertising placement showcasing the EXACT same product from the reference image in a premium commercial setting with pristine lighting and bold brand identity.`;
      break;
  }

  const prompt = `Create an authentic, professional advertising campaign image for the medium: ${mediumKey.toUpperCase()}.
${productDesignSpec}

SCENE DESCRIPTION:
${mediumContext}

CRITICAL CONSISTENCY DIRECTIVE:
The product depicted in the advertisement MUST be 100% consistent with the master product reference image and design specifications. Maintain the exact same geometry, body shape, materials, textures, color scheme (${product.primaryColor}, ${product.secondaryColor}, ${product.accentColor}), and distinct design details.

STRICT MANDATORY CONSTRAINT:
Absolutely NO people, no humans, no faces, no hands, no fingers, no pedestrians, no models, no crowd, no silhouettes of people. The scene must have ZERO human presence. Only show the advertising medium, the product, and its architectural/studio environment.`;

  return prompt;
};

// API: Generate Medium Image
app.post('/api/generate-medium', async (req: Request, res: Response) => {
  try {
    const { mediumKey, product, aspectRatio, customPromptAdjustment } = req.body || {};
    if (!validMedium(mediumKey) || !validProduct(product) || (aspectRatio != null && !['1:1', '3:4', '4:3', '9:16', '16:9'].includes(aspectRatio)) || (customPromptAdjustment != null && (typeof customPromptAdjustment !== 'string' || customPromptAdjustment.length > 4000))) {
      return res.status(400).json({ error: 'Medium key and product details are required' });
    }

    const targetAspectRatio = (aspectRatio || '1:1') as '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
    let prompt = getMediumPrompt(mediumKey, product, targetAspectRatio);

    if (customPromptAdjustment && typeof customPromptAdjustment === 'string') {
      prompt += `\nADDITIONAL ARTISTIC DIRECTION: ${customPromptAdjustment}`;
    }

    const contentsParts: any[] = [];

    // If masterImage is provided, pass it as reference image for visual consistency!
    if (product.masterImage != null && product.masterImage !== '') {
      const image = parseBase64Image(product.masterImage);
      if (!image) return res.status(400).json({ error: 'Invalid reference image' });
      const { data, mimeType } = image;
      contentsParts.push({
        inlineData: {
          data,
          mimeType,
        },
      });
      prompt = `Using the attached image as the authoritative Master Product Reference:\n` + prompt;
    }

    contentsParts.push({
      text: prompt,
    });

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: NANO_BANANA_MODEL,
      contents: {
        parts: contentsParts,
      },
      config: {
        imageConfig: {
          aspectRatio: targetAspectRatio,
        },
      },
    });

    let generatedImageUrl = '';
    let textResponse = '';

    if (response.candidates && response.candidates[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          generatedImageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          textResponse += part.text;
        }
      }
    }

    if (!generatedImageUrl) {
      return res.status(500).json({
        error: 'Image generation returned no image. Please try again.',
      });
    }

    res.json({
      imageUrl: generatedImageUrl,
      promptUsed: prompt,
      aspectRatio: targetAspectRatio,
    });
  } catch (error: any) {
    console.error('Medium image generation failed');
    res.status(500).json({
      error: 'Generation failed',
    });
  }
});

// API: Generate Tailored Ad Copy for a Medium
app.post('/api/generate-copy', async (req: Request, res: Response) => {
  try {
    const { mediumKey, product } = req.body || {};
    if (!validMedium(mediumKey) || !validProduct(product)) {
      return res.status(400).json({ error: 'Product details required' });
    }

    const ai = getGeminiClient();

    const prompt = `You are a world-class creative advertising director. Write specialized advertising copy for "${product.name}" (${product.category}), tailored specifically for the advertising medium: ${mediumKey.toUpperCase()}.
Product details:
- Tagline: ${product.tagline}
- Description: ${product.description}
- Aesthetic: ${product.aesthetic}
- Key details: ${product.signatureDetails}

Output JSON format with these exact keys:
{
  "headline": "Short, punchy, memorable headline for this medium",
  "subheadline": "Supporting subhead (1 sentence)",
  "body": "Compelling ad copy suitable for ${mediumKey}",
  "callToAction": "Clear call to action",
  "tagline": "Refined brand tagline"
}
Ensure the tone matches the medium (e.g. billboard = ultra-concise 4-6 words; newspaper = sophisticated editorial prose; social = engaging and trendy).
Respond ONLY with valid JSON.`;

    const response = await ai.models.generateContent({
      model: COPY_TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    let copyData = {};
    try {
      const parsed = JSON.parse(text);
      const keys = ['headline', 'subheadline', 'body', 'callToAction', 'tagline'] as const;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
          !keys.every(key => typeof parsed[key] === 'string' && parsed[key].trim().length > 0 && parsed[key].length <= 4000)) {
        throw new Error('Invalid generated copy');
      }
      copyData = Object.fromEntries(keys.map(key => [key, parsed[key]]));
    } catch {
      copyData = {
        headline: product.name,
        subheadline: product.tagline || product.name,
        body: product.description || product.name,
        callToAction: 'Discover More',
        tagline: product.tagline || product.name,
      };
    }

    res.json(copyData);
  } catch (error: any) {
    console.error('Ad copy generation failed');
    res.status(500).json({
      error: 'Generation failed',
    });
  }
});

// API: Generate Compelling Taglines & Placement Tips for Billboard, Newspaper, and Social
app.post('/api/generate-taglines', async (req: Request, res: Response) => {
  const { product, tone } = req.body || {};
  if (!validProduct(product) || (tone != null && (typeof tone !== 'string' || tone.length > 256))) {
    return res.status(400).json({ error: 'Product name and details are required' });
  }

  try {
    const ai = getGeminiClient();

    const prompt = `You are an elite creative director at a world-class advertising agency.
Generate 5 compelling, memorable, high-impact brand taglines / slogans for the following product:
Product Name: ${product.name}
Category: ${product.category || 'Product'}
Description: ${product.description || ''}
Design Aesthetic: ${product.aesthetic || 'Modern'}
Signature Details: ${product.signatureDetails || ''}
Tone Preference: ${tone || 'diverse mix of minimalist, bold, and luxurious'}

Each tagline must be designed so it can be legibly and beautifully integrated into advertising visuals across three key mediums:
1. Billboard (Needs high contrast, punchy readability at a distance)
2. Broadsheet Newspaper Ad (Editorial sophistication, classic serif typography)
3. Social Media Creative (Hook-driven, modern, bold aesthetic)

STRICT MANDATORY RULE:
No people, models, human faces, or body parts are featured in any ad shots. The tagline should celebrate the object, industrial design, craftsmanship, innovation, or sensory experience.

Respond with a JSON object containing an array of 5 tagline objects with this exact structure:
{
  "taglines": [
    {
      "tagline": "The compelling tagline phrase (3 to 7 words)",
      "style": "Tone / Style name (e.g., Minimalist & Architectural, Bold Provocation, Luxe Precision)",
      "reasoning": "Why this resonates with the product identity",
      "billboardPlacementTip": "How to lay out this tagline on a massive outdoor highway billboard",
      "newspaperPlacementTip": "How to lay out this tagline in a classic newsprint broadsheet ad",
      "socialPlacementTip": "How to lay out this tagline in a modern square feed graphic"
    }
  ]
}

Respond ONLY with valid JSON.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: COPY_TEXT_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });
    } catch (modelErr) {
      console.warn('Primary text model failed; attempting fallback');
      response = await ai.models.generateContent({
        model: FALLBACK_TEXT_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });
    }

    const text = response?.text || '{"taglines": []}';
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }

    if (!data || !Array.isArray(data.taglines) || data.taglines.length === 0) {
      data = {
        taglines: [
          {
            tagline: `${product.name}. Designed Beyond Compromise.`,
            style: 'Minimalist & Prestigious',
            reasoning: 'Focuses on singular engineering and pure sculptural form.',
            billboardPlacementTip: 'Upper architectural header in crisp bold sans-serif with high sky contrast.',
            newspaperPlacementTip: 'Centered italic serif subheader below brand name with ink texture.',
            socialPlacementTip: 'Lower third high-contrast frosted badge.',
          },
          {
            tagline: `Pure Form. Infinite Resonance.`,
            style: 'Poetic & Architectural',
            reasoning: 'Highlights the aesthetic materials and acoustic precision.',
            billboardPlacementTip: 'Massive all-caps display across top horizon.',
            newspaperPlacementTip: 'Editorial full-width kicker headline in classic Roman serif.',
            socialPlacementTip: 'Floating center badge overlay with minimal drop-shadow.',
          },
          {
            tagline: `Silence the Noise. Own the Signal.`,
            style: 'Bold & Punchy',
            reasoning: 'Direct, provocative statement celebrating sensory immersion.',
            billboardPlacementTip: 'Bottom high-impact contrast band in heavy grotesque sans.',
            newspaperPlacementTip: 'Editorial sub-deck quote style.',
            socialPlacementTip: 'Punchy diagonal badge or bottom pill callout.',
          },
          {
            tagline: `Crafted in Sound. Defined by Design.`,
            style: 'Luxe Precision',
            reasoning: 'Bridges physical craftsmanship with performance excellence.',
            billboardPlacementTip: 'Top-left corner balanced against the towering product silhouette.',
            newspaperPlacementTip: 'Traditional print advertorial headline.',
            socialPlacementTip: 'Clean centered footer caption.',
          },
          {
            tagline: `The Shape of Pure Audio.`,
            style: 'Modern & Iconic',
            reasoning: 'Ultra-concise, instantly memorable tagline for global recognition.',
            billboardPlacementTip: 'Single-line centered hero typography directly above the product anchor.',
            newspaperPlacementTip: 'Bold serif masthead integration.',
            socialPlacementTip: 'Minimalist sticker-style brand mark overlay.',
          }
        ],
      };
    }

    res.json(data);
  } catch (error: any) {
    console.error('Tagline generation failed; using curated fallback');
    res.json({
      taglines: [
        {
          tagline: `${product.name || 'Brand'}. Designed Beyond Compromise.`,
          style: 'Minimalist & Prestigious',
          reasoning: 'Focuses on singular engineering and pure form.',
          billboardPlacementTip: 'Upper architectural header in crisp bold sans-serif.',
          newspaperPlacementTip: 'Centered italic serif subheader below brand name.',
          socialPlacementTip: 'Lower third high-contrast frosted badge.',
        },
        {
          tagline: 'Pure Form. Infinite Precision.',
          style: 'Architectural & Modern',
          reasoning: 'Speaks to premium materials and exact industrial tolerances.',
          billboardPlacementTip: 'Massive horizontal header spanning the billboard width.',
          newspaperPlacementTip: 'Classic broadsheet serif typography.',
          socialPlacementTip: 'Clean geometric typography badge.',
        }
      ]
    });
  }
});

app.use('/api', (_req, res) => { res.status(404).json({ error: 'API route not found' }); });
app.use((err: any, _req: Request, res: Response, _next: express.NextFunction) => {
  const status = err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : 500;
  res.status(status).json({ error: status === 413 ? 'Request too large' : status === 400 ? 'Invalid JSON' : 'Internal server error' });
});


export default app;
