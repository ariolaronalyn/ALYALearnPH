import seedContent from "./seedContent.json";

// Static catalog of possible badge types — the real `badges` table stores per-child EARNED
// instances (child_id NOT NULL), so this catalog can't be inserted as rows. Phase 7's
// badge-award logic will copy {code,name,icon} from here into the badges table on trigger.
export type BadgeCatalogEntry = {
  badge_code: string;
  name_en: string;
  name_fil: string;
  trigger: string;
  icon: string;
};

export const badgeCatalog = seedContent.badges as BadgeCatalogEntry[];
