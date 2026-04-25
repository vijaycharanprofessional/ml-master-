import { motion, AnimatePresence } from 'framer-motion';
import { Check } from 'lucide-react';

interface SavedIndicatorProps {
  visible: boolean;
}

export default function SavedIndicator({ visible }: SavedIndicatorProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-full text-xs font-medium"
        >
          <Check className="w-3.5 h-3.5" />
          Auto-saved
        </motion.div>
      )}
    </AnimatePresence>
  );
}
