
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';
import Ajv from 'ajv';
import { schema } from './schema.js';

const app = express();
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);
const port = process.env.PORT || 5000;

// CORS - development configuration
app.use(cors());
app.use(express.json({ limit: '80kb' }));

// DEMO MODE
function demo(t) {
  const low = t.toLowerCase();
  const requirements = [];

  const add = (text, status, evidence, reason, category) => {
    requirements.push({
      id: `r${requirements.length + 1}`,
      text,
      status,
      evidence,
      reason,
      category
    });
  };

  t.split(/[.!?\n]+/)
    .map(x => x.trim())
    .filter(Boolean)
    .slice(0, 10)
    .forEach(x => {
      const vague =
        /modern|simple|quick|fast|asap|easy|attractive|soon|professional/i.test(x);

      add(
        x,
        vague ? 'unclear' : 'confirmed',
        x,
        vague
          ? 'Subjective or time-ambiguous wording needs a measurable definition.'
          : 'Explicitly stated in the source request.',
        /deadline|week|month|day|asap|soon/i.test(x)
          ? 'timeline'
          : 'scope'
      );
    });

  [
    ['Number of pages or screens', /page|screen|landing page/, 'scope'],
    ['Required features and user actions', /login|sign.?up|search|payment|dashboard|booking|upload/, 'feature'],
    ['Content and assets supplied by client', /content|text|image|logo/, 'content'],
    ['Deadline and milestones', /deadline|date|week|month|day|asap/, 'timeline'],
    ['Budget and payment terms', /budget|₹|inr|payment|cost/, 'budget'],
    ['Acceptance criteria', /test|responsive|performance|acceptance/, 'quality'],
    ['Hosting and maintenance ownership', /host|domain|deploy|maintenance|ownership/, 'ownership']
  ].forEach(([label, re, cat]) => {
    if (!re.test(low)) {
      add(
        label,
        'missing',
        '',
        'Not specified in the supplied request.',
        cat
      );
    }
  });

  return {
    projectTitle: 'Project brief (draft)',
    summary:
      'Preliminary review. Confirmed items are stated directly; unclear items need definition; missing items were not found in the supplied text.',
    requirements,
    deliverables: [
      'Approved project brief and scope',
      'Agreed page, screen and feature list',
      'Content and asset responsibility list',
      'Milestone plan and acceptance criteria',
      'Reviewed final deliverable'
    ],
    questions: [
      {
        priority: 'high',
        question: 'What exact pages, screens and user journeys are required for the first release?',
        why: 'Defines scope and prevents unplanned work.'
      },
      {
        priority: 'high',
        question: 'What is the required delivery date and are there milestone dates?',
        why: 'A timeline is needed to plan work.'
      },
      {
        priority: 'high',
        question: 'What should count as successful completion or acceptance?',
        why: 'Measurable acceptance criteria reduce disagreement.'
      },
      {
        priority: 'medium',
        question: 'Who will provide text, images, logo and other content?',
        why: 'Content ownership affects responsibilities and schedule.'
      },
      {
        priority: 'medium',
        question: 'What budget range and payment milestones have been agreed?',
        why: 'Budget and payment expectations should be explicit.'
      }
    ],
    risks: [
      'Unconfirmed scope may lead to rework or scope creep.',
      'Missing content ownership may delay delivery.',
      'Undefined acceptance criteria may create disagreement at handover.'
    ]
  };
}

// HEALTH CHECK
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    aiConfigured: !!process.env.OPENAI_API_KEY
  });
});

// ANALYZE PROJECT REQUEST
app.post('/api/analyze', async (req, res) => {
  const text =
    typeof req.body?.requestText === 'string'
      ? req.body.requestText.trim()
      : '';

  if (text.length < 30) {
    return res.status(400).json({
      error: 'Enter a project request with at least 30 characters.'
    });
  }

  if (text.length > 12000) {
    return res.status(413).json({
      error: 'Keep the request under 12,000 characters.'
    });
  }

  try {
    let data;
    let mode = 'demo';

    if (false) {
      const ai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY
      });

      const out = await ai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        temperature: 0.2,
        response_format: {
          type: 'json_object'
        },
        messages: [
          {
            role: 'system',
            content: `You are BriefReady, a careful requirements analyst.
Never invent facts. Use confirmed for explicit facts, unclear for vague/ambiguous details, missing for absent details.
Confirmed and unclear items require short exact source quotes; missing evidence is empty.
Generate concise deliverables, prioritised client questions and risks.
Return JSON matching this schema: ${JSON.stringify(schema)}`
          },
          {
            role: 'user',
            content: text
          }
        ]
      });

      data = JSON.parse(out.choices[0].message.content);
      mode = 'ai';

    } else {
      data = demo(text);
    }

    // Validate AI response
    if (!validate(data)) {
      console.error('Validation errors:', validate.errors);

      return res.status(502).json({
        error: 'AI output failed JSON validation. Please retry.'
      });
    }

    // Verify source evidence
    data.requirements = data.requirements.map(r => {
      if (
        r.status !== 'missing' &&
        (!r.evidence ||
          !text.toLowerCase().includes(r.evidence.toLowerCase()))
      ) {
        return {
          ...r,
          status: 'unclear',
          evidence: '',
          reason: 'Source evidence could not be verified. Please review manually.'
        };
      }

      if (r.status === 'missing') {
        return {
          ...r,
          evidence: ''
        };
      }

      return r;
    });

    res.json({
      analysis: data,
      mode
    });

  } catch (e) {
    // DETAILED ERROR LOGGING
    console.error('\n========== BRIEFREADY ERROR ==========');
    console.error('Error name:', e.name);
    console.error('Error message:', e.message);
    console.error('Error status:', e.status);
    console.error('Error code:', e.code);
    console.error('Full error:', e);
    console.error('======================================\n');

    res.status(500).json({
      error: e.message || 'Unknown server error'
    });
  }
}); // Correctly closes analyze route

// GENERAL ERROR HANDLER
app.use((err, req, res, next) => {
  console.error('Server error:', err);

  res.status(err.status || 500).json({
    error: err.status === 400
      ? 'Invalid JSON request.'
      : 'Internal server error.'
  });
});

// START SERVER
app.listen(port, '0.0.0.0', () => {
  console.log(`BriefReady API listening on ${port}`);
});
