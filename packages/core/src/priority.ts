import type { PrioritySignalKind } from "./types";

export const priorityWeights: Record<PrioritySignalKind, number> = {
  user_pin: 100,
  goal_alignment: 40,
  due_date: 35,
  calendar_proximity: 25,
  waiting_on_user: 25,
  blocked: 20,
  recent_source_activity: 15,
  staleness: 10,
  confidence: -15,
  manual: 0,
  contact_importance: 20,
  commitment: 20,
  consequence: 30,
  neglected_area: 10,
  learned_rule: 0,
};

export function scoreSignals(signals: Array<{ weight: number; score: number }>) {
  return signals.reduce(
    (total, signal) => total + signal.weight * signal.score,
    0,
  );
}
