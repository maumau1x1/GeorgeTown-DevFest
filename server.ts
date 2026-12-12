import 'dotenv/config';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { sanitizeScanResult } from './src/utils/safety.ts';
import { GEMINI_LANGUAGE_NAME } from './src/utils/i18n.ts';
import type { Language } from './src/types.ts';

// Single model constant
const GEMINI_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 30000;

const SYSTEM_INSTRUCTION =
  "You are an occupational-therapist-style home safety assessor. Report only hazards clearly visible in the photo. Be specific and practical. If the image is not a room or indoor space, return roomType 'not_a_room' and an empty hazards array. No medical advice. Respond in the requested language.";

const SCAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    roomType: {
      type: Type.STRING,
      description:
        "Type of indoor room (e.g. 'Living room', 'Bathroom'), or 'not_a_room' if not an indoor space.",
    },
    summary: {
      type: Type.STRING,
      description: 'One plain-language sentence summarizing the safety check.',
    },
    hazards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          label: {
            type: Type.STRING,
            description: 'Short, specific name of the visible hazard.',
          },
          category: {
            type: Type.STRING,
            enum: [
              'floor',
              'lighting',
              'support',
              'clutter',
              'wet',
              'furniture',
              'other',
            ],
          },
          severity: {
            type: Type.STRING,
            enum: ['high', 'medium', 'low'],
          },
          box_2d: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description:
              'Tight bounding box [ymin, xmin, ymax, xmax] normalized 0-1000 (0,0 top-left; 1000,1000 bottom-right).',
          },
          why: {
            type: Type.STRING,
            description: 'Max 20 words explaining why it increases fall risk.',
          },
          fix: {
            type: Type.STRING,
            description: 'Max 20 words describing a concrete practical fix.',
          },
          estCostRM: {
            type: Type.NUMBER,
            description: 'Estimated cost in Malaysian Ringgit (RM). 0 if free.',
          },
          diy: {
            type: Type.BOOLEAN,
            description: 'True if DIY, false if a helper or installer is needed.',
          },
        },
        propertyOrdering: [
          'id',
          'label',
          'category',
          'severity',
          'box_2d',
          'why',
          'fix',
          'estCostRM',
          'diy',
        ],
        required: [
          'id',
          'label',
          'category',
          'severity',
          'box_2d',
          'why',
          'fix',
          'estCostRM',
          'diy',
        ],
      },
    },
  },
  propertyOrdering: ['roomType', 'summary', 'hazards'],
  required: ['roomType', 'summary', 'hazards'],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithTimeout(
  ai: GoogleGenAI,
  imageBase64: string,
  mimeType: string,
  language: Language,
) {
  const languageName = GEMINI_LANGUAGE_NAME[language] || 'English';
  const prompt = [
    `Assess this indoor photo for older-adult fall hazards and respond strictly in ${languageName}.`,
    'Identify only the 2 to 6 clearest, genuinely visible hazards (avoid guessing hidden or distant background items).',
    'Category guide: floor (loose rugs, curled mat edges, uneven thresholds), wet (puddles, wet/slick bathroom tiles), clutter (cables, cords, shoes, boxes in walkways), lighting (dim corners, unlit hallways/stairs, glare), support (missing wall grab bar near toilet/shower or stair rail), furniture (low/unstable stools, obstructing chairs/tables).',
    'For box_2d, output tight integer coordinates [ymin, xmin, ymax, xmax] from 0 to 1000 matching the exact visible object/region.',
    'Use practical Malaysian Ringgit (RM) costs: RM 0 for moving/tidying items, RM 10-35 for tape/cord covers/night lights/mats, RM 80-150 for grab bar installation.',
  ].join(' ');

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const responsePromise = ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: SCAN_RESPONSE_SCHEMA,
        // ThinkingLevel.LOW cuts latency dramatically while keeping crisp box localization
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => {
        reject(new Error('Scan timed out after 30 seconds.'));
      });
    });

    const response = await Promise.race([responsePromise, timeoutPromise]);
    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Model returned an empty response.');
    }

    const parsed = JSON.parse(rawText);
    return sanitizeScanResult(parsed);
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/scan', async (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        language?: unknown;
      };

      if (typeof body.imageBase64 !== 'string' || body.imageBase64.length < 32) {
        res.status(400).json({ error: 'Please provide a valid room image.' });
        return;
      }

      const mimeType =
        typeof body.mimeType === 'string' &&
        /^image\/(jpeg|jpg|png|webp)$/i.test(body.mimeType)
          ? body.mimeType
          : 'image/jpeg';

      const language: Language =
        body.language === 'ms' || body.language === 'zh' ? body.language : 'en';

      const ai = getAiClient();

      // 30s timeout with 1 automatic retry
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await callGeminiWithTimeout(
            ai,
            body.imageBase64,
            mimeType,
            language,
          );
          console.log(
            `[scan] completed in ${Date.now() - startedAt}ms (attempt ${attempt + 1}, hazards: ${result.hazards.length})`,
          );
          res.json(result);
          return;
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (/API_KEY|PERMISSION_DENIED|not configured/i.test(msg)) {
            break;
          }
        }
      }

      const message =
        lastError instanceof Error
          ? lastError.message
          : 'Failed to analyze the room photo.';
      res.status(502).json({ error: message });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(500).json({ error: message });
    }
  });

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Langkah server running on http://0.0.0.0:${port}`);
  });
}

startServer();
