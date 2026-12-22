import { useEffect, useLayoutEffect, type RefObject } from "react";

// A card longer than the screen scrolls. When it opens, its bottom edge comes
// between two lines, never through one, and never leaves an entry's heading
// alone at the bottom: the card is made that little bit shorter.
function settle(card: HTMLElement) {
  card.style.maxHeight = "";
  if (card.scrollTop > 0 || card.scrollHeight <= card.clientHeight + 1) return;
  const box = card.getBoundingClientRect();
  // The opening animation squeezes the card, so measure in its own size.
  const scale = box.height / card.offsetHeight || 1;
  const y = (n: number) => (n - box.top) / scale;
  const fold = card.offsetHeight - card.clientTop;
  let cut = fold;
  for (const entry of card.querySelectorAll<HTMLElement>(".hist-entry, .inter-card")) {
    const r = entry.getBoundingClientRect();
    const lead = entry.querySelector(".hist-record p, .inter-card-lines") ?? entry;
    if (y(r.top) < fold && y(lead.getBoundingClientRect().bottom) > fold) cut = Math.min(cut, y(r.top) - 7);
  }
  const range = document.createRange();
  const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (y(r.top) < cut && y(r.bottom) > cut - 4) cut = Math.min(cut, y(r.top) - 4);
  }
  if (cut < fold && cut > fold * 0.6) card.style.maxHeight = `${Math.floor(cut + card.clientTop)}px`;
}

const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useCleanFold(card: RefObject<HTMLElement | null>, showing: unknown) {
  useLayout(() => {
    const run = () => { if (card.current) settle(card.current); };
    run();
    window.addEventListener("resize", run);
    return () => window.removeEventListener("resize", run);
  }, [card, showing]);
}
