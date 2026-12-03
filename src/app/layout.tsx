import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Long Tail",
  description: "A Solana project for the CoinGecko API × Superteam Long Tail hackathon.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
