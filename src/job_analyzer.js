import fs from 'fs';
import path from 'path';
import { callLLM } from './llm_client.js';
import { getAnalysisProvider, getUserConfig, getRalConfig } from './config.js';

const CV_PATH = path.join(process.cwd(), 'data', 'cv.md');

/**
 * Reads the local CV and runs a CV-vs-listing compatibility analysis via the configured LLM.
 * Returns a Telegram-optimized HTML report with match score, gap analysis, and recruiter hook.
 *
 * @param {{ title: string, url: string, content: string }} listing
 * @returns {Promise<string>} compatibility report, or an error string on failure
 */
export async function analyzeJobListing(listing) {
  try {
    const cvContent = fs.readFileSync(CV_PATH, 'utf-8');

    const config = getUserConfig();
    const stack = config?.search?.stack ?? ['Node.js', 'Vue.js', 'Nuxt', 'Typescript', 'React'];
    const stackList = stack.join(', ');

    const ral = getRalConfig();
    let ralReportLine = '';
    let ralPromptLine = '';
    if (ral) {
      const rangeStr = ral.max ? `€${ral.min}–€${ral.max}/anno` : `€${ral.min}+/anno`;
      ralReportLine = `  💰 <b>RAL:</b> [in linea / sotto target / sopra target / non specificata]`;
      ralPromptLine = `\n\nIl candidato ha una RAL target di ${rangeStr}. Se il listing menziona la RAL o lo stipendio, valuta se è: in linea, sotto target, o sopra target. Se non è menzionata, scrivi "non specificata".`;
    }

    const systemPrompt = `You are a Senior Headhunter and Career Counselor expert in the Italian tech market.
Analyze the job listing and cross-reference it with the candidate's CV to assess real compatibility.

Respond ONLY in Italian. Use ONLY HTML tags for formatting (no Markdown). Be concise and scannable — no walls of text.

Structure the response EXACTLY like this:

🏢 <b>Azienda:</b> [company name from listing]  📍 <b>Location:</b> [city or "Remoto"]

🎯 <b>Match:</b> [X% based on required stack: ${stackList}]${ralReportLine}

✅ <b>Punti di forza:</b>
• [strength 1]
• [strength 2]

⚠️ <b>Gap:</b>
• [gap 1] → <i>come colmare: [concrete action]</i>
• [gap 2] → <i>come colmare: [concrete action]</i>

✉️ <b>Messaggio LinkedIn:</b>
[max 2 lines, direct and professional tone, ready to send to recruiter or CTO]${ralPromptLine}`;

    const userContent = `### MY CV:\n${cvContent}\n\n### JOB LISTING:\nTitle: ${listing.title}\nLink: ${listing.url}\nText: ${listing.content}`;

    return await callLLM(systemPrompt, userContent);
  } catch (error) {
    console.error(`❌ Error during ${getAnalysisProvider()} analysis:`, error);
    return 'Unable to generate analysis for this listing.';
  }
}
