"""Light overview for the calculator. Original state boundaries remain available on zoom."""
import re
from pathlib import Path

source = Path('data/germany.js').read_text()
def ring(match):
    points = match[1].split()
    if len(points) < 12:
        return match[0]
    reduced = [points[0]]
    x, y = map(float, points[0].split(','))
    for pair in points[1:]:
        a, b = map(float, pair.split(','))
        if (x-a)**2+(y-b)**2 > .24:
            reduced.append(pair)
            x, y = a, b
    return 'M'+' '.join(reduced if len(reduced)>3 else points)+'Z'

overview = re.sub(r'M([\d., -]+)Z',ring,source)
Path('data/overview.js').write_text(overview.replace('const germanyMap', 'const overviewMap'))
