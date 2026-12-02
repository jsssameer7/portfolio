/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WebGLPortraitHero } from './components/WebGLPortraitHero';
import { Navbar } from './components/Navbar';
import { ProfileOverview } from './components/ProfileOverview';
import { ProjectsSection } from './components/ProjectsSection';
import { SkillsSection } from './components/SkillsSection';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';

export default function App() {
  const handleScrollToOverview = () => {
    const el = document.getElementById('overview');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#070608] text-zinc-100 flex flex-col font-sans selection:bg-[#b91c1c] selection:text-white">
      {/* Full-screen WebGL Portrait-in-Dots Hero */}
      <WebGLPortraitHero onScrollDown={handleScrollToOverview} />

      {/* Sticky Navigation Bar below Hero */}
      <Navbar />

      <main className="flex-1 overflow-x-hidden">
        <ProfileOverview />
        <ProjectsSection />
        <SkillsSection />
        <AboutSection />
        <ContactSection />
      </main>

      <Footer />
    </div>
  );
}
