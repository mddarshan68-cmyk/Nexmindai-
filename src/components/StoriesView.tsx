import React, { useState } from 'react';
import { ArrowRight, BookOpen, X } from 'lucide-react';
import { DAILY_MORAL_STORIES, type MoralStory, type ProductId } from '../types';

interface StoriesViewProps {
  onOpenProduct: (productId: ProductId, seedPrompt?: string) => void;
}

export const StoriesView: React.FC<StoriesViewProps> = ({ onOpenProduct }) => {
  const [selected, setSelected] = useState<MoralStory | null>(null);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-rise-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs text-[#FB923C] font-medium">
            <BookOpen className="w-4 h-4" />
            <span>Daily Reflections</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#FAF4EC]">
            Moral Stories
          </h1>
          <p className="text-sm text-[#BBA895] max-w-xl leading-relaxed">
            Short, timeless stories curated to sharpen focus, patience, craftsmanship, and integrity.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenProduct(
              'creators',
              'Write a short, inspiring original moral story about curiosity, patience, and kindness in 180 words.'
            )
          }
          className="nex-orange-btn h-11 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 shrink-0"
        >
          <span>Create AI Story</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {DAILY_MORAL_STORIES.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => setSelected(story)}
            className="group rounded-3xl overflow-hidden text-left bg-[#120A05] border border-[#F97316]/20 hover:border-[#FB923C]/55 transition-all duration-200 flex flex-col"
          >
            <div className="relative h-48 overflow-hidden">
              <img
                src={story.imageUrl}
                alt={story.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#120A05] via-transparent to-transparent" />
            </div>
            <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="text-xs text-[#FB923C]">
                  {story.theme} · {story.readTime}
                </p>
                <h2 className="font-display text-lg font-semibold text-[#FAF4EC]">
                  {story.title}
                </h2>
                <p className="text-xs text-[#BBA895] leading-relaxed line-clamp-2">
                  {story.body[0]}
                </p>
              </div>
              <p className="pt-3 border-t border-white/8 text-xs text-[#FDBA74] font-medium">
                {story.moral}
              </p>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-reader-title"
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden bg-[#120A05] border border-[#F97316]/30 shadow-2xl animate-rise-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-48">
              <img
                src={selected.imageUrl}
                alt={selected.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#120A05] via-[#120A05]/35 to-transparent" />
              <button
                type="button"
                aria-label="Close story"
                onClick={() => setSelected(null)}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-[#FB923C]">
                {selected.theme} · {selected.readTime}
              </p>
              <h3 id="story-reader-title" className="font-display text-2xl font-semibold text-[#FAF4EC]">
                {selected.title}
              </h3>
              <div className="space-y-3 text-sm text-[#DECDBB] leading-relaxed">
                {selected.body.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              <div className="pt-3 border-t border-white/10">
                <p className="text-xs text-[#A38E7A]">Moral</p>
                <p className="text-sm font-medium text-[#FDBA74] mt-1">{selected.moral}</p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const topic = selected.theme;
                    setSelected(null);
                    onOpenProduct(
                      'nex2',
                      `Reflect with me on the moral value "${topic}" and give 3 daily habits I can practice.`
                    );
                  }}
                  className="nex-orange-btn px-4 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Discuss with NEX2
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
