import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import studioImg from '../assets/images/portrait_studio.jpg';
import candidImg from '../assets/images/portrait_candid.jpg';
import outdoorImg from '../assets/images/portrait_outdoor.jpg';
import { Sparkles, X, Maximize2 } from 'lucide-react';

interface PortraitItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  src: string;
  clipPath: string;
  accentGlow: string;
  floatDelay: number;
  floatDuration: number;
  enterInitial: { opacity: number; x?: number; y?: number };
}

const PORTRAITS: PortraitItem[] = [
  {
    id: 'studio',
    index: '01',
    title: 'Studio Illumination',
    subtitle: 'Rim Light · Dramatic Contrast',
    src: studioImg,
    // Top-left & bottom-right chamfered edge cuts
    clipPath: 'polygon(28px 0, 100% 0, 100% calc(100% - 28px), calc(100% - 28px) 100%, 0 100%, 0 28px)',
    accentGlow: 'from-sky-500/30 via-[#9e0914]/35 to-rose-500/25',
    floatDelay: 0,
    floatDuration: 5.6,
    enterInitial: { opacity: 0, x: -52 },
  },
  {
    id: 'candid',
    index: '02',
    title: 'Golden Hour Profile',
    subtitle: 'Natural Depth · Candid Framing',
    src: candidImg,
    // Mirrored top-right & bottom-left chamfered edge cuts
    clipPath: 'polygon(0 0, calc(100% - 28px) 0, 100% 28px, 100% 100%, 28px 100%, 0 calc(100% - 28px))',
    accentGlow: 'from-amber-500/25 via-[#9e0914]/35 to-rose-500/25',
    floatDelay: 0.9,
    floatDuration: 6.2,
    enterInitial: { opacity: 0, y: 52 },
  },
  {
    id: 'outdoor',
    index: '03',
    title: 'Campus Perspective',
    subtitle: '4:5 Editorial · REVA Grounds',
    src: outdoorImg,
    // 4-corner octagonal architectural bevel cut
    clipPath:
      'polygon(22px 0, calc(100% - 22px) 0, 100% 22px, 100% calc(100% - 22px), calc(100% - 22px) 100%, 22px 100%, 0 calc(100% - 22px), 0 22px)',
    accentGlow: 'from-emerald-500/20 via-[#9e0914]/35 to-rose-500/30',
    floatDelay: 1.6,
    floatDuration: 5.9,
    enterInitial: { opacity: 0, x: 52 },
  },
];

