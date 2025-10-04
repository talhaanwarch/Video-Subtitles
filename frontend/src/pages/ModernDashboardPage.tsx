import { useState } from 'react';
import { useAuthStore } from '@/store/auth';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ParticleBackground from '@/components/ParticleBackground';
import { 
  Upload, 
  History, 
  BarChart3, 
  FileVideo, 
  Clock, 
  HardDrive, 
  TrendingUp,
  Users,
  Play,
  CheckCircle,
  AlertCircle,
  Zap,
  Globe,
  Headphones,
  Settings
} from 'lucide-react';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';
import api from '@/lib/api';
import EnhancedUploadTab from '@/components/dashboard/EnhancedUploadTab';
import EnhancedHistoryTab from '@/components/dashboard/EnhancedHistoryTab';
import EnhancedAnalyticsTab from '@/components/dashboard/EnhancedAnalyticsTab';

const ModernDashboardPage = () => {
  const { user, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'upload' | 'history' | 'analytics'>('upload');
  const { ref: headerRef, isVisible: headerVisible } = useScrollAnimation({ threshold: 0.1 });
  const { ref: contentRef, isVisible: contentVisible } = useScrollAnimation({ threshold: 0.1, immediate: true });

  // Log detailed tab state changes
  console.log('[ModernDashboardPage] State:', {
    activeTab,
    headerVisible,
    contentVisible,
    contentClasses: `container mx-auto px-4 pb-8 ${contentVisible ? 'animate-fade-in-up' : 'opacity-0'}`
  });


  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      logout();
    }
  };

  const tabs = [
    {
      id: 'upload' as const,
      label: 'Upload',
      icon: <Upload className="h-5 w-5" />,
      description: 'Upload and process new media'
    },
    {
      id: 'history' as const,
      label: 'History',
      icon: <History className="h-5 w-5" />,
      description: 'View processing history'
    },
    {
      id: 'analytics' as const,
      label: 'Analytics',
      icon: <BarChart3 className="h-5 w-5" />,
      description: 'Detailed insights and metrics'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
      <ParticleBackground />
      
      <div className="relative z-10">
        <Header user={user} onLogout={handleLogout} />

        {/* Dashboard Header */}
        <div ref={headerRef} className={`container mx-auto px-4 py-8 ${headerVisible ? 'animate-fade-in' : 'opacity-0'}`}>
          <div className="mb-8">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              <span className="text-glow-amethyst bg-gradient-to-r from-electric-amethyst to-cyber-teal bg-clip-text text-transparent">
                Dashboard
              </span>
            </h1>
            <p className="text-xl text-off-white/70">
              Welcome back, {user?.name}! Manage your media processing with precision and ease.
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="border-b border-electric-amethyst/20 mb-8">
            <nav className="flex space-x-1">
              {tabs.map((tab, index) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative px-6 py-3 font-medium transition-all duration-300 touch-optimized border-b-2 ${
                    activeTab === tab.id
                      ? 'border-electric-amethyst text-electric-amethyst bg-electric-amethyst/10'
                      : 'border-transparent text-off-white/60 hover:text-off-white hover:bg-electric-amethyst/5'
                  }`}
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="flex items-center space-x-2">
                    <div className={`transition-transform duration-300 ${
                      activeTab === tab.id ? 'scale-110' : 'group-hover:scale-110'
                    }`}>
                      {tab.icon}
                    </div>
                    <span className="font-semibold">{tab.label}</span>
                  </div>
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Tab Content */}
        <div
          ref={contentRef}
          className={`container mx-auto px-4 pb-8 ${contentVisible ? 'animate-fade-in-up' : ''}`}
          style={{
            border: contentVisible ? '2px solid green' : '2px solid red',
            position: 'relative',
            opacity: contentVisible ? 1 : 1, // Always visible
            transform: contentVisible ? 'translateY(0)' : 'translateY(0)' // Always in position
          }}
        >
          <div className="animate-scale-in">
            {activeTab === 'upload' && <EnhancedUploadTab />}
            {activeTab === 'history' && <EnhancedHistoryTab />}
            {activeTab === 'analytics' && <EnhancedAnalyticsTab />}
          </div>
        </div>

        <Footer />
      </div>
    </div>
  );
};

export default ModernDashboardPage;