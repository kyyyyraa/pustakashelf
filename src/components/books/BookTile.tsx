import { motion } from 'motion/react';
import type { BookDTO } from '../../types/library';

export function BookTile({
  book,
  index = 0,
  onSelect,
}: {
  book: BookDTO;
  index?: number;
  onSelect: (book: BookDTO) => void;
}) {
  const tiltClass =
    index % 3 === 0
      ? '-rotate-[1.8deg]'
      : index % 3 === 1
        ? 'rotate-[1.6deg]'
        : '-rotate-[0.8deg]';

  const isAvailable = book.availableCopies > 0;

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.04, 0.24) }}
      onClick={() => onSelect(book)}
      className="group flex flex-col text-left focus-visible:rounded-2xl"
    >
      <div
        className={`book-cover-shadow relative aspect-[2/3] w-full overflow-hidden rounded-[12px] border-[3px] border-white bg-[#EFEEE9] transition duration-300 ease-out ${tiltClass} group-hover:-translate-y-2 group-hover:rotate-0`}
      >
        <img
          src={book.coverUrl}
          alt={`Cover buku ${book.title}`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <span
          className={`absolute bottom-2.5 left-2.5 rounded-md px-2 py-1 text-[11px] font-semibold leading-none shadow-sm ${
            isAvailable
              ? 'bg-[#FFFFFF]/95 text-[#16653E]'
              : 'bg-[#141414]/90 text-white'
          }`}
        >
          {isAvailable ? `${book.availableCopies} tersedia` : 'Dipinjam'}
        </span>
      </div>

      <div className="mt-3 px-0.5">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#141414] group-hover:underline">
          {book.title}
        </h3>
        <p className="mt-0.5 line-clamp-1 text-xs text-[#595852]">{book.author}</p>
      </div>
    </motion.button>
  );
}
