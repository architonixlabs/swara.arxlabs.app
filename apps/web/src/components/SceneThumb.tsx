/** A scene in small, for a button: the same painter as the stage, holding still. */

import { useEffect, useRef } from 'react';
import { FRIENDS, paintFriend, paintScene, SCENES, type SceneId } from '@swara/core';

export function SceneThumb({
  scene,
  friend = 0,
}: {
  scene: SceneId;
  /** Which of the scene's two friends to show, so that neighbours differ. */
  friend?: 0 | 1;
}): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const draw = (): void => {
      const scale = Math.min(2, Math.max(1, devicePixelRatio));
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      const { width: w, height: h } = canvas;
      if (!w || !h) return;
      paintScene(c, w, h, scene);
      paintFriend(c, FRIENDS[scene][friend], w / 2, h * 0.72, h * 0.56);
    };
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    return () => resize.disconnect();
  }, [scene, friend]);
  return (
    <canvas
      ref={ref}
      className="scene-thumb"
      aria-hidden="true"
      style={{ background: SCENES[scene].base }}
    />
  );
}
