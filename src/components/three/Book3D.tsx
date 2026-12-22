import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createBackCoverTexture,
  createLiveCoverTexture,
  createSpineTexture,
  getPaperPagesTexture,
} from './bookTextures';

export interface Book3DProps {
  title: string;
  author: string;
  synopsis?: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  depth?: number;
  interactive?: boolean;
  onSelect?: () => void;
}

export function Book3D({
  title,
  author,
  synopsis = '',
  coverUrl,
  spineColor,
  backColor,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 1.48,
  height = 2.18,
  depth = 0.3,
  interactive = true,
  onSelect,
}: Book3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const liveCover = useMemo(
    () => createLiveCoverTexture(coverUrl, title, author, spineColor),
    [coverUrl, title, author, spineColor]
  );

  const spineTex = useMemo(
    () => createSpineTexture(title, author, spineColor),
    [title, author, spineColor]
  );

  const backTex = useMemo(
    () => createBackCoverTexture(title, author, synopsis, backColor),
    [title, author, synopsis, backColor]
  );

  const paperTex = useMemo(() => getPaperPagesTexture(), []);

  useEffect(() => {
    return () => {
      liveCover.cancel();
      spineTex.dispose();
      backTex.dispose();
    };
  }, [liveCover, spineTex, backTex]);

  useEffect(() => {
    if (!interactive) return;
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, interactive]);

  const basePos = useMemo(() => new THREE.Vector3(...position), [position]);
  const baseRot = useMemo(() => new THREE.Euler(...rotation), [rotation]);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const damp = 1 - Math.exp(-10 * Math.min(delta, 0.05));
    const targetY = basePos.y + (hovered && interactive ? 0.14 : 0);
    const targetZ = basePos.z + (hovered && interactive ? 0.34 : 0);
    const targetRotY = baseRot.y + (hovered && interactive ? -0.22 : 0);
    const targetRotX = baseRot.x + (hovered && interactive ? -0.05 : 0);

    g.position.x = THREE.MathUtils.lerp(g.position.x, basePos.x, damp);
    g.position.y = THREE.MathUtils.lerp(g.position.y, targetY, damp);
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetZ, damp);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, targetRotX, damp);
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, targetRotY, damp);
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, baseRot.z, damp);
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.();
  };

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onPointerOver={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => {
        if (!interactive) return;
        setHovered(false);
      }}
      onClick={interactive ? handleClick : undefined}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          attach="material-0"
          map={paperTex}
          roughness={0.92}
          metalness={0.02}
        />
        <meshStandardMaterial
          attach="material-1"
          map={spineTex}
          roughness={0.55}
          metalness={0.08}
        />
        <meshStandardMaterial
          attach="material-2"
          map={paperTex}
          roughness={0.92}
          metalness={0.02}
        />
        <meshStandardMaterial
          attach="material-3"
          map={paperTex}
          roughness={0.92}
          metalness={0.02}
        />
        <meshStandardMaterial
          attach="material-4"
          map={liveCover.texture}
          roughness={0.42}
          metalness={0.06}
        />
        <meshStandardMaterial
          attach="material-5"
          map={backTex}
          roughness={0.58}
          metalness={0.06}
        />
      </mesh>
    </group>
  );
}
