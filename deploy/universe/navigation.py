"""Integrate approved builds with their environment's portal; never edit the source checkout."""
from pathlib import Path
from html.parser import HTMLParser


class Stylesheets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links=[]

    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if tag=="link" and attrs.get("rel")=="stylesheet" and attrs.get("href"):
            self.links.append(attrs["href"])


ORIGINS={'https://www.sheethole.net','https://www-staging.sheethole.net'}

def integrate(app, source, origin):
    if origin not in ORIGINS:
        raise ValueError('Expected a verified Universe origin')
    copyright='© 2026 SheeTy Universe. All rights reserved.'
    link=f'<a href="{origin}/#return" aria-label="Return to SheeTy Universe">← Return to Universe</a>'
    theme_root=Path(__file__).resolve().parent
    styles={
        'onda': source/'dist/style.css',
        'cheat': source/'src/app/globals.css',
        'abyss': source/'dist-guest/style.css',
    }
    stylesheet=styles[app]
    if app=='abyss' and not stylesheet.is_file():
        output=source/'dist-guest'
        parser=Stylesheets()
        parser.feed((output/'SheeTyGame.html').read_text())
        candidates=[output/link.lstrip('/') for link in parser.links if link.startswith('/assets/') and link.endswith('.css')]
        if len(candidates)!=1 or not candidates[0].resolve().is_relative_to(output.resolve()):
            raise ValueError('Expected exactly one local game stylesheet')
        stylesheet=candidates[0]
    if stylesheet.is_file():
        theme=(theme_root/f'{app}-theme.css').read_text()
        marker='/* SheeTy cinematic theme */'
        existing=stylesheet.read_text()
        if marker not in existing:
            stylesheet.write_text(existing+'\n'+marker+'\n'+theme)
    else:
        raise ValueError(f'Missing production stylesheet: {stylesheet}')
    if app=='cheat':
        path=source/'src/app/layout.tsx'
        text=path.read_text()
        anchor='        {children}'
        if text.count(anchor)!=1: raise ValueError('Review education layout before integration')
        path.write_text(text.replace('title: "LevelUp Pro"', 'title: "CheaTSheeT"').replace(anchor,anchor+'\n        <footer style={{padding:"0.8rem 1rem",textAlign:"center"}}>'+link+'<p style={{fontSize:"0.8rem",opacity:0.8}}>'+copyright+'</p></footer>'))
    else:
        paths=list((source/'dist').glob('*.html')) if app=='onda' else [source/'dist-guest/SheeTyGame.html']
        if not paths: raise ValueError('Missing produced pages')
        for path in paths:
            text=path.read_text()
            page_link=link
            if app=='onda' and path.name=='coming-soon.html':
                text=text.replace('https://www.sheethole.net/universe-background.mp4',origin+'/universe-background.mp4')
                # V1.9 S-07: the public preview's footer carries the hub's legal links; no other page does.
                page_link=(link+f'<nav aria-label="Universe links"><a href="{origin}/privacy.html">Privacy</a>'
                      f'<a href="{origin}/sheet.html">$SheeT</a>'
                      f'<a href="{origin}/sweepstakes.html#rules">Giveaway rules</a></nav>')
            marker='</body>' if app=='onda' else '<div id="startScreen">'
            if text.count(marker)!=1: raise ValueError(f'Review return navigation for {path.name}')
            if app=='abyss':
                default='href="https://www.sheethole.net/#return"'
                if text.count(default)!=1: raise ValueError('Review persistent Abyss return navigation')
                path.write_text(text.replace(default,f'href="{origin}/#return"'))
            else:
                replacement='<footer class="universe-copyright">'+page_link+'<p>'+copyright+'</p></footer>'+marker
                path.write_text(text.replace(marker,replacement))
