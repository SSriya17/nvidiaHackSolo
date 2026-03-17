/**
 * Privacy Router (NemoClaw Skill)
 * Intercepts audio transcripts and redacts sensitive data locally 
 * before it reaches the Nemotron reasoning agent.
 */
module.exports = class PrivacyRouter {
  constructor() {
    this.name = 'PrivacyRouter';
    this.regexMap = {
      SSN: /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g,
      CREDIT_CARD: /\b(?:\d[ -]*?){13,16}\b/g,
      EMAIL: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      PHONE: /\b(?:\+?1[-. ]?)?\(?([0-9]{3})\)?[-. ]?([0-9]{3})[-. ]?([0-9]{4})\b/g,
      // Common "password: ..." / "pwd=..." patterns (value redacted)
      PASSWORD: /\b(?:password|pass|pwd)\s*[:=]\s*[^\s,;]+/gi,
    };
  }

  /**
   * Redacts sensitive information from a transcript.
   * @param {string} transcript The raw audio transcript.
   * @returns {{ redactedTranscript: string, sanitizationLog: Array }} Review and original pairs.
   */
  redact(transcript) {
    let redactedTranscript = transcript;
    const sanitizationLog = [];

    for (const [type, regex] of Object.entries(this.regexMap)) {
      const matches = [...redactedTranscript.matchAll(regex)];
      if (matches.length > 0) {
        matches.forEach(match => {
          sanitizationLog.push({
            type,
            // Never persist or broadcast raw matched secret/PII.
            redacted: `[REDACTED ${type}]`,
            timestamp: new Date().toISOString()
          });
        });
        redactedTranscript = redactedTranscript.replace(regex, `[REDACTED ${type}]`);
      }
    }

    return {
      redactedTranscript,
      sanitizationLog
    };
  }
};
