"""Bake WebP portrait and landscape cards from the game GLBs."""
import argparse
from studio import CACHE, OUT, SOURCES, prepare, studio, write

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--proof',action='store_true')
    args=parser.parse_args()
    with studio('cards') as page:
        result=page.evaluate('ids=>window.bakeCards(ids)',list(SOURCES))
        for name,url in result.items():
            directory=CACHE if args.proof else OUT if name.endswith('.png') else prepare.ASSETS
            write(directory/name,url)
