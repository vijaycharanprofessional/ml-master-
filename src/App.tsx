import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Header from './components/Header';
import HomePage from './components/HomePage';
import ImageProject from './components/ImageProject';
import AudioProject from './components/AudioProject';
import PoseProject from './components/PoseProject';
import TextProject from './components/TextProject';
import Onboarding from './components/Onboarding';
import PredictionHistory from './components/PredictionHistory';

type Page = 'home' | 'image' | 'audio' | 'pose' | 'text';

export default function App() {
  const [page, setPage] = useState<Page>('home');
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  const handleSelectProject = (type: 'image' | 'audio' | 'pose' | 'text') => {
    setPage(type);
  };

  const handleGoHome = () => {
    setPage('home');
  };

  const isProjectPage = page !== 'home';

  return (
    <div className="min-h-screen bg-white dark:bg-[#0f0f0f]">
      <Header 
        onHome={handleGoHome} 
        showNav={page === 'home'} 
        onHistory={isProjectPage ? () => setShowHistory(true) : undefined}
      />
      
      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}

      <PredictionHistory 
        open={showHistory} 
        onClose={() => setShowHistory(false)} 
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={page}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {page === 'home' && <HomePage onSelectProject={handleSelectProject} />}
          {page === 'image' && <ImageProject />}
          {page === 'audio' && <AudioProject />}
          {page === 'pose' && <PoseProject />}
          {page === 'text' && <TextProject />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