const PortraitCard: React.FC<{
  item: PortraitItem;
  idx: number;
  onSelect: (item: PortraitItem) => void;
}> = ({ item, idx, onSelect }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 40, hovered: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    setTilt({
      rx: (0.5 - py) * 11,
      ry: (px - 0.5) * 13,
      mx: px * 100,
      my: py * 100,
      hovered: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 40, hovered: false });
  };

  return (
    <motion.div
      initial={item.enterInitial}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.72, delay: idx * 0.1, ease: [0.16, 1, 0.3, 1] }}
      className="relative"
    >
      {/* Ambient floating levitation wrapper */}
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{
          duration: item.floatDuration,
          delay: item.floatDelay,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative group"
      >
        {/* Outer soft rim glow */}
        <div
          className={`absolute -inset-2 rounded-3xl bg-gradient-to-br ${item.accentGlow} opacity-35 group-hover:opacity-80 blur-2xl transition-opacity duration-500 pointer-events-none`}
        />

        {/* 3D Interactive Tilt Frame */}
        <div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onTouchEnd={handleMouseLeave}
          onClick={() => onSelect(item)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(item);
            }
          }}
          aria-label={`Inspect ${item.title}`}
          style={{
            transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${
              tilt.hovered ? 1.02 : 1
            })`,
            transition: tilt.hovered
              ? 'transform 120ms ease-out'
              : 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)',
            clipPath: item.clipPath,
          }}
          className="relative cursor-pointer p-[1.5px] bg-gradient-to-br from-rose-400/55 via-white/20 to-[#9e0914]/65 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
        >
          {/* Inner obsidian frame with matching edge cut */}
          <div
            style={{ clipPath: item.clipPath }}
            className="relative bg-[#09070b] overflow-hidden aspect-[4/5]"
          >
            {/* Portrait Image with smooth hover zoom */}
            <img
              src={item.src}
              alt={`${item.title} — Shaik Sameer`}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              loading="lazy"
            />

            {/* Vignette & bottom editorial gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#070608] via-[#070608]/15 to-transparent opacity-85 pointer-events-none" />

            {/* Cursor-tracking dynamic spotlight */}
            <div
              className="absolute inset-0 pointer-events-none transition-opacity duration-300"
              style={{
                opacity: tilt.hovered ? 1 : 0.35,
                background: `radial-gradient(260px circle at ${tilt.mx}% ${tilt.my}%, rgba(255,225,225,0.22), rgba(225,29,72,0.10) 45%, transparent 72%)`,
                mixBlendMode: 'screen',
              }}
            />

            {/* Continuous sweeping holographic light sheen */}
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-135%', '165%'] }}
              transition={{
                duration: 4.8,
                delay: idx * 1.4,
                repeat: Infinity,
                repeatDelay: 2.6,
                ease: [0.4, 0, 0.2, 1],
              }}
              className="absolute inset-y-0 -left-1/2 w-2/3 pointer-events-none skew-x-[-22deg]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.03) 35%, rgba(255,235,235,0.24) 50%, rgba(244,63,94,0.16) 58%, transparent 100%)',
                mixBlendMode: 'screen',
              }}
            />

            {/* Top frame telemetry badge */}
            <div className="absolute top-3.5 left-5 right-5 flex items-center justify-between text-[10px] font-mono tracking-widest uppercase text-zinc-200/85 pointer-events-none">
              <span className="px-2 py-0.5 bg-black/55 backdrop-blur-md border border-white/10">
                Frame {item.index}
              </span>
              <span className="p-1.5 bg-black/55 backdrop-blur-md border border-white/10 text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="w-3 h-3" />
              </span>
            </div>

            {/* Bottom caption strip */}
            <div className="absolute bottom-0 inset-x-0 p-5 pointer-events-none">
              <div className="text-[11px] font-mono text-rose-400 uppercase tracking-wider mb-1">
                {item.subtitle}
              </div>
              <h4 className="text-lg font-bold text-white tracking-tight group-hover:text-rose-200 transition-colors">
                {item.title}
              </h4>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export const PortraitShowcase: React.FC = () => {
  const [activeItem, setActiveItem] = useState<PortraitItem | null>(null);

  return (
    <div className="mb-16">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
      >
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-rose-400 mb-2 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Visual Profile · Framed Editorial Cuts</span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Beyond the Code
          </h3>
        </div>
        <p className="text-xs font-mono text-zinc-400">
          Hover for light &amp; 3D perspective · Click to expand
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-6 lg:gap-9 max-w-sm sm:max-w-none mx-auto">
        {PORTRAITS.map((item, idx) => (
          <PortraitCard key={item.id} item={item} idx={idx} onSelect={setActiveItem} />
        ))}
      </div>

      {/* Lightbox Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          onClick={() => setActiveItem(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative max-w-md w-full p-[2px] bg-gradient-to-br from-rose-400/60 via-white/25 to-[#9e0914]/70 shadow-2xl"
            style={{ clipPath: activeItem.clipPath }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="relative bg-[#09070b] overflow-hidden aspect-[4/5]"
              style={{ clipPath: activeItem.clipPath }}
            >
              <img
                src={activeItem.src}
                alt={activeItem.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070608] via-transparent to-transparent opacity-80" />
              <button
                onClick={() => setActiveItem(null)}
                aria-label="Close portrait preview"
                className="absolute top-4 right-5 p-2 bg-black/65 hover:bg-[#9e0914] text-white border border-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-5 left-6 right-6">
                <div className="text-xs font-mono text-rose-400 uppercase tracking-wider mb-1">
                  Frame {activeItem.index} · {activeItem.subtitle}
                </div>
                <div className="text-xl font-bold text-white">{activeItem.title}</div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
