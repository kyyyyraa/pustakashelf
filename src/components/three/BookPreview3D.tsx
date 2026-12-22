import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { supportsWebGL, usePrefersReducedMotion } from '../../lib/webgl';
import { Book3D } from './Book3D';

type ViewPreset = 'front' | 'spine' | 'back';

const TARGET_ROT_Y: Record<ViewPreset, number> = {
  front: -0.22,
  spine: Math.PI / 2 - 0.12,
  back: Math.PI - 0.18,
};

function RotatingBook({
  title,
  author,
  synopsis,
  coverUrl,
  spineColor,
  backColor,
  preset,
}: {
  title: string;
  author: string;
  synopsis: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
  preset: ViewPreset;
}) {
  const pivotRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!pivotRef.current) return;
    const damp = 1 - Math.exp(-7 * Math.min(delta, 0.05));
    pivotRef.current.rotation.y = THREE.MathUtils.lerp(
      pivotRef.current.rotation.y,
      TARGET_ROT_Y[preset],
      damp
    );
  });

  return (
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 6, 6]} intensity={1.32} castShadow />
      <directionalLight position={[-4, 2, -4]} intensity={0.7} color="#FFF4E3" />
      <group ref={pivotRef} position={[0, 0.08, 0]}>
        <Book3D
          title={title}
          author={author}
          synopsis={synopsis}
          coverUrl={coverUrl}
          spineColor={spineColor}
          backColor={backColor}
          width={1.78}
          height={2.64}
          depth={0.36}
          interactive={false}
        />
      </group>
      <ContactShadows
        position={[0, -1.36, 0]}
        opacity={0.36}
        scale={6.5}
        blur={2.4}
        far={4}
      />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 2.6}
        maxPolarAngle={Math.PI / 1.85}
      />
    </>
  );
}

export function BookPreview3D({
  title,
  author,
  synopsis,
  coverUrl,
  spineColor,
  backColor,
}: {
  title: string;
  author: string;
  synopsis: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
}) {
  const [preset, setPreset] = useState<ViewPreset>('front');
  const canWebGL = useMemo(() => supportsWebGL(), []);
  const reduced = usePrefersReducedMotion();

  if (!canWebGL || reduced) {
    return (
      <div className="flex flex-col items-center justify-center py-4">
        <div className="book-cover-shadow aspect-[2/3] w-52 overflow-hidden rounded-lg">
          <img
            src={coverUrl}
            alt={`Cover buku ${title}`}
            className="h-full w-full object-cover"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-[300px] w-full sm:h-[420px]">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 0.2, 5.0], fov: 37 }}
          gl={{ antialias: true, alpha: true }}
        >
          <RotatingBook
            title={title}
            author={author}
            synopsis={synopsis}
            coverUrl={coverUrl}
            spineColor={spineColor}
            backColor={backColor}
            preset={preset}
          />
        </Canvas>
      </div>

      <div className="inline-flex items-center gap-1 rounded-full bg-white/90 p-1 shadow-sm backdrop-blur-sm">
        {(
          [
            { id: 'front', label: 'Depan' },
            { id: 'spine', label: 'Punggung' },
            { id: 'back', label: 'Belakang' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPreset(tab.id)}
            className={`h-8 rounded-full px-4 text-xs font-semibold transition ${
              preset === tab.id
                ? 'bg-[#141414] text-white'
                : 'text-[#595852] hover:text-[#141414]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
