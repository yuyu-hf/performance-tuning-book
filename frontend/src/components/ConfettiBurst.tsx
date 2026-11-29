const COLORS = ['#ff6b6b', '#ffd93d', '#6bcbff', '#ff8fd8', '#7bed9f', '#c56cf0']

export function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null

  const pieces = Array.from({ length: 28 }, (_, i) => ({
    id: i,
    left: `${(i * 17) % 100}%`,
    delay: `${(i % 7) * 0.04}s`,
    color: COLORS[i % COLORS.length],
    rot: `${(i * 47) % 360}deg`,
    size: 6 + (i % 4) * 2,
  }))

  return (
    <div className="confetti-burst" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-burst__piece"
          style={
            {
              left: p.left,
              '--confetti-delay': p.delay,
              '--confetti-color': p.color,
              '--confetti-rot': p.rot,
              width: p.size,
              height: p.size * 1.4,
            } as import('react').CSSProperties
          }
        />
      ))}
    </div>
  )
}
