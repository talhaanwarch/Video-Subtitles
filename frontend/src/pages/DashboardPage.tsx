import { useState } from 'react';
import { useAuthStore } from '@/store/auth';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Upload, BarChart3 } from 'lucide-react';
import AnalyticsSummary from '@/components/dashboard/AnalyticsSummary';
import VideoUploadForm from '@/components/dashboard/VideoUploadForm';
import ProcessingHistory from '@/components/dashboard/ProcessingHistory';
import api from '@/lib/api';

const DashboardPage = () => {
  const { user, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'upload' | 'history'>('upload');

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      logout();
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header user={user} onLogout={handleLogout} />

      <div className="container mx-auto px-4 py-8">
        {/* Analytics Summary */}
        <div className="mb-8">
          <AnalyticsSummary />
        </div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Sidebar Navigation */}
          <div className="lg:col-span-1">
            <div className="bg-card border rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">Navigation</h2>
              <div className="space-y-2">
                <button
                  onClick={() => setActiveTab('upload')}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-md text-left transition-colors ${
                    activeTab === 'upload'
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  }`}
                >
                  <Upload className="h-5 w-5" />
                  <span>Upload Video</span>
                </button>
                <button
                  onClick={() => setActiveTab('history')}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-md text-left transition-colors ${
                    activeTab === 'history'
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  }`}
                >
                  <BarChart3 className="h-5 w-5" />
                  <span>Processing History</span>
                </button>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-2">
            {activeTab === 'upload' ? (
              <VideoUploadForm />
            ) : (
              <ProcessingHistory />
            )}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default DashboardPage;