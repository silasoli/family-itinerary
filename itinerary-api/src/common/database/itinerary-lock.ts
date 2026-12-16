import type { EntityManager } from 'typeorm';

// Any fixed key: what matters is that every itinerary write uses the same one.
export const ITINERARY_WRITE_LOCK = 20261217;

// Serializes trip and appointment writes, whose rules compare rows of other
// trips that no row lock covers: one trip at a time, and no crossing between
// trips. Transaction-scoped, so it works behind Neon's PgBouncer in
// transaction mode and is released at commit or rollback.
//
// It must come before any row lock. An appointment write holding FOR SHARE on
// its trip while waiting for it would deadlock with a trip edit holding it
// while waiting for FOR UPDATE on that trip.
export async function lockItineraryWrites(
  manager: EntityManager,
): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock($1)', [
    ITINERARY_WRITE_LOCK,
  ]);
}
