"""Retire disposable, unreachable release generations only under the release lock."""
import os
import re
import shutil
from pathlib import Path

GENERATION=re.compile(r'^\d{8}T\d{12}Z$')
GIB=1024**3

def reclaim_releases(root, target_free=8*GIB, disk_usage=shutil.disk_usage, remove=shutil.rmtree):
    releases=root/'releases'
    if not releases.is_dir() or releases.is_symlink():
        return []
    releases=releases.resolve()
    protected=set()
    # Traverse lexical release references too: partial deployments can link
    # to a generation whose app is itself a symlink into another generation.
    def protect(path):
        path=Path(os.path.abspath(path))
        try: relative=path.relative_to(releases)
        except ValueError: raise ValueError('Release pointer outside generation directory')
        if not relative.parts: raise ValueError('Invalid generation reference')
        generation=releases/relative.parts[0]
        if not GENERATION.fullmatch(generation.name) or generation.is_symlink() or not generation.is_dir():
            raise ValueError('Invalid protected generation: '+str(generation))
        if generation in protected:return
        protected.add(generation)
        for app in ('portal','onda','cheat','abyss'):
            link=generation/app
            if link.is_symlink():
                protect(link.parent/os.readlink(link))
    current=root/'current'
    # No automatic deletion on a fresh/unknown install.
    if not current.is_symlink():
        return []
    for pointer in (current,root/'previous'):
        if pointer.is_symlink():
            if not pointer.exists():raise ValueError('Broken rollback/active pointer: '+str(pointer))
            protect(pointer.parent/os.readlink(pointer))
        elif pointer.exists():raise ValueError('Unexpected release pointer: '+str(pointer))
    removed=[]
    for generation in sorted(releases.iterdir(),key=lambda p:p.name):
        if disk_usage(root).free>=target_free:break
        if generation in protected or not GENERATION.fullmatch(generation.name) or generation.is_symlink() or not generation.is_dir():continue
        try:
            remove(generation)
            removed.append(generation.name)
        except OSError as exc:
            # Do not elevate privileges or modify ownership of runtime-owned files.
            print('Could not retire old release '+generation.name+': '+str(exc),flush=True)
    return removed
