import { type ReactNode } from 'react';
import Sidebar from './Sidebar';

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-y-auto lg:ml-0">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 mt-16 lg:mt-0">
          {children}
        </div>
      </main>
    </div>
  );
}
