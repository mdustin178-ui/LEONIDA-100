import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LEONIDA 100% — GTA VI Tracker",
  description: "Dein deutschsprachiger GTA VI Completion Tracker für Leonida."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="de"><body>{children}</body></html>;
}