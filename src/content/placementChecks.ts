import seedContent from "./seedContent.json";

// Static reference content for the adaptive placement quiz (Blueprint §1.5). Phase 3 stubbed
// placement_test mode to accept a client-submitted level; wiring this content into a real quiz
// UI is out of Phase 4's scope (deliberately not revisited here) — just loaded and available.
export const placementChecks = seedContent.placement_checks as unknown as Record<string, unknown>;
