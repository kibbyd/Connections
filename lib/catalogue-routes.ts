// Catalogue membership is not proof that every pair of members is connected.
// The reviewed per-book index denies specific symmetric pairs without
// removing unaffected members; exact lineage edges are a separate channel.
export type CatalogueRef = [string, number, number];
export interface CatalogueRouteBook {
  version?: number;
  excluded?: Record<string, Record<string, string[]>>;
  lineage?: Record<string, [string, number, number, string][]>;
}
const localKey = ([, ch, v]: CatalogueRef) => `${ch}:${v}`;
export const catalogueRefKey = ([book, ch, v]: CatalogueRef) => `${book}.${ch}.${v}`;
export const catalogueRoutesReady = (data: CatalogueRouteBook) =>
  data.version === 1 && !!data.excluded && !!data.lineage;

// All three reader entry points use this same rule. In particular, a missing
// or still-loading eligibility file must never temporarily revive a removed
// edge. The card still contains its own verse and unchanged note.
export function catalogueNeighbors(
  data: CatalogueRouteBook,
  carrier: string,
  from: CatalogueRef,
  members: CatalogueRef[],
): CatalogueRef[] {
  if (!catalogueRoutesReady(data)) return [];
  const fromKey = catalogueRefKey(from);
  const deny = new Set(data.excluded?.[localKey(from)]?.[carrier] ?? []);
  const seen = new Set<string>();
  return members.filter((to) => {
    const id = catalogueRefKey(to);
    if (id === fromKey || seen.has(id) || deny.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function catalogueCardRefs(
  data: CatalogueRouteBook,
  carrier: string,
  from: CatalogueRef,
  members: CatalogueRef[],
): CatalogueRef[] {
  const allowed = new Set(catalogueNeighbors(data, carrier, from, members).map(catalogueRefKey));
  const fromKey = catalogueRefKey(from);
  // Retain the catalogue order, including the current verse once. As a card
  // steps to another verse, its list is rebuilt from that verse, so two
  // formerly connected siblings cannot navigate to one another via a
  // third verse that is connected to both.
  allowed.add(fromKey);
  const list = members.filter((r) => allowed.delete(catalogueRefKey(r)));
  if (allowed.has(fromKey)) list.unshift(from);
  return list;
}

export function lineageNeighbors(data: CatalogueRouteBook, from: CatalogueRef) {
  if (!catalogueRoutesReady(data)) return [];
  return data.lineage?.[localKey(from)] ?? [];
}
