import { Brain, Moon, Sun, History } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface HeaderProps {
  onHome?: () => void;
  showNav?: boolean;
  onHistory?: () => void;
}

export default function Header({ onHome, showNav = true, onHistory }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="bg-white dark:bg-[#1e1e1e] border-b border-tm-border dark:border-[#3c4043] sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <button
            onClick={onHome}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Brain className="w-8 h-8 text-tm-blue" />
            <span className="text-xl font-medium text-tm-dark dark:text-white tracking-tight">
              ML Master
            </span>
          </button>
          <div className="flex items-center gap-3">
            {onHistory && (
              <button
                onClick={onHistory}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                title="Prediction History"
              >
                <History className="w-5 h-5 text-tm-gray dark:text-gray-400" />
              </button>
            )}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-tm-gray" />
              )}
            </button>
            {showNav && (
              <nav className="hidden md:flex items-center gap-6 ml-4">
                <a href="#" onClick={(e) => { e.preventDefault(); onHome?.(); }} className="text-sm text-tm-gray hover:text-tm-dark dark:hover:text-white transition-colors">
                  Home
                </a>
                <a href="#" className="text-sm text-tm-gray hover:text-tm-dark dark:hover:text-white transition-colors">
                  Getting Started
                </a>
              </nav>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
