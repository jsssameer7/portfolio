import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { PERSONAL_INFO } from '../data/portfolioData';
import { ArrowRight, Github, Code2, Cpu, GraduationCap, MapPin } from 'lucide-react';

const TYPED_ROLES = [
  'B.Tech AIML Student · REVA University',
  'Aspiring Software Developer',
  'Full-Stack & React.js Builder',
  'AI & Machine Learning Explorer',
  'Interactive WebGL & UI Engineer',
];

export const ProfileOverview: React.FC = () => {
  const [roleIndex, setRoleIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentRole = TYPED_ROLES[roleIndex];
    const typingSpeed = isDeleting ? 28 : 56;
    const timer = setTimeout(() => {
      if (!isDeleting) {
        setDisplayedText(currentRole.substring(0, displayedText.length + 1));
        if (displayedText.length + 1 === currentRole.length) {
          setTimeout(() => setIsDeleting(true), 1700);
        }
      } else {
        setDisplayedText(currentRole.substring(0, displayedText.length - 1));
        if (displayedText.length === 0) {
          setIsDeleting(false);
          setRoleIndex((prev) => (prev + 1) % TYPED_ROLES.length);
        }
      }
    }, typingSpeed);
    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, roleIndex]);

  return (
    <section id="overview" className="relative py-24 border-b border-white/[0.08] bg-[#070608] overflow-hidden">
      <div className="absolute -top-24 left-1/4 w-[500px] h-[500px] bg-[#9e0914]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[420px] h-[420px] bg-rose-900/10 rounded-full blur-[110px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, x: -48 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-4xl flex flex-col justify-center"
        >
          <div className="flex items-center gap-2.5 mb-5">
            <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
            <div className="text-xs sm:text-sm font-mono text-rose-400 font-medium tracking-wide flex items-center">
              <span>{displayedText}</span>
              <span className="inline-block w-1.5 h-4 ml-1 bg-rose-400 animate-pulse" />
            </div>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white mb-6 leading-[1.08] [text-wrap:balance]">
            Engineering intelligent systems &amp;{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-red-300 to-zinc-200">
              modern web architecture.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-300 mb-8 leading-relaxed max-w-2xl">
            I&apos;m <strong className="text-white font-semibold">{PERSONAL_INFO.name}</strong>, pursuing a
            B.Tech in Artificial Intelligence &amp; Machine Learning at{' '}
            <strong className="text-white font-medium">REVA University, Bengaluru</strong>. I craft clean,
            high-performance software and interactive web experiences—from academic workflow systems to
            agricultural intelligence platforms.
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-10">
            <a
              href="#projects"
              className="px-6 py-3 text-sm font-semibold text-white bg-[#9e0914] hover:bg-[#b91c1c] rounded-xl transition-all flex items-center gap-2 shadow-[0_0_24px_rgba(158,9,20,0.4)] group"
            >
              <span>Explore Selected Works</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <a
              href="#skills"
              className="px-5 py-3 text-sm font-semibold text-zinc-200 bg-[#0f0c11] border border-white/10 rounded-xl hover:bg-white/5 hover:border-rose-500/40 transition-colors flex items-center gap-2"
            >
              <Code2 className="w-4 h-4 text-rose-400" />
              <span>Technical Skills</span>
            </a>

            <a
              href={PERSONAL_INFO.github}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 text-zinc-400 hover:text-white bg-[#0f0c11] border border-white/10 hover:border-white/20 rounded-xl transition-colors"
              title="GitHub @jsssameer7"
            >
              <Github className="w-5 h-5" />
            </a>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-white/[0.08]"
          >
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <GraduationCap className="w-4 h-4 text-rose-400 shrink-0" />
              <span>B.Tech AIML · REVA Univ.</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <Cpu className="w-4 h-4 text-rose-400 shrink-0" />
              <span>React · Python · Java · Three.js</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Bengaluru, India</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
