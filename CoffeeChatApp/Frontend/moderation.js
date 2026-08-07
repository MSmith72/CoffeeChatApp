/* ============================================================
   Coffee Chat — moderation.js
   A lightweight, client-side community-guideline check that runs
   before a message can be sent. It's intentionally simple (a word
   list + a couple of pattern checks) — swap in a real moderation
   service if this ever goes to production.
   ============================================================ */

const _BLOCKED_WORDS = [
  'damn','hell','crap','ass','asshole','bitch','bastard','dumbass',
  'fuck','fucking','fucked','shit','shitty','piss','dick','pussy',
  'cunt','slut','whore','retard','retarded','fag','faggot','idiot','stupid'
];

// very light pattern checks for “weird” asks that don't belong in a
// first message to a mentor (contact info requests, meeting off-platform
// immediately, etc.) — flagged as a soft warning, not a hard block.
const _SOFT_FLAGS = [
  { re: /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/, reason: 'That looks like it might contain a phone number. For everyone\u2019s safety, keep contact details off Coffee Chat until you both feel comfortable.' },
  { re: /\bvenmo|cashapp|wire\s?transfer|gift\s?card\b/i, reason: 'Messages mentioning payments or money transfers are flagged automatically — Coffee Chat mentorship is free and never involves sending money.' }
];

/**
 * Checks a draft message against the community guidelines.
 * Returns { ok: true } if clean, or { ok:false, reason } if it
 * should be blocked from sending.
 */
function checkMessage(text){
  const trimmed = (text || '').trim();
  if (!trimmed){
    return { ok:false, reason:'Write a message before sending.' };
  }
  const lower = trimmed.toLowerCase();

  for (const word of _BLOCKED_WORDS){
    const re = new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, 'i');
    if (re.test(lower)){
      return {
        ok:false,
        reason:'This message doesn\u2019t meet Coffee Chat\u2019s community guidelines (keep it respectful and professional). Please edit it before sending.'
      };
    }
  }

  for (const flag of _SOFT_FLAGS){
    if (flag.re.test(trimmed)){
      return { ok:false, reason: flag.reason };
    }
  }

  if (trimmed.length > 2000){
    return { ok:false, reason:'That message is pretty long — try trimming it to under 2000 characters.' };
  }

  return { ok:true };
}