import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '../lib/auth-context';
import { Toaster } from 'sonner';

export const metadata: Metadata = {
  title: 'D2C Order Follow-up Automation System',
  description: 'Enterprise D2C Order Exception Detection, Follow-up SLA Automation and Task Management Platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased text-slate-800 bg-slate-50">
        <AuthProvider>
          {children}
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </body>
    </html>
  );
}
