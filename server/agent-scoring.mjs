// Attempts are ordered by admission. Failed simulations and reservations never
// count as first answers, even when a session is settling.
export function scoreParticipant(config, status, questions, limit) {
  let first = 0,
    passed = 0,
    quality = 0,
    efficiency = 0,
    submissions = 0,
    seconds = 0,
    answered = 0;
  for (const q of questions) {
    const valid = q.attempts.filter((a) => a.status === 'complete');
    q.used = valid.length;
    q.remaining = limit - valid.length - q.attempts.filter((a) => a.status === 'pending').length;
    const k = valid.findIndex((a) => a.result.passed);
    const best = valid.filter((a) => a.result.passed).sort((a, b) => b.result.score - a.result.score)[0];
    q.passed = k >= 0;
    q.bestId = best?.id ?? null;
    q.firstPassed = k === 0;
    q.quality = best?.result.score ?? 0;
    q.efficiency = k < 0 ? 0 : (100 * (limit - k)) / limit;
    if (valid.length) answered++;
    if (q.firstPassed) first++;
    if (q.passed) passed++;
    quality += q.quality;
    efficiency += q.efficiency;
    submissions += valid.length;
    seconds += q.seconds;
  }
  const n = questions.length;
  return {
    configId: config.id,
    config,
    status,
    answered,
    passed,
    questions,
    firstRate: (100 * first) / n,
    finalRate: (100 * passed) / n,
    quality: quality / n,
    efficiency: efficiency / n,
    score: (30 * first + 40 * passed + 0.2 * quality + 0.1 * efficiency) / n,
    avgAttempts: submissions / n,
    avgScore: passed ? quality / passed : 0,
    avgSeconds: seconds / n,
  };
}
