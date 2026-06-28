/**
 * A tiny, dependency-free confetti burst from a point — a little celebration when you hit Play.
 * Uses the Web Animations API; particles clean themselves up. No-op under reduced motion.
 */

const COLORS = ['#25d6b0', '#8b7bff', '#ff7a9c', '#ffd166'];

export function burst(x: number, y: number): void {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const count = 16;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    const color = COLORS[i % COLORS.length]!;
    el.style.cssText =
      `position:fixed;left:${x}px;top:${y}px;width:9px;height:9px;border-radius:50%;` +
      `background:${color};pointer-events:none;z-index:80;`;
    document.body.appendChild(el);

    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const dist = 44 + Math.random() * 66;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 14; // bias upward, like real confetti
    const anim = el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.2)`,
          opacity: 0,
        },
      ],
      { duration: 620 + Math.random() * 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    anim.onfinish = () => el.remove();
  }
}
