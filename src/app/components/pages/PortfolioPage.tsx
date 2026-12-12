import { ArrowUpRight, FileSearch, Github } from 'lucide-react';
import { motion } from 'motion/react';
import type { PageProps } from '../../types';
import { docMind, projects } from '../../data/projects';
import { ProjectPreview } from '../ProjectPreview';

export function PortfolioPage({ tokens }: PageProps) {
  const { textPrimary, textSecondary, textMuted, card2, border, accent, accentBg } = tokens;

  return (
    <div>
      <div className="mb-8">
        <h2
          style={{
            fontSize: '24px',
            fontWeight: 700,
            color: textPrimary,
            letterSpacing: '-0.02em',
            marginBottom: '5px',
          }}
        >
          Projects
        </h2>
        <p style={{ fontSize: '13.5px', color: textMuted }}>
          Selected full-stack and AI projects.
        </p>
      </div>

      <section
        aria-labelledby="docmind-title"
        className="mb-8 rounded-2xl p-5 sm:p-7"
        style={{ backgroundColor: card2, border: `1px solid ${border}` }}
      >
        <div className="mb-4 flex items-center gap-3">
          <span
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: accentBg, color: accent }}
          >
            <FileSearch size={20} aria-hidden="true" />
          </span>
          <div>
            <h3 id="docmind-title" className="text-lg font-semibold" style={{ color: textPrimary }}>
              {docMind.title}
            </h3>
            <p className="text-xs" style={{ color: textMuted }}>
              PDF research assistant · 2026
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: textSecondary }}>
          Ask questions about PDFs and jump to the source page from a citation.
          Compare multiple documents in the same conversation.
        </p>
        <ul className="my-4 list-disc space-y-2 pl-5 text-sm leading-relaxed" style={{ color: textSecondary }}>
          <li>Built a FastAPI retrieval-augmented generation (RAG) pipeline with LangGraph and local embeddings stored in ChromaDB.</li>
          <li>Streamed Gemini answers with clickable citations that highlight the source in the PDF viewer.</li>
          <li>Added Redis caching and per-user rate limiting, with Docker Compose for local PostgreSQL and Redis.</li>
        </ul>
        <ul aria-label="DocMind AI tech stack" className="flex flex-wrap gap-1.5">
          {docMind.stack.map((technology) => (
            <li
              key={technology}
              className="rounded-lg px-2.5 py-1 text-xs font-medium"
              style={{ backgroundColor: border, color: textSecondary }}
            >
              {technology}
            </li>
          ))}
        </ul>
        <a
          href={docMind.repository}
          target="_blank"
          rel="noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold hover:underline"
          style={{ color: accent, backgroundColor: accentBg }}
        >
          <Github size={16} aria-hidden="true" />
          View source on GitHub
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </section>

      <div className="flex flex-col gap-5">
        {projects.map((p, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            whileHover={{ y: -3 }}
            className="group grid overflow-hidden rounded-2xl cursor-pointer md:grid-cols-[340px,1fr]"
            style={{
              backgroundColor: card2,
              border: `1px solid ${border}`,
            }}
          >
            {/* Thumbnail */}
            <div
               className="overflow-hidden p-3"
               style={{ backgroundColor: border, minHeight: '284px' }}
             >
               <div
                 className="overflow-hidden rounded-xl"
                 style={{
                   backgroundColor: p.previewTone,
                   boxShadow: '0 16px 30px rgba(0,0,0,0.24)',
                 }}
               >
                 <ProjectPreview project={p} height={350} zoom={0.34} viewportWidth={2480} />
               </div>
             </div>

            {/* Content */}
            <div className="flex-1 p-5 flex flex-col justify-between min-w-0">
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: accent,
                        fontFamily: "'JetBrains Mono', monospace",
                        marginBottom: '3px',
                        letterSpacing: '0.02em',
                      }}
                    >
                      {`${p.url}`}
                    </div>
                    <h3
                      style={{
                        fontSize: '16px',
                        fontWeight: 600,
                        color: textPrimary,
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {p.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.featured && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{ backgroundColor: accentBg, color: accent }}
                      >
                        Featured
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: '11.5px',
                        color: textMuted,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}
                    >
                      {p.year}
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                      style={{ color: accent }}
                    />
                  </div>
                </div>
                <p style={{ fontSize: '13px', color: textMuted, lineHeight: '1.65', marginBottom: '10px' }}>
                  {p.desc}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {p.tags.map(tag => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-lg text-[11px] font-medium"
                    style={{ backgroundColor: border, color: textSecondary }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
