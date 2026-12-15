import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Straight Truth",
  description: "An unveiled study guide. No telling, just showing.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0f14",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        {children}
        <footer style={{ textAlign: "center", fontSize: 12, opacity: 0.6, padding: "8px 0" }}>Build check</footer>
      </body>
    </html>
  );
}
