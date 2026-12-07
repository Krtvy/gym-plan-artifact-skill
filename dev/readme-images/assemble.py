"""Builds one self-contained HTML page for make-images.sh.
   assemble.py shots <library|views|gif>   or   assemble.py guide <light|dark>"""
import sys
kind, arg = sys.argv[1], sys.argv[2]
B = 'dev/readme-images/'
rd = lambda f: open(f, encoding='utf-8').read()
head = rd('assets/page/head.html')
lib = rd('assets/rig.js') + rd('assets/cue-data.js')
if kind == 'guide':
    head = head.replace('<html>', '<html data-theme="%s">' % arg, 1)
    print(head + '<script>' + lib + rd(B + 'sample-plan.js') + rd('assets/page/app.js') + '</script></body></html>')
else:
    i = head.index('<style>', head.index('</style>'))
    style = head[i + 7:head.index('</style>', i)]          # the guide's own figure styles
    shots = rd(B + 'shots-head.html').replace('<style>', '<style>' + style, 1)
    print(shots + '<script>' + lib + "const MODE = '%s';\n" % arg + rd(B + 'shots.js') + '</script></body></html>')
