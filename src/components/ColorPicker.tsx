import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';


const PRESET_COLORS = [
  '#4285F4', '#34A853', '#FBBC04', '#EA4335',
  '#00C9FF', '#92FE9D', '#F6D365', '#FDA085',
  '#A18CD1', '#FBC2EB', '#11998e', '#38ef7d',
  '#667eea', '#764ba2', '#f093fb', '#f5576c',
  '#4facfe', '#00f2fe', '#43e97b', '#fa709a',
];

interface ColorPickerProps {
  color: string;
  onChange: (color: string) => void;
}

export default function ColorPicker({ color, onChange }: ColorPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-5 h-5 rounded-full border-2 border-white shadow-sm hover:scale-110 transition-transform"
        style={{ backgroundColor: color }}
        title="Change color"
      />
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute z-50 mt-2 p-3 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-tm-border dark:border-gray-700"
              style={{ left: -80, width: 180 }}
            >
              <div className="grid grid-cols-5 gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => { onChange(c); setOpen(false); }}
                    className={`w-6 h-6 rounded-full hover:scale-110 transition-transform ${color === c ? 'ring-2 ring-offset-1 ring-gray-400' : ''}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => onChange(e.target.value)}
                  className="w-full h-8 rounded cursor-pointer"
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
