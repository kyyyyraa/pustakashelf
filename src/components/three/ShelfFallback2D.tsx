import type { ShelfBookItem } from './Bookshelf3D';

export function ShelfFallback2D({
  books,
  onSelectBook,
}: {
  books: ShelfBookItem[];
  onSelectBook: (book: ShelfBookItem) => void;
}) {
  return (
    <div className="rounded-[22px] bg-[#F3F2ED] px-4 pb-6 pt-8 sm:px-8">
      <div className="no-scrollbar flex items-end gap-5 overflow-x-auto pb-2 sm:gap-7">
        {books.map((book) => (
          <button
            key={book.id}
            type="button"
            onClick={() => onSelectBook(book)}
            className="group relative shrink-0 text-left focus-visible:rounded-lg"
          >
            <div className="book-cover-shadow aspect-[2/3] w-28 overflow-hidden rounded-[6px] border border-white/80 transition duration-300 group-hover:-translate-y-2.5 sm:w-36">
              <img
                src={book.coverUrl}
                alt={`Cover buku ${book.title}`}
                className="h-full w-full object-cover"
              />
            </div>
          </button>
        ))}
      </div>
      <div className="wood-shelf-plank h-4 w-full rounded-sm" aria-hidden="true" />
    </div>
  );
}
