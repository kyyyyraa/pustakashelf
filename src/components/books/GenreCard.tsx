import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookOpen, Clock } from 'lucide-react';
import { formatRelativeTimeId } from '../../lib/dates';
import type { GenreDTO } from '../../types/library';

export function GenreCard({
  genre,
  index = 0,
}: {
  genre: GenreDTO;
  index?: number;
}) {
  const covers = genre.previewCovers.slice(0, 3);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.38, delay: Math.min(index * 0.05, 0.25) }}
    >
      <Link
        to={`/koleksi/${genre.slug}`}
        className="group relative flex h-full flex-col overflow-hidden rounded-[26px] border border-black/6 bg-[#EFEEE9] px-5 pt-5 transition duration-300 hover:border-black/14 hover:bg-[#EAE8E1]"
      >
        <div className="flex items-center justify-between text-xs font-medium text-[#595852]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{formatRelativeTimeId(genre.updatedAt)}</span>
          </span>
          <span className="font-mono-code inline-flex items-center gap-1.5 font-semibold text-[#141414]">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{genre.bookCount}</span>
          </span>
        </div>

        <div className="mt-4 text-center">
          <h3 className="text-lg font-bold tracking-tight text-[#141414]">
            {genre.name}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#595852]">
            {genre.subtitle}
          </p>
        </div>

        <div className="relative mt-6 flex h-36 items-end justify-center sm:h-40">
          {covers.length === 0 ? (
            <div className="mb-4 rounded-xl border border-dashed border-black/15 px-4 py-6 text-xs text-[#595852]">
              Belum ada buku
            </div>
          ) : (
            <div className="relative flex items-end justify-center">
              {covers[0] && (
                <div className="book-cover-shadow z-10 -mr-5 mb-[-10px] aspect-[2/3] w-24 origin-bottom-right -rotate-6 overflow-hidden rounded-[8px] border-2 border-white transition duration-300 ease-out group-hover:-translate-x-2.5 group-hover:-translate-y-2 group-hover:-rotate-10 sm:w-28">
                  <img
                    src={covers[0].coverUrl}
                    alt={`Cover ${covers[0].title}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              {covers[1] && (
                <div className="book-cover-shadow z-20 mb-[-6px] aspect-[2/3] w-26 origin-bottom overflow-hidden rounded-[8px] border-2 border-white transition duration-300 ease-out group-hover:-translate-y-3.5 sm:w-30">
                  <img
                    src={covers[1].coverUrl}
                    alt={`Cover ${covers[1].title}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              {covers[2] && (
                <div className="book-cover-shadow z-10 -ml-5 mb-[-10px] aspect-[2/3] w-24 origin-bottom-left rotate-6 overflow-hidden rounded-[8px] border-2 border-white transition duration-300 ease-out group-hover:translate-x-2.5 group-hover:-translate-y-2 group-hover:rotate-10 sm:w-28">
                  <img
                    src={covers[2].coverUrl}
                    alt={`Cover ${covers[2].title}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}
