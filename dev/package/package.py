"""Builds the marketplace ZIP of the skill: dist/gym-plan-artifact-<version>.zip

    python3 dev/package/package.py

Ships only what a user's agent needs: SKILL.md, LICENSE, NOTICE.md, assets/,
scripts/ and references/ (git-tracked files only). README.md is left out
because its images live in docs/, which is not shipped; tests/, evals/ and
dev/ are for maintainers.

The repo's SKILL.md keeps the standard frontmatter (name, description), which
skill validators require. The ZIP's copy also gets the marketplace listing
fields from agensi-listing.yaml (summary, version, tags, keywords, use_cases),
added before the closing '---'.

Then it checks the Agensi limits: SKILL.md at the root with a name, at most
1,000 files and 50 MB, no executable files, and how much the buyer's agent
receives as text (SKILL.md plus up to 200 text files, 6,000,000 characters)."""
import os, re, subprocess, sys, zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
SHIP = ('SKILL.md', 'LICENSE', 'NOTICE.md', 'assets/', 'scripts/', 'references/')
TEXT = ('.md', '.js', '.json', '.html', '.txt', '.yaml', '.py', '')

listing = open(os.path.join(HERE, 'agensi-listing.yaml'), encoding='utf-8').read().strip()
version = re.search(r'^version:\s*(\S+)', listing, re.M).group(1)
skill = open(os.path.join(ROOT, 'SKILL.md'), encoding='utf-8').read()
m = re.match(r'---\n(.*?)\n---\n', skill, re.S)
if not m or not re.search(r'^name:\s*\S', m.group(1), re.M):
    sys.exit('SKILL.md has no frontmatter with a name')
skill_zip = '---\n' + m.group(1) + '\n' + listing + '\n---\n' + skill[m.end():]

files = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
files = [f for f in files if f.startswith(SHIP) and f != 'SKILL.md']
modes = subprocess.run(['git', 'ls-files', '-s'], cwd=ROOT, capture_output=True, text=True, check=True).stdout
execs = [l.split('\t')[1] for l in modes.splitlines() if l.startswith('100755') and l.split('\t')[1] in files]

os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
out = os.path.join(ROOT, 'dist', f'gym-plan-artifact-{version}.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    info = zipfile.ZipInfo('SKILL.md', date_time=(2026, 1, 1, 0, 0, 0))
    info.external_attr = 0o644 << 16; info.compress_type = zipfile.ZIP_DEFLATED
    z.writestr(info, skill_zip)
    for f in files:
        z.write(os.path.join(ROOT, f), f)

n = len(files) + 1
size = os.path.getsize(out)
text = [f for f in files if os.path.splitext(f)[1] in TEXT]
chars = len(skill_zip) + sum(len(open(os.path.join(ROOT, f), encoding='utf-8').read()) for f in text)
print(f'built {os.path.relpath(out, ROOT)}  ({n} files, {size / 1e6:.2f} MB)')
problems = []
if n > 1000: problems.append(f'{n} files, over the 1,000 limit')
if size > 50e6: problems.append(f'{size / 1e6:.1f} MB, over the 50 MB limit')
if execs: problems.append('executable files: ' + ', '.join(execs))
if len(text) > 200: problems.append(f'{len(text)} text files besides SKILL.md; the agent receives only 200')
if chars > 6_000_000: problems.append(f'{chars:,} characters of text; the agent receives at most 6,000,000')
print(f'text the buyer\'s agent receives: SKILL.md + {len(text)} files, {chars:,} characters')
for f in files: print('  ' + f)
if problems:
    print('PROBLEMS:\n  ' + '\n  '.join(problems)); sys.exit(1)
print('within the Agensi limits')
