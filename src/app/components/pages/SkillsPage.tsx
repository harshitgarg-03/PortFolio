import { motion } from 'motion/react';
import type { PageProps } from '../../types';
import { skillGroups } from '../../data/skills';

export function SkillsPage({ tokens }: PageProps) {
  const { textPrimary, textSecondary, textMuted, card2, border, accent } = tokens;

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
          Skills
        </h2>
        <p style={{ fontSize: '13.5px', color: textMuted }}>
          Technologies and tools I work with.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {skillGroups.map((group, i) => (
          <motion.div
            key={group.category}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="p-5 rounded-2xl"
            style={{ backgroundColor: card2, border: `1px solid ${border}` }}
          >
            <div className="flex items-center mb-4">
              <h3 style={{ fontSize: '13.5px', fontWeight: 600, color: group.category === 'DevOps & Cloud' ? accent : textPrimary }}>
                {group.category}
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {group.skills.map(skill => (
                <motion.span
                  key={skill}
                  whileHover={{ scale: 1.04 }}
                  className="px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-default select-none"
                  style={{ backgroundColor: border, color: textSecondary }}
                >
                  {skill}
                </motion.span>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
