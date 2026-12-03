export const RECITATIONS_PER_MERIT = 3;

export function meritBalance(score:number, leaves:number, spent:number) {
  const recitations = score + leaves;
  const earned = Math.floor(recitations / RECITATIONS_PER_MERIT);
  return { recitations, spent, available:Math.max(0, earned - spent),
    untilNext:(Math.max(earned, spent) + 1) * RECITATIONS_PER_MERIT - recitations };
}
