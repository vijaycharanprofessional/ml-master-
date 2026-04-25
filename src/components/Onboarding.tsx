import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, ChevronLeft, Camera, Mic, User, FileText, Sparkles } from 'lucide-react';

interface OnboardingProps {
  onComplete: () => void;
}

const steps = [
  {
    title: 'Welcome to ML Master',
    description: 'Train AI to recognize your images, sounds, poses, and text — no coding required.',
    icon: <Sparkles className="w-12 h-12 text-tm-blue" />,
    color: 'bg-blue-50',
  },
  {
    title: '1. Gather Samples',
    description: 'Collect examples for each class. Use your webcam, microphone, or upload files. The more samples, the better!',
    icon: <Camera className="w-12 h-12 text-tm-blue" />,
    color: 'bg-blue-50',
  },
  {
    title: '2. Train Your Model',
    description: 'Click "Train Model" and watch as the AI learns from your examples. All processing happens in your browser.',
    icon: <Sparkles className="w-12 h-12 text-tm-green" />,
    color: 'bg-green-50',
  },
  {
    title: '3. Test & Export',
    description: 'Try your model in real-time. When satisfied, export it for use in your websites, apps, and more.',
    icon: <Sparkles className="w-12 h-12 text-amber-500" />,
    color: 'bg-amber-50',
  },
  {
    title: 'Choose Your Project',
    description: 'Get started with Image, Audio, Pose, or Text classification. Each works the same way!',
    icon: (
      <div className="flex gap-2">
        <Camera className="w-8 h-8 text-blue-500" />
        <Mic className="w-8 h-8 text-amber-500" />
        <User className="w-8 h-8 text-purple-500" />
        <FileText className="w-8 h-8 text-teal-500" />
      </div>
    ),
    color: 'bg-gray-50',
  },
];

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hasSeen = localStorage.getItem('tm-onboarding-seen');
    if (!hasSeen) {
      setVisible(true);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem('tm-onboarding-seen', 'true');
    setVisible(false);
    onComplete();
  };

  const handleSkip = () => {
    localStorage.setItem('tm-onboarding-seen', 'true');
    setVisible(false);
    onComplete();
  };

  if (!visible) return null;

  const step = steps[currentStep];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden"
        >
          {/* Progress bar */}
          <div className="h-1 bg-gray-100 dark:bg-gray-800">
            <motion.div
              className="h-full bg-tm-blue"
              animate={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          <div className="p-8">
            {/* Close button */}
            <div className="flex justify-end mb-2">
              <button onClick={handleSkip} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Content */}
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="text-center"
            >
              <div className={`w-24 h-24 ${step.color} dark:bg-opacity-20 rounded-2xl flex items-center justify-center mx-auto mb-6`}>
                {step.icon}
              </div>
              <h2 className="text-2xl font-semibold text-tm-dark dark:text-white mb-3">
                {step.title}
              </h2>
              <p className="text-tm-gray dark:text-gray-400 leading-relaxed">
                {step.description}
              </p>
            </motion.div>

            {/* Navigation */}
            <div className="flex items-center justify-between mt-8">
              <button
                onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                disabled={currentStep === 0}
                className="flex items-center gap-1 px-4 py-2 text-sm text-tm-gray hover:text-tm-dark disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>

              {/* Dots */}
              <div className="flex gap-2">
                {steps.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentStep(i)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      i === currentStep ? 'bg-tm-blue' : 'bg-gray-300 hover:bg-gray-400'
                    }`}
                  />
                ))}
              </div>

              {currentStep < steps.length - 1 ? (
                <button
                  onClick={() => setCurrentStep((s) => Math.min(steps.length - 1, s + 1))}
                  className="flex items-center gap-1 px-4 py-2 bg-tm-blue text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleComplete}
                  className="flex items-center gap-1 px-4 py-2 bg-tm-green text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors"
                >
                  Get Started <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
