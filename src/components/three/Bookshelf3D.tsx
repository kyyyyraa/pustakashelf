import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supportsWebGL, usePrefersReducedMotion } from '../../lib/webgl';
import { Book3D } from './Book3D';
import { getWoodShelfTexture } from './bookTextures';
import { ShelfFallback2D } from './ShelfFallback2D';

export interface ShelfBookItem {
  id: string;
  title: string;
  author: string;
  synopsis?: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
  subtitle?: string;
}

interface BookshelfSceneProps {
  books: ShelfBookItem[];
  scrollIndex: number;
  visibleCount: number;
  onSelectBook: (book: ShelfBookItem) => void;
}

const SPACING = 2.02;

function ShelfScene({
  books,
  scrollIndex,
  visibleCount,
  onSelectBook,
}: BookshelfSceneProps) {
  const rowRef = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const woodTex = useMemo(() => getWoodShelfTexture(), []);

  useFrame((_, delta) => {
    const aspect = size.width / Math.max(1, size.height);
    const minVisibleWidth = visibleCount * SPACING + 1.1;
    const fovRad = THREE.MathUtils.degToRad(
      camera instanceof THREE.PerspectiveCamera ? camera.fov : 36
    );
    const requiredZForWidth = minVisibleWidth / (2 * Math.tan(fovRad / 2) * aspect);
    const targetCamZ = Math.max(6.2, Math.min(10.5, requiredZForWidth));
    const damp = 1 - Math.exp(-8 * Math.min(delta, 0.05));
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, damp);

    if (!rowRef.current) return;
    const clampedVisible = Math.min(books.length, visibleCount);
    const centerIdx = scrollIndex + (clampedVisible - 1) / 2;
    const targetX = -centerIdx * SPACING;
    rowRef.current.position.x = THREE.MathUtils.lerp(
      rowRef.current.position.x,
      targetX,
      damp
    );
  });

  const plankWidth = Math.max(16, books.length * SPACING + 10);

  return (
    <>
      <ambientLight intensity={1.05} />
      <directionalLight
        position={[4, 7, 6]}
        intensity={1.18}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-5, 3, 4]} intensity={0.48} color="#FFF3E0" />

      <group position={[0, -0.14, 0]}>
        <group ref={rowRef}>
          {books.map((book, idx) => (
            <Book3D
              key={book.id}
              title={book.title}
              author={book.author}
              synopsis={book.synopsis}
              coverUrl={book.coverUrl}
              spineColor={book.spineColor}
              backColor={book.backColor}
              position={[idx * SPACING, 0.24, 0]}
              rotation={[0, -0.05 + (idx % 2 === 0 ? 0.025 : -0.025), 0]}
              width={1.48}
              height={2.18}
              depth={0.32}
              onSelect={() => onSelectBook(book)}
            />
          ))}
        </group>

        <mesh position={[0, -0.94, 0.16]} receiveShadow castShadow>
          <boxGeometry args={[plankWidth, 0.16, 1.56]} />
          <meshStandardMaterial
            map={woodTex}
            roughness={0.72}
            metalness={0.02}
          />
        </mesh>

        <mesh position={[0, -1.035, 0.92]} receiveShadow>
          <boxGeometry args={[plankWidth, 0.032, 0.06]} />
          <meshStandardMaterial color="#876342" roughness={0.82} />
        </mesh>

        <ContactShadows
          position={[0, -0.85, 0.14]}
          opacity={0.26}
          scale={14}
          blur={2.4}
          far={3}
        />
      </group>
    </>
  );
}

export function Bookshelf3D({
  books,
  onSelectBook,
  ariaLabel = 'Rak buku 3D unggulan',
}: {
  books: ShelfBookItem[];
  onSelectBook: (book: ShelfBookItem) => void;
  ariaLabel?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const canWebGL = useMemo(() => supportsWebGL(), []);
  const [scrollIndex, setScrollIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const visibleCount = isMobile ? 2 : 3;
  const maxIndex = Math.max(0, books.length - visibleCount);
  const safeScrollIndex = Math.min(scrollIndex, maxIndex);

  if (books.length === 0) return null;

  if (!canWebGL || reduced) {
    return <ShelfFallback2D books={books} onSelectBook={onSelectBook} />;
  }

  return (
    <div className="relative">
      <div
        role="region"
        aria-label={ariaLabel}
        className="relative h-[280px] w-full overflow-hidden bg-transparent sm:h-[340px]"
      >
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 0.18, 6.4], fov: 36 }}
          gl={{ antialias: true, alpha: true }}
        >
          <ShelfScene
            books={books}
            scrollIndex={safeScrollIndex}
            visibleCount={visibleCount}
            onSelectBook={onSelectBook}
          />
        </Canvas>

        {books.length > visibleCount && (
          <>
            <button
              type="button"
              disabled={safeScrollIndex <= 0}
              onClick={() => setScrollIndex((i) => Math.max(0, i - 1))}
              aria-label="Geser rak ke kiri"
              className="absolute left-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/95 text-[#141414] shadow-md transition hover:bg-white disabled:opacity-35 sm:left-3 sm:h-11 sm:w-11"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={safeScrollIndex >= maxIndex}
              onClick={() => setScrollIndex((i) => Math.min(maxIndex, i + 1))}
              aria-label="Geser rak ke kanan"
              className="absolute right-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/95 text-[#141414] shadow-md transition hover:bg-white disabled:opacity-35 sm:right-3 sm:h-11 sm:w-11"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 sm:hidden">
        {books.map((book) => (
          <button
            key={book.id}
            type="button"
            onClick={() => onSelectBook(book)}
            className="rounded-md border border-black/10 bg-white px-2.5 py-1 text-xs font-medium text-[#141414]"
          >
            {book.title}
          </button>
        ))}
      </div>
    </div>
  );
}
