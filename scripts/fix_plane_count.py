from pathlib import Path

p = Path('index.html')
s = p.read_text(encoding='utf-8')
old = '24 Levels · 12 Planes'
new = '24 Levels · 15 Planes'
if s.count(old) != 1:
    raise SystemExit(f'Expected 1 match, got {s.count(old)}')
p.write_text(s.replace(old, new), encoding='utf-8')
print('Updated index.html OK')
