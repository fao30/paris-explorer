import { Nunito } from 'next/font/google';
import './globals.css';

const nunito = Nunito({ subsets: ['latin'], weight: ['600', '800', '900'] });

export const metadata = {
  title: 'Paris Explorer - FAO Tour',
  description: 'Game 3D jelajah Paris: kumpulkan 7 stamp paspor di landmark ikonik.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className={nunito.className}>{children}</body>
    </html>
  );
}
