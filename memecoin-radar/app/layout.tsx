import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";

const plexThai = IBM_Plex_Sans_Thai({
  variable: "--font-plex-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "เรดาร์มีมคอยน์เรียลไทม์ — Multi-Chain",
  description:
    "เรดาร์มีมคอยน์หลายเชนแบบเรียลไทม์ จากข้อมูลสาธารณะของ DEX Screener สำหรับเทรดเดอร์",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className={`${plexThai.variable} ${plexMono.variable} antialiased`}>{children}</body>
    </html>
  );
}
