import type { children } from "./db/schema";

type ChildRow = typeof children.$inferSelect;

// Never return the bcrypt pin hash to the client — only whether one is set.
export function serializeChild(child: ChildRow) {
  const { pin, ...rest } = child;
  return { ...rest, hasPin: Boolean(pin) };
}
