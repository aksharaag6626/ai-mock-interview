import OpenAI from "openai";

// Swap this client + the two functions below if you prefer Anthropic or
// Gemini -- everything else in the app only depends on the function
// signatures, not on which provider is behind them.
const client = new OpenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = "gpt-4o-mini";

/**
 * Generates interview questions tailored to a role, difficulty and
 * (optionally) the candidate's parsed resume skills.
 */
export const generateInterviewQuestions = async ({
  role,
  difficulty,
  numQuestions,
  skills = [],
}) => {
  const systemPrompt = `You are a senior technical interviewer. Generate realistic
mock interview questions as strict JSON only, no markdown fences, no commentary.`;

  const userPrompt = `Role: ${role}
Difficulty: ${difficulty}
Number of questions: ${numQuestions}
Candidate skills (from resume, may be empty): ${skills.join(", ") || "none"}

Return a JSON array of objects with this exact shape:
[{ "prompt": string, "type": "behavioral" | "technical" | "coding" }]
Mix question types sensibly for the role. Coding questions should be
solvable in a code editor in under 20 minutes.`;

  const completion = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.8,
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0].message.content;
  const parsed = JSON.parse(raw);
  // Model may wrap the array in a key (e.g. { questions: [...] }); handle both
  return Array.isArray(parsed) ? parsed : parsed.questions || [];
};

/**
 * Evaluates a candidate's answer (text and/or code) against the question
 * asked, returning a structured score and feedback.
 */
export const evaluateAnswer = async ({ question, answer, code, language }) => {
  const systemPrompt = `You are a strict but fair technical interviewer grading a
candidate's response. Return strict JSON only, no markdown fences.`;

  const userPrompt = `Question: ${question.prompt}
Question type: ${question.type}
Candidate's written answer: ${answer || "(none provided)"}
Candidate's code (${language || "n/a"}): ${code || "(none provided)"}

Return JSON with this exact shape:
{
  "score": number (0-10),
  "feedback": string (2-4 sentences, direct and actionable),
  "strengths": string[] (max 3, short phrases),
  "improvements": string[] (max 3, short phrases)
}`;

  const completion = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.3,
    response_format: { type: "json_object" },
  });

  return JSON.parse(completion.choices[0].message.content);
};
