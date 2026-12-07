"""Shared media filename policy for Abyss source builds and release archives."""
from pathlib import PurePosixPath

ABYSS_MEDIA_POLICY = 'owner-authorized-game-media-v1'
ABYSS_MEDIA_SUFFIXES = {
    'Sprites': ('.png', '.jpg', '.jpeg', '.gif'),
    'Levels': ('.png', '.jpg', '.jpeg', '.gif'),
    'Sounds': ('.ogg', '.mp4'),
}
ABYSS_STAGE_VIDEOS = frozenset('stage%d.mp4' % n for n in range(1, 6))


def allowed_abyss_media(folder, name):
    """Only approved direct-child regular media names are eligible.

    Callers must separately reject symlinks and non-regular files.
    """
    if folder not in ABYSS_MEDIA_SUFFIXES or not name or '/' in name or '\\' in name:
        return False
    if folder == 'Sounds' and name.lower().startswith(('sonic.','sonic-audio.')):
        return False
    # The owner-provided Universe emblem is packaged as an exact filename.
    if folder == 'Sprites' and name == 'sheet-icon.svg':
        return True
    return (PurePosixPath(name).suffix.lower() in ABYSS_MEDIA_SUFFIXES[folder]
            or (folder == 'Levels' and name in ABYSS_STAGE_VIDEOS))

