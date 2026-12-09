import type { Metadata } from 'next';
import { Inter, Newsreader, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PaperPass — Read Research Papers Using AI (Keshav & Ganjali 2026)',
  description:
    'Open-source AI paper-reading agent implementing S. Keshav & Yashar Ganjali’s 3-pass method with verbatim 4-color highlights, non-spoiling Socratic Q&A, personal research ontology, and reMarkable Paper Pro / color E-Ink export.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F6F5F1] text-[#1F1E1C] antialiased selection:bg-amber-200/60">
        {children}
      </body>
    </html>
  );
}
