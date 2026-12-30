"""Host-JVM contract test for the actual WebView navigation predicates.

Normal URI cases only. This exercise uses java.net.URI for android.net.Uri,
so it supplements the build against android.jar and device tests.
"""
import json
from pathlib import Path
import subprocess
import tempfile

VALLEY = Path(__file__).resolve().parents[1]
ACTIVITY = VALLEY / 'android/app/src/main/java/game/milkwa/echovalley/ValleyActivity.java'
SOURCE = ACTIVITY.read_text(encoding='utf8')
base = 'https://appassets.androidplatform.net/game/'
allowed = [
    '', 'index.html', '?journey=3', 'adventure.html', 'adventure.html?journey=1',
    'adventure.html?view=nature&journey=2', 'adventure.html?event=voyage',
    'adventure.html?event=rain&journey=2', 'adventure.html?journey=3&event=voyage&asset=7',
]
rejected = [
    'index.html?event=voyage', '?event=rain', 'adventure.html?trial=play',
    'adventure.html?event=rain&trial=profile', 'adventure.html?event=',
    'adventure.html?event=other', 'adventure.html?event=rain&event=voyage',
    'adventure.html?event=voyage&slot=x', 'assets/voyage-family.webp', '../game/adventure.html'
]

def check():
    cases = {base + suffix: True for suffix in allowed}
    cases.update({base + suffix: False for suffix in rejected})
    for u in ('https://example.org/game/index.html', 'file:///game/adventure.html',
              'http://appassets.androidplatform.net/game/index.html'):
        cases[u] = False
    code = r'''
import java.util.*;
import java.net.URI;
class RouteTest {
    static class Uri {
        final URI u;
        final Map<String,List<String>> params = new LinkedHashMap<>();
        Uri(String text) {
            u = URI.create(text);
            if(u.getQuery()!=null) for(String p: u.getQuery().split("&")) {
                String[] m = p.split("=", 2);
                params.computeIfAbsent(m[0], v->new ArrayList<>()).add(m.length==2 ? m[1] : "");
            }
        }
        String getAuthority(){return u.getAuthority();}
        String getScheme(){return u.getScheme();}
        String getPath(){return u.getPath();}
        String getEncodedPath(){return u.getRawPath();}
        Set<String> getQueryParameterNames(){return params.keySet();}
        List<String> getQueryParameters(String name){return params.get(name);}
        String getQueryParameter(String name){return params.get(name).get(0);}
    }
'''
    code += next(line for line in SOURCE.splitlines() if 'private static final String HOST =' in line)
    code += SOURCE[SOURCE.index('    private static boolean local('):SOURCE.index('    private static String type(')]
    code += 'public static void main(String[] args) {\n'
    for address, expected in cases.items():
        quoted = json.dumps(address)
        code += f'if (playerPage(new Uri({quoted})) != {str(expected).lower()}) throw new AssertionError({quoted});\n'
    code += '}}\n'
    with tempfile.TemporaryDirectory(prefix='valley-route-') as td:
        src = Path(td) / 'RouteTest.java'
        src.write_text(code, encoding='utf8')
        subprocess.run(['javac', '-encoding', 'UTF-8', src.name], cwd=td, check=True)
        subprocess.run(['java', '-cp', '.', 'RouteTest'], cwd=td, check=True)
    print(f'Player routes passed {len(cases)} navigation checks ({len(allowed)} allowed).')

if __name__ == '__main__':
    check()
