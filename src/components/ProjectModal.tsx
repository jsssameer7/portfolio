import React from 'react';
import { Project } from '../types/portfolio';
import { X, ExternalLink, Github, CheckCircle2, Layers, Cpu } from 'lucide-react';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  project,
  onClose,
}) => {
  if (!project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070608]/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-[#120e14] border border-white/15 rounded-2xl shadow-2xl overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Image */}
        <div className="relative h-64 sm:h-72 w-full bg-[#070608] overflow-hidden">
          <img
            src={project.image}
            alt={project.title}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0b10] via-[#0e0b10]/40 to-transparent" />

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-[#0e0b10]/90 hover:bg-zinc-800/80 text-zinc-300 hover:text-white rounded-lg border border-white/15 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Title on image */}
          <div className="absolute bottom-4 left-6 right-6">
            <div className="flex items-center gap-2 text-xs font-mono text-rose-400 mb-1">
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>{project.status}</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {project.title}
            </h3>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 space-y-6 max-h-[calc(85vh-280px)] overflow-y-auto">
          {/* Subtitle & Core Description */}
          <div>
            <p className="text-sm font-medium text-zinc-400 mb-3">{project.subtitle}</p>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              {project.fullDescription}
            </p>
          </div>

          {/* Key Features */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 mb-3 font-mono">
              Key Features &amp; Capabilities
            </h4>
            <div className="space-y-2.5">
              {project.keyFeatures.map((feat, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-sm text-zinc-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Technologies Used (Unboxed Text with Separators) */}
          <div className="p-4 bg-[#070608]/70 border border-white/[0.08] rounded-xl">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 font-mono flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-rose-400" />
              <span>Technology Stack</span>
            </h4>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-300 font-mono">
              {project.technologies.map((tech, idx) => (
                <React.Fragment key={idx}>
                  <span>{tech}</span>
                  {idx < project.technologies.length - 1 && (
                    <span className="text-zinc-600" aria-hidden="true">
                      /
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Architecture Notes */}
          {project.architectureNotes && (
            <div className="p-4 bg-[#070608]/70 border border-white/[0.08] rounded-xl">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 font-mono flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-rose-400" />
                <span>Architecture &amp; State Design</span>
              </h4>
              <p className="text-xs text-zinc-300 leading-relaxed font-mono">
                {project.architectureNotes}
              </p>
            </div>
          )}

          {/* Action Links */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {project.liveDemoUrl && (
                <a
                  href={project.liveDemoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#9e0914] hover:bg-[#b91c1c] rounded-lg transition-colors flex items-center gap-2 shadow-sm"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Launch Live Demo</span>
                </a>
              )}

              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-xs font-semibold text-zinc-300 bg-zinc-800/80 hover:bg-slate-700 hover:text-white rounded-lg transition-colors flex items-center gap-2 border border-white/15"
              >
                <Github className="w-3.5 h-3.5" />
                <span>Repository</span>
              </a>
            </div>

            <button
              onClick={onClose}
              className="text-xs font-mono text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
