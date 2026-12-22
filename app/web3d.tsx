"use client";

import { useEffect, useRef } from "react";

// The 3D web, drawn over the reader. It is a page of its own (public/web3d)
// that reads the same /data files as the reader, so the reader underneath
// stays exactly as it was and all of the 3D is let go when it closes.
export default function Web3D({ verse, onClose }: { verse: string; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.straightTruth3d === "close") onClose();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onClose]);
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = was; };
  }, []);
  return (
    <iframe ref={frame} title="3D web of connections" src={`/web3d/index.html?v=${verse}`} onLoad={() => frame.current?.contentWindow?.focus()}
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, zIndex: 1000, background: "#02050b" }} />
  );
}
