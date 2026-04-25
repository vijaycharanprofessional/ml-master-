import { motion } from 'framer-motion';
import { Brain } from 'lucide-react';

interface ModelLoadingProps {
  modelName: string;
  progress?: number;
}

export default function ModelLoading({ modelName, progress }: ModelLoadingProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-white/90 backdrop-blur-sm z-50 flex items-center justify-center"
    >
      <div className="text-center max-w-md mx-auto px-6">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-6"
        >
          <Brain className="w-10 h-10 text-tm-blue" />
        </motion.div>
        <h3 className="text-xl font-medium text-tm-dark mb-2">
          Loading {modelName}
        </h3>
        <p className="text-tm-gray text-sm mb-6">
          Downloading model files... This may take a moment on first load.
        </p>
        <div className="w-64 h-2 bg-gray-200 rounded-full overflow-hidden mx-auto">
          <motion.div
            className="h-full bg-tm-blue rounded-full"
            initial={{ width: '0%' }}
            animate={{ width: progress ? `${progress}%` : '60%' }}
            transition={{ duration: progress ? 0.3 : 2, ease: 'easeInOut' }}
          />
        </div>
        <p className="text-xs text-tm-gray mt-3">
          {progress ? `${progress}% complete` : 'Loading...'}
        </p>
      </div>
    </motion.div>
  );
}
