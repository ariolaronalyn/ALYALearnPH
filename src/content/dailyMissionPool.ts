import seedContent from "./seedContent.json";

// Static candidate pool for the daily_missions cron (Phase 7) to instantiate per child/day.
// No matching table — daily_missions rows are realized-per-child, not a catalog.
export type MissionPoolEntry = {
  desc_en: string;
  desc_fil: string;
  level: number;
  real_world?: boolean;
};

export const dailyMissionPool = seedContent.daily_mission_pool as MissionPoolEntry[];
