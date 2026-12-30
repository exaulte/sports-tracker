'use client';
import { useEffect, useState } from 'react';

export default function CursorGlow() {
  const [position, setPosition] = useState({ x: -100, y: -100 });

  useEffect(() => {
    const handleMove = (e: MouseEvent) => setPosition({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', handleMove);
    return () => window.removeEventListener('mousemove', handleMove);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 rounded-full"
      style={{
        left: position.x,
        top: position.y,
        width: 300,
        height: 300,
        transform: 'translate(-50%, -50%)',
        background:
          'radial-gradient(circle, rgba(59,130,246,0.25) 0%, rgba(147,51,234,0.15) 40%, transparent 70%)',
        transition: 'left 0.08s ease-out, top 0.08s ease-out',
        filter: 'blur(20px)',
      }}
    />
  );
}
