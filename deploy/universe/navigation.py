"""Integrate approved builds with their environment's portal; never edit the source checkout."""
from pathlib import Path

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
            if app=='onda' and path.name=='coming-soon.html':
                text=text.replace('https://www.sheethole.net/universe-background.mp4',origin+'/universe-background.mp4')
            marker='</body>' if app=='onda' else '<div id="startScreen">'
            if text.count(marker)!=1: raise ValueError(f'Review return navigation for {path.name}')
            if app=='abyss':
                default='href="https://www.sheethole.net/#return"'
                if text.count(default)!=1: raise ValueError('Review persistent Abyss return navigation')
                path.write_text(text.replace(default,f'href="{origin}/#return"'))
            else:
                replacement='<footer class="universe-copyright">'+link+'<p>'+copyright+'</p></footer>'+marker
                path.write_text(text.replace(marker,replacement))
