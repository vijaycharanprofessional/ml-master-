import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  rotation: number;
  delay: number;
}

const COLORS = ['#4285F4', '#34A853', '#FBBC04', '#EA4335', '#00C9FF', '#92FE9D', '#F6D365', '#FDA085', '#A18CD1', '#FBC2EB'];

export default function Confetti({ active }: { active: boolean }) {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (active) {
      const newParticles: Particle[] = Array.from({ length: 60 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: -10 - Math.random() * 20,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 6 + Math.random() * 10,
        rotation: Math.random() * 360,
        delay: Math.random() * 0.5,
      }));
      setParticles(newParticles);
      const timeout = setTimeout(() => setParticles([]), 3000);
      return () => clearTimeout(timeout);
    }
  }, [active]);

  return (
    <AnimatePresence>
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ x: `${p.x}vw`, y: `${p.y}vh`, rotate: p.rotation, opacity: 1, scale: 0 }}
          animate={{
            y: `${100 + Math.random() * 20}vh`,
            rotate: p.rotation + 720,
            opacity: [1, 1, 0],
            scale: [0, 1, 0.5],
          }}
          exit={{ opacity: 0 }}
          transition={{
            duration: 2 + Math.random() * 1.5,
            delay: p.delay,
            ease: 'easeOut',
          }}
          style={{
            position: 'fixed',
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            zIndex: 9999,
            pointerEvents: 'none',
          }}
        />
      ))}
    </AnimatePresence>
  );
}
