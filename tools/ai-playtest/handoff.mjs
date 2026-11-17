import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { interfaceBrief, visiblePrompt } from './model.mjs';

export function createHandoff({ mailbox, persona, caseId, model }) {
  const caseFolder = path.join(mailbox, caseId);
  return async ({ screenshot, step, actions, signal, interviewOnly }) => {
    await mkdir(caseFolder, { recursive: true });
    const id = String(step).padStart(3, '0') + (interviewOnly ? '-interview' : '');
    const requestPath = path.join(caseFolder, `${id}.request.json`);
    const stagedPath = path.join(caseFolder, `${id}.request.tmp`);
    const replyPath = path.join(caseFolder, `${id}.reply.json`);
    const image = `${id}.jpg`;
    await writeFile(path.join(caseFolder, image), screenshot, { flag: 'wx' });
    const prompt = [
      interfaceBrief,
      `Spillerprofil: ${persona.label}. ${persona.description}`,
      visiblePrompt({ step, actions, interviewOnly }),
    ].join('\n');
    await writeFile(stagedPath, JSON.stringify({ caseId, model, step, image, prompt }), { flag: 'wx' });
    await rename(stagedPath, requestPath);
    console.log(`Handoff ready: ${requestPath}`);
    for (;;) {
      signal.throwIfAborted();
      try {
        const json = await readFile(replyPath, 'utf8');
        if (json.length > 32_768) throw new Error('Handoff response exceeds the input limit.');
        const payload = JSON.parse(json.replace(/^\uFEFF/, ''));
        if (payload.caseId !== caseId || payload.step !== step || payload.model !== model || !payload.reply) {
          throw new Error('Handoff response does not match the requested case, step and model.');
        }
        return payload.reply;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await setTimeout(300, undefined, { signal });
    }
  };
}
