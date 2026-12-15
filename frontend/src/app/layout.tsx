import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hearth — Human-Centric Spatial Virtual Office',
  description:
    'Restore spontaneous hallway moments with spatial audio, boundary-respecting presence, and persistent project rooms.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-hearth-cream font-sans text-hearth-ink antialiased">
        {children}
      </body>
    </html>
  );
}
