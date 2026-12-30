"""Paint the final family supper plate from nine actors and the two voices."""
import argparse
import sys
sys.dont_write_bytecode = True
from night_cards import IDS, gallery

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', action='store_true')
    parser.add_argument('--draft', action='store_true')
    parser.add_argument('--fitting', action='store_true')
    args = parser.parse_args()
    cast = (*IDS, 'sunny', 'eve', 'verna', 'peach', 'aster', 'frog')
    gallery('rain_family', cast, ['family'], args.draft, args.proof, fitting=args.fitting)

