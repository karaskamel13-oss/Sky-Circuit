from pathlib import Path

p = Path('src/game.js')
s = p.read_text(encoding='utf-8')


def swap(old, new):
    global s
    n = s.count(old)
    if n != 1:
        raise SystemExit(f'Expected 1 match, got {n} for: {old[:70]!r}')
    s = s.replace(old, new)


swap(
    "    else dv = -(spec.accel * 0.4 + 1.2);\n",
    "    else dv = -(spec.accel * 0.4 + 1.2) * (1 - 0.85 * clamp(-Math.sin(p.pitch) / Math.max(0.05, Math.sin(spec.maxPitch)), 0, 1));\n",
)
swap(
    "    dv += -Math.sin(p.pitch) * 6.5;\n",
    "    const diveBoost = clamp(-Math.sin(p.pitch) / Math.max(0.05, Math.sin(spec.maxPitch)), 0, 1);\n    dv += -Math.sin(p.pitch) * (6.5 + (input.brake ? 0 : 10 * diveBoost));\n    if (p.speed > spec.maxSpeed) dv -= ((p.speed - spec.maxSpeed) / Math.max(1, spec.maxSpeed - spec.minSpeed)) * spec.accel * 0.55;\n",
)
swap(
    "    p.speed = clamp(p.speed + dv * dt, spec.minSpeed * 0.62, spec.maxSpeed * 1.04);\n",
    "    p.speed = clamp(p.speed + dv * dt, spec.minSpeed * 0.62, spec.maxSpeed * 1.35);\n",
)
swap(
    "  const spdPct = clamp(p.speed / (spec.maxSpeed * 1.05), 0, 1);\n",
    "  const spdPct = clamp(p.speed / (spec.maxSpeed * 1.35), 0, 1);\n",
)

p.write_text(s, encoding='utf-8')
print('Patched src/game.js OK')
