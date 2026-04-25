import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';

interface TrainingMetricsProps {
  classes: { name: string; samples: any[] }[];
  totalSamples: number;
  modelName: string;
  algorithm: string;
}

export default function TrainingMetrics({ classes, totalSamples, modelName, algorithm }: TrainingMetricsProps) {
  const maxSamples = Math.max(...classes.map((c) => c.samples.length), 1);

  return (
    <div className="bg-tm-light rounded-lg p-4 mb-8">
      <div className="grid grid-cols-3 gap-4 text-center mb-4">
        <div>
          <div className="text-2xl font-semibold text-tm-dark">{classes.length}</div>
          <div className="text-xs text-tm-gray">Classes</div>
        </div>
        <div>
          <div className="text-2xl font-semibold text-tm-dark">{totalSamples}</div>
          <div className="text-xs text-tm-gray">Samples</div>
        </div>
        <div>
          <div className="text-2xl font-semibold text-tm-dark">{modelName}</div>
          <div className="text-xs text-tm-gray">{algorithm}</div>
        </div>
      </div>

      {/* Class distribution */}
      <div className="mt-4">
        <div className="text-xs text-tm-gray mb-2 flex items-center gap-1">
          <BarChart3 className="w-3.5 h-3.5" />
          Class Distribution
        </div>
        <div className="space-y-2">
          {classes.map((cls, idx) => (
            <div key={idx}>
              <div className="flex justify-between text-xs mb-0.5">
                <span className="text-tm-dark">{cls.name}</span>
                <span className="text-tm-gray">{cls.samples.length} samples</span>
              </div>
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(cls.samples.length / maxSamples) * 100}%` }}
                  transition={{ duration: 0.5 }}
                  className="h-full bg-tm-blue rounded-full"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Balance warning */}
      {classes.some((c) => c.samples.length === 0) && (
        <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-700">
          Some classes have no samples. Add samples to all classes for better results.
        </div>
      )}
    </div>
  );
}
