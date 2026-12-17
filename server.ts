import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.'),
      { status: 500 },
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const record = err as { status?: number; code?: number; message?: string };
    const status = record.status || record.code || 500;
    const message = record.message || 'Upstream Gemini request failed.';
    if (status === 403 || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      return {
        status: 403,
        message: 'Gemini API key rejected or missing. Please verify GEMINI_API_KEY in Settings > Secrets.',
      };
    }
    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        message: 'Gemini free-tier rate limit reached. Wait a moment and retry your request.',
      };
    }
    return { status: status >= 400 && status < 600 ? status : 500, message };
  }
  return { status: 500, message: 'Unexpected server error while calling Gemini.' };
}

function safeParseJson<T>(raw: string | undefined, fallbackError: string): T {
  const text = (raw ?? '').trim();
  if (!text) {
    throw new Error(fallbackError);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as T;
    }
    throw new Error(fallbackError);
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/ai/daily-leads', async (req, res) => {
    try {
      const body = req.body as {
        activePhaseTitle?: string;
        masteredTopics?: string[];
        inProgressTopics?: string[];
        weakQuizTopics?: string[];
        recentLogs?: Array<{ dateKey: string; topicTitle: string; category: string; minutes: number }>;
        operatorFocus?: string;
      };

      const activePhaseTitle = String(body.activePhaseTitle || 'Foundations & Linux/Networking').slice(0, 140);
      const masteredTopics = Array.isArray(body.masteredTopics) ? body.masteredTopics.slice(0, 20) : [];
      const inProgressTopics = Array.isArray(body.inProgressTopics) ? body.inProgressTopics.slice(0, 15) : [];
      const weakQuizTopics = Array.isArray(body.weakQuizTopics) ? body.weakQuizTopics.slice(0, 10) : [];
      const recentLogs = Array.isArray(body.recentLogs) ? body.recentLogs.slice(0, 7) : [];
      const operatorFocus = String(body.operatorFocus || '').slice(0, 300);

      const ai = getGeminiClient();
      const prompt = [
        `Active Roadmap Phase: ${activePhaseTitle}`,
        `Mastered Topics (${masteredTopics.length}): ${masteredTopics.join(', ') || 'None yet'}`,
        `In-Progress Topics: ${inProgressTopics.join(', ') || 'None yet'}`,
        `Weak Quiz Areas: ${weakQuizTopics.join(', ') || 'None recorded yet'}`,
        `Recent Study Sessions: ${
          recentLogs.length > 0
            ? recentLogs.map((l) => `${l.dateKey}: ${l.topicTitle} (${l.category}, ${l.minutes}m)`).join(' | ')
            : 'No sessions logged yet'
        }`,
        operatorFocus ? `Operator Request / Constraint: ${operatorFocus}` : '',
        'Generate 3 to 4 concrete, prioritized Red Team study leads for today on an Ubuntu/Debian Linux workstation. Every lead must map to a MITRE ATT&CK tactic (or foundational prerequisite), specify an authorized local/CTF lab task (e.g., local VM, TryHackMe, HackTheBox, BloodHound CE, Impacket), and stay practical.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are an experienced Red Team curriculum mentor coaching an operator using an Ubuntu/Debian Linux workstation in authorized lab environments (local VMs, HackTheBox, TryHackMe, CRTO/OSCP practice ranges). Provide actionable, defensive-minded educational training leads without fluff.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              focusGap: {
                type: 'string',
                description: 'Concise 1-2 sentence assessment of today’s highest-leverage learning gap.',
              },
              leads: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    tactic: { type: 'string', description: 'MITRE ATT&CK tactic or foundational domain.' },
                    labTask: { type: 'string', description: 'Specific hands-on Debian/Linux lab drill to run.' },
                    rationale: { type: 'string', description: 'Why this lead matters for the operator right now.' },
                    estimatedMinutes: { type: 'integer' },
                  },
                  required: ['id', 'title', 'tactic', 'labTask', 'rationale', 'estimatedMinutes'],
                },
              },
            },
            required: ['focusGap', 'leads'],
          },
        },
      });

      const parsed = safeParseJson<{
        focusGap: string;
        leads: Array<{
          id: string;
          title: string;
          tactic: string;
          labTask: string;
          rationale: string;
          estimatedMinutes: number;
        }>;
      }>(interaction.output_text, 'Gemini returned an empty daily leads response.');

      const normalizedLeads = (parsed.leads || []).slice(0, 5).map((lead, idx) => ({
        id: String(lead.id || `lead-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || `lead-${idx + 1}`,
        title: String(lead.title || 'Red Team Drill').slice(0, 140),
        tactic: String(lead.tactic || 'Reconnaissance').slice(0, 80),
        labTask: String(lead.labTask || '').slice(0, 400),
        rationale: String(lead.rationale || '').slice(0, 350),
        estimatedMinutes: Math.min(240, Math.max(15, Number(lead.estimatedMinutes) || 45)),
        completed: false,
      }));

      res.json({
        focusGap: String(parsed.focusGap || 'Build daily momentum across core enumeration and privilege escalation.').slice(0, 480),
        leads: normalizedLeads,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/analyze-material', async (req, res) => {
    try {
      const body = req.body as {
        sourceType?: 'text' | 'url';
        content?: string;
        titleHint?: string;
      };

      const sourceType = body.sourceType === 'url' ? 'url' : 'text';
      const content = String(body.content || '').trim();
      const titleHint = String(body.titleHint || '').trim().slice(0, 160);

      if (!content || content.length < 10) {
        res.status(400).json({ error: 'Provide at least 10 characters of study material or a valid URL.' });
        return;
      }

      if (sourceType === 'url') {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(content);
        } catch {
          res.status(400).json({ error: 'Enter a valid http:// or https:// URL.' });
          return;
        }
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          res.status(400).json({ error: 'Only http:// and https:// URLs are supported.' });
          return;
        }
      }

      const ai = getGeminiClient();
      const analysisSchema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          attackChainSummary: {
            type: 'string',
            description: 'Clear tactical summary of the vulnerability, attack chain, or security concept.',
          },
          mitreTechniques: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 8 MITRE ATT&CK technique IDs and names (e.g. "T1059.004 - Unix Shell").',
          },
          cliBreakdown: {
            type: 'string',
            description: 'Debian/Ubuntu Linux CLI tools, syntax explanations, and lab reproduction takeaways.',
          },
          opsecNotes: {
            type: 'string',
            description: 'Detection artifacts, blue-team telemetry left behind, and OpSec considerations.',
          },
          quiz: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                question: { type: 'string' },
                options: {
                  type: 'array',
                  items: { type: 'string' },
                },
                correctIndex: { type: 'integer' },
                explanation: { type: 'string' },
              },
              required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
            },
          },
        },
        required: ['title', 'attackChainSummary', 'mitreTechniques', 'cliBreakdown', 'opsecNotes', 'quiz'],
      };

      const systemInstruction =
        'You are a Red Team study analyst helping an operator master offensive security concepts ethically in authorized labs. Break down technical writeups, notes, CVEs, or command logs into structured attack-chain insights, MITRE ATT&CK techniques, Debian/Linux CLI takeaways, OpSec/detection notes, and exactly 4 multiple-choice comprehension questions with 4 options each.';

      let rawOutput: string | undefined;

      if (sourceType === 'url') {
        const urlPrompt = `${titleHint ? `Topic Context: ${titleHint}\n` : ''}Read and analyze this technical security study resource: ${content}\nSummarize the attack chain, MITRE ATT&CK techniques, Debian CLI workflows, OpSec/detection signals, and create 4 multiple-choice quiz questions.`;
        try {
          const interaction = await ai.interactions.create({
            model: MODEL,
            system_instruction: systemInstruction,
            input: urlPrompt,
            tools: [{ type: 'url_context' }],
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: analysisSchema,
            },
          });
          rawOutput = interaction.output_text;
        } catch {
          // Fallback two-step extraction if URL context + structured schema rejects on the endpoint
          const fetched = await ai.interactions.create({
            model: MODEL,
            input: `Fetch and extract the complete technical details, commands, vulnerabilities, and takeaways from ${content}.`,
            tools: [{ type: 'url_context' }],
            store: false,
          });
          const structured = await ai.interactions.create({
            model: MODEL,
            system_instruction: systemInstruction,
            input: `Source URL: ${content}\n${titleHint ? `Context: ${titleHint}\n` : ''}Extracted Material:\n${(fetched.output_text || '').slice(0, 12000)}`,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: analysisSchema,
            },
          });
          rawOutput = structured.output_text;
        }
      } else {
        const textPrompt = `${titleHint ? `Study Title: ${titleHint}\n` : ''}Analyze the following Red Team study material, writeup, or terminal notes:\n\n${content.slice(0, 14000)}`;
        const interaction = await ai.interactions.create({
          model: MODEL,
          system_instruction: systemInstruction,
          input: textPrompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: analysisSchema,
          },
        });
        rawOutput = interaction.output_text;
      }

      const parsed = safeParseJson<{
        title: string;
        attackChainSummary: string;
        mitreTechniques: string[];
        cliBreakdown: string;
        opsecNotes: string;
        quiz: Array<{
          id: string;
          question: string;
          options: string[];
          correctIndex: number;
          explanation: string;
        }>;
      }>(rawOutput, 'Gemini did not return structured study analysis.');

      const quiz = (parsed.quiz || []).slice(0, 6).map((q, idx) => {
        const options = Array.isArray(q.options) ? q.options.slice(0, 4).map((o) => String(o).slice(0, 200)) : [];
        while (options.length < 4) {
          options.push(`Option ${options.length + 1}`);
        }
        const correctIndex = Math.min(3, Math.max(0, Number(q.correctIndex) || 0));
        return {
          id: String(q.id || `q-${idx + 1}`).slice(0, 32),
          question: String(q.question || '').slice(0, 360),
          options,
          correctIndex,
          explanation: String(q.explanation || '').slice(0, 500),
        };
      });

      res.json({
        title: String(parsed.title || titleHint || 'Technical Study Brief').slice(0, 190),
        attackChainSummary: String(parsed.attackChainSummary || '').slice(0, 2900),
        mitreTechniques: (parsed.mitreTechniques || []).slice(0, 12).map((t) => String(t).slice(0, 115)),
        cliBreakdown: String(parsed.cliBreakdown || '').slice(0, 2900),
        opsecNotes: String(parsed.opsecNotes || '').slice(0, 1900),
        quiz,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/adapt-command', async (req, res) => {
    try {
      const body = req.body as {
        tool?: string;
        baseCommand?: string;
        contextNote?: string;
        targetEnvironment?: string;
      };

      const tool = String(body.tool || '').trim().slice(0, 80);
      const baseCommand = String(body.baseCommand || '').trim().slice(0, 1000);
      const contextNote = String(body.contextNote || '').trim().slice(0, 400);
      const targetEnvironment = String(body.targetEnvironment || 'Debian/Ubuntu Authorized Lab').trim().slice(0, 120);

      if (!tool || !baseCommand) {
        res.status(400).json({ error: 'Tool and base command are required.' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are an educational Red Team lab instructor specializing in Debian/Ubuntu Linux tooling. Explain and adapt command-line syntax strictly for authorized training labs (RFC1918/HTB/THM placeholders like 10.10.x.x or lab.local).',
        input: `Tool: ${tool}\nBase Command: ${baseCommand}\nLab Context: ${contextNote || 'Explain each flag and adapt cleanly for local lab practice.'}\nHost OS: ${targetEnvironment}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              adaptedCommand: { type: 'string' },
              flagBreakdown: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    flag: { type: 'string' },
                    meaning: { type: 'string' },
                  },
                  required: ['flag', 'meaning'],
                },
              },
              debianNotes: { type: 'string' },
              opsecWarning: { type: 'string' },
            },
            required: ['adaptedCommand', 'flagBreakdown', 'debianNotes', 'opsecWarning'],
          },
        },
      });

      const parsed = safeParseJson<{
        adaptedCommand: string;
        flagBreakdown: Array<{ flag: string; meaning: string }>;
        debianNotes: string;
        opsecWarning: string;
      }>(interaction.output_text, 'Gemini returned an empty command adaptation.');

      res.json({
        adaptedCommand: String(parsed.adaptedCommand || baseCommand).slice(0, 1500),
        flagBreakdown: (parsed.flagBreakdown || []).slice(0, 10).map((item) => ({
          flag: String(item.flag || '').slice(0, 60),
          meaning: String(item.meaning || '').slice(0, 240),
        })),
        debianNotes: String(parsed.debianNotes || '').slice(0, 600),
        opsecWarning: String(parsed.opsecWarning || '').slice(0, 600),
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = process.env.REDTRACE_DIST_DIR || path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RedTrace server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
