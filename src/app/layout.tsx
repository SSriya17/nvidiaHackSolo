import './globals.css';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'Guardian-Safe | NemoClaw HUD',
  description: 'NVIDIA Privacy-First Agentic Dashboard',
};

export default function RootLayout({
  children,
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen text-white overflow-hidden`}>
        {/* Animated Background Gradients */}
        <div className="fixed inset-0 z-[-1] bg-[#050505] overflow-hidden">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-nemogreen-400/20 blur-[120px] mix-blend-screen animate-pulse" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-blue-900/30 blur-[150px] mix-blend-screen" />
        </div>
        {children}
      </body>
    </html>
  );
}
