"""Check static links from each published entry point."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for attr, value in attrs:
            if attr not in ('href', 'src') or not value:
                continue
            url = urlsplit(value)
            if url.scheme or url.netloc or not url.path:
                continue
            target = page.parent / url.path
            if target.is_dir():
                target /= 'index.html'
            assert target.is_file(), (page, value)


pages = [root / 'index.html', root / 'EnerSim.html', *root.glob('*/index.html')]
for page in pages:
    Links().feed(page.read_text(encoding='utf-8'))
print(f'{len(pages)} HTML pages checked')
