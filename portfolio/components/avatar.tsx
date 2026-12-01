"use client";

import { Suspense, useEffect, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
// @ts-ignore - three's example loaders ship without types here
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader";
import { AnimationAction, AnimationMixer, Group, LoopRepeat, Mesh, SkinnedMesh } from "three";

export type AvatarState = "idle" | "listening" | "thinking" | "talking";

type ModelProps = {
  state: AvatarState;
  /** 0..1, bumped on every spoken word and decaying, drives the mouth. */
  mouth?: MutableRefObject<number>;
  scale?: number;
  positionY?: number;
};

// File names are case-sensitive on the server: these match public/.
const IDLE_URL = "/Idle.fbx";
const TALK_URL = "/Talking.fbx";

function AvatarModel({ state, mouth, scale = 1, positionY = -1 }: ModelProps) {
  const { scene } = useGLTF("/assistant.glb");
  const group = useRef<Group>(null);
  const mixer = useRef<AnimationMixer | null>(null);
  const idle = useRef<AnimationAction | null>(null);
  const talk = useRef<AnimationAction | null>(null);
  const morphs = useRef<(Mesh | SkinnedMesh)[]>([]);
  const talkingRef = useRef(false);

  // load both clips once; start idling as soon as idle arrives
  useEffect(() => {
    const m = new AnimationMixer(scene);
    mixer.current = m;
    const loader = new FBXLoader();
    loader.load(IDLE_URL, (fbx: any) => {
      const clip = fbx.animations?.[0];
      if (!clip) return;
      idle.current = m.clipAction(clip);
      idle.current.setLoop(LoopRepeat, Infinity).play();
    });
    loader.load(TALK_URL, (fbx: any) => {
      const clip = fbx.animations?.[0];
      if (!clip) return;
      talk.current = m.clipAction(clip);
      talk.current.setLoop(LoopRepeat, Infinity);
      if (talkingRef.current) startTalking();
    });
    const found: (Mesh | SkinnedMesh)[] = [];
    scene.traverse((child: any) => {
      if ((child.isMesh || child.isSkinnedMesh) && child.morphTargetDictionary) found.push(child);
    });
    morphs.current = found;
    return () => { m.stopAllAction(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  const startTalking = () => {
    const t = talk.current;
    if (!t) return;
    t.reset().setEffectiveWeight(1).fadeIn(0.3).play();
    idle.current?.fadeOut(0.3);
  };
  const stopTalking = () => {
    const i = idle.current;
    if (i) i.reset().setEffectiveWeight(1).fadeIn(0.35).play();
    talk.current?.fadeOut(0.35);
  };

  useEffect(() => {
    const talking = state === "talking";
    if (talking === talkingRef.current) return;
    talkingRef.current = talking;
    if (talking) startTalking();
    else stopTalking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useFrame((_, delta) => {
    mixer.current?.update(delta);
    const t = performance.now() / 1000;

    // body language for the states the clips don't cover
    const g = group.current;
    if (g) {
      const targetY = state === "listening" ? -0.12 : state === "thinking" ? -0.28 + Math.sin(t * 0.9) * 0.12 : -0.28;
      const targetX = state === "listening" ? 0.26 : state === "thinking" ? 0.2 + Math.sin(t * 1.3) * 0.03 : 0.2;
      g.rotation.y += (targetY - g.rotation.y) * Math.min(1, delta * 4);
      g.rotation.x += (targetX - g.rotation.x) * Math.min(1, delta * 4);
    }

    // mouth: word pulses while talking, relax otherwise
    const pulse = mouth ? (mouth.current = Math.max(0, mouth.current - delta * 3.2)) : 0;
    morphs.current.forEach((mesh) => {
      const dict = (mesh as any).morphTargetDictionary;
      const inf = (mesh as any).morphTargetInfluences;
      if (!dict || !inf) return;
      if (state === "talking") {
        const open = Math.min(1, 0.18 + pulse * 0.7 + Math.max(0, Math.sin(t * 11)) * 0.18);
        if (dict.mouthOpen !== undefined) inf[dict.mouthOpen] = open;
        if (dict.jawOpen !== undefined) inf[dict.jawOpen] = open * 0.6;
        if (dict.mouthSmile !== undefined) inf[dict.mouthSmile] = 0.15;
      } else {
        for (let i = 0; i < inf.length; i++) inf[i] *= 0.85;
        if (state === "listening" && dict.mouthSmile !== undefined) inf[dict.mouthSmile] = 0.25;
      }
    });
  });

  return (
    <group ref={group} rotation={[0.2, -0.28, 0]} position={[0, positionY, 0]}>
      <primitive object={scene} scale={scale} />
    </group>
  );
}

useGLTF.preload("/assistant.glb");

/** The 3D assistant. Pure view: the page decides its state. */
export default function AvatarStage({ state, mouth, embedded = true }: { state: AvatarState; mouth?: MutableRefObject<number>; embedded?: boolean }) {
  return (
    <div className={embedded ? "absolute inset-0 h-full w-full pointer-events-none" : "fixed bottom-0 right-0 h-screen w-[400px] z-50 pointer-events-none"} aria-hidden="true">
      <Canvas camera={{ position: [0.5, 0.5, 3], fov: 40 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={1.2} />
        <directionalLight position={[2, 2, 2]} intensity={0.7} />
        <pointLight position={[-2, 2, 2]} intensity={0.4} />
        <Suspense fallback={null}>
          <AvatarModel state={state} mouth={mouth} scale={embedded ? 0.82 : 1} positionY={embedded ? -0.72 : -1} />
        </Suspense>
      </Canvas>
    </div>
  );
}
