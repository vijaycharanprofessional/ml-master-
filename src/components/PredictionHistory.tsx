import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, X, Clock, TrendingUp } from 'lucide-react';

interface PredictionRecord {
  id: string;
  timestamp: number;
  label: string;
  confidence: number;
  allConfidences: Record<string, number>;
}

let globalHistory: PredictionRecord[] = [];
const listeners = new Set<() => void>();

export function addPrediction(record: Omit<PredictionRecord, 'id' | 'timestamp'>) {
  globalHistory.unshift({
    ...record,
    id: String(Date.now()),
    timestamp: Date.now(),
  });
  if (globalHistory.length > 100) globalHistory = globalHistory.slice(0, 100);
  listeners.forEach((l) => l());
}

export function clearHistory() {
  globalHistory = [];
  listeners.forEach((l) => l());
}

export function usePredictionHistory() {
  const [history, setHistory] = useState<PredictionRecord[]>(globalHistory);
  useEffect(() => {
    const update = () => setHistory([...globalHistory]);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  return history;
}

interface PredictionHistoryProps {
  open: boolean;
  onClose: () => void;
}

export default function PredictionHistory({ open, onClose }: PredictionHistoryProps) {
  const history = usePredictionHistory();

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Compute confidence trend
  const recent = history.slice(0, 20);
  const avgConfidence = recent.length > 0
    ? recent.reduce((sum, r) => sum + r.confidence, 0) / recent.length
    : 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-md w-full max-h-[80vh] overflow-hidden"
          >
            <div className="p-4 border-b border-tm-border dark:border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-tm-blue" />
                <h3 className="font-medium text-tm-dark dark:text-white">Prediction History</h3>
              </div>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button onClick={clearHistory} className="text-xs text-red-500 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 transition-colors">
                    Clear
                  </button>
                )}
                <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
                  <X className="w-5 h-5 text-tm-gray" />
                </button>
              </div>
            </div>

            {history.length > 0 && (
              <div className="px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border-b border-tm-border dark:border-gray-700">
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1 text-tm-gray dark:text-gray-400">
                    <Clock className="w-4 h-4" />
                    {history.length} predictions
                  </div>
                  <div className="flex items-center gap-1 text-tm-gray dark:text-gray-400">
                    <TrendingUp className="w-4 h-4" />
                    Avg: {(avgConfidence * 100).toFixed(1)}%
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-auto max-h-[60vh]">
              {history.length === 0 ? (
                <div className="p-8 text-center">
                  <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm text-tm-gray">No predictions yet</p>
                  <p className="text-xs text-gray-400 mt-1">Use the preview mode to see predictions here</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {history.map((record) => (
                    <div key={record.id} className="p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-sm text-tm-dark dark:text-white">{record.label}</span>
                        <span className="text-xs text-tm-gray">{formatTime(record.timestamp)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-tm-blue rounded-full"
                            style={{ width: `${record.confidence * 100}%` }}
                          />
                        </div>
                        <span className="text-xs text-tm-gray w-12 text-right">
                          {(record.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
