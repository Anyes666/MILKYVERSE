"""Local regressions for the unsigned Android candidate checks."""

from io import BytesIO
import struct
import unittest
from zipfile import ZipFile

import android_candidate as candidate


class AndroidCandidateTest(unittest.TestCase):
    def test_mp3_requires_frames_after_the_id3_tag(self):
        tag = b'ID3\x04\0\0\0\0\0\x01x'
        header = bytes.fromhex('fffb7000')
        frame = header + bytes(313 - len(header))
        candidate.check_format('assets/voice/frog-01.mp3', tag + frame * 2)
        for invalid in (tag, tag + frame, tag + (frame * 2)[:-1],
                        b'ID3\x04\0\0\x80\0\0\0' + frame * 2):
            with self.subTest(size=len(invalid)), self.assertRaisesRegex(ValueError, 'Invalid MP3'):
                candidate.check_format('assets/voice/frog-01.mp3', invalid)

    def test_glb_rejects_an_external_image_and_truncated_chunks(self):
        def glb(scene, tail=b''):
            data = scene + b' ' * (-len(scene) % 4)
            return struct.pack('<4sIII4s', b'glTF', 2, 20 + len(data) + len(tail), len(data), b'JSON') + data + tail

        candidate.check_format('assets/party-frog.glb', glb(b'{}'))
        with self.assertRaisesRegex(ValueError, 'External GLB reference'):
            candidate.check_format('assets/party-frog.glb', glb(b'{"images":[{"uri":"outside.png"}]}'))
        with self.assertRaisesRegex(ValueError, 'Truncated GLB chunk'):
            candidate.check_format('assets/party-frog.glb', glb(b'{}', struct.pack('<I4s', 4, b'BIN\0')))

    def test_player_links_resolve_only_supported_local_paths_and_parameters(self):
        hashes = {'adventure.html': 'a' * 64, 'title.css': 'b' * 64}
        self.assertEqual(candidate.check_local_link('index.html', 'adventure.html?event=voyage&journey=2', hashes),
                         'adventure.html')
        self.assertEqual(candidate.check_local_link('index.html', 'title.css?v=bbbbbbbbbbbb', hashes), 'title.css')
        for invalid in ('//other.example/adventure.html', 'missing.html', '../adventure.html',
                        'adventure.html?%74rial=play', 'adventure.html?event=voyage&event=rain',
                        'adventure.html?event=test', 'title.css?v=aaaaaaaaaaaa'):
            with self.subTest(url=invalid), self.assertRaises(ValueError):
                candidate.check_local_link('index.html', invalid, hashes)

    def test_night_ferry_button_must_link_to_the_night_ferry(self):
        def check(event):
            files = {
                'index.html': '<link rel="stylesheet" href="title.css?v=TT">'
                              '<script src="journeyMenu.js?v=JJ"></script>'
                              '<a id="begin" href="adventure.html"></a>'
                              '<a id="rainBegin" href="adventure.html?event=rain"></a>'
                              '<a id="breezeBegin" href="adventure.html?event=breeze"></a>'
                              f'<a id="voyageBegin" href="adventure.html?event={event}"></a>',
                'adventure.html': '<link rel="stylesheet" href="valley.css?v=CC">'
                                  '<script type="module" src="runtime/valley.js?v=RR"></script>'
                                  '<button id="voyageBtn"></button>',
                'title.css': '', 'journeyMenu.js': '', 'valley.css': '', 'runtime/valley.js': '',
            }
            for token, path in zip(('TT', 'JJ', 'CC', 'RR'), ('title.css', 'journeyMenu.js', 'valley.css', 'runtime/valley.js')):
                for html in ('index.html', 'adventure.html'):
                    files[html] = files[html].replace(token, candidate.digest(files[path].encode())[:12])
            hashes = {path: candidate.digest(value.encode()) for path, value in files.items()}
            with ZipFile(BytesIO(), 'w') as apk:
                for path, value in files.items():
                    apk.writestr(candidate.PREFIX + path, value)
                return candidate.check_entries(apk, hashes, 'voyage')

        self.assertIn('adventure.html?event=voyage', check('voyage'))
        with self.assertRaisesRegex(ValueError, 'Wrong player entry: voyageBegin'):
            check('rain')

    def test_voyage_catalogue_requires_all_voice_and_party_assets(self):
        actors = candidate.PRODUCED_PARTY + candidate.VOYAGE_PARTY
        images = {file for name in actors for file in (f'party-{name}.glb', f'portrait-{name}.webp', f'walk-{name}.webp')}
        voices = {f'voice/{actor}-01.mp3' for actor in actors}
        voices.update(f'voice/frog-v{i}.mp3' for i in range(candidate.VOYAGE_VOICE_COUNT - len(voices)))
        versions = dict.fromkeys(images | voices | candidate.VOYAGE_ART, 'a' * 12)
        hashes = {'assets/' + name: prefix + 'b' * 52 for name, prefix in versions.items()}
        summary = candidate.check_voyage_assets(versions, hashes)
        self.assertEqual(summary['partyMembers'], list(actors))
        self.assertEqual(summary['voiceCues'], candidate.VOYAGE_VOICE_COUNT)
        with self.assertRaisesRegex(ValueError, 'Voice catalogue and APK differ'):
            candidate.check_voyage_assets(versions, hashes | {'assets/voice/frog-extra.mp3': 'a' * 64})
        with self.assertRaisesRegex(ValueError, 'Unexpected unversioned assets'):
            candidate.check_voyage_assets(versions, hashes | {'assets/test-shot.webp': 'a' * 64})
        with self.assertRaisesRegex(ValueError, 'Missing party or voyage asset versions'):
            candidate.check_voyage_assets({p: v for p, v in versions.items() if p != 'party-milu.glb'}, hashes)
        for art in ('rain-ferry-sky.webp', 'rain-ferry-town.webp'):
            with self.subTest(art=art), self.assertRaisesRegex(ValueError, 'Missing party or voyage'):
                candidate.check_voyage_assets({p: v for p, v in versions.items() if p != art}, hashes)


if __name__ == '__main__':
    unittest.main()
