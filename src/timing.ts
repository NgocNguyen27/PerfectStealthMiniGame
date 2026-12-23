// Elapsed milliseconds from the latest opening of the lethal window to impact.
export function stealGrade(ms: number) {
  if (ms <= 25) return "Perfect Steal";
  if (ms <= 75) return "Incredible";
  if (ms <= 150) return "Excellent";
  if (ms <= 300) return "Great";
  return "Secured";
}
