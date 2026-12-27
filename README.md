# DIALECT

Shows where a repository disagrees with itself about the Node version.

**[See the map live](https://saulofilho.github.io/DIALECT/)**

```bash
node bin/dialect.mjs ../secscan
```

It exits with 0 if the repository agrees, 1 if it disagrees and 2 if something failed. `--json` is for other programs. This machine's version is shown, but never fails the check on its own; `--no-machine` leaves it out (the default in CI).

## Where it looks

| Place | What it reads |
| --- | --- |
| `.nvmrc`, `.node-version`, `.tool-versions`, `mise.toml`, `netlify.toml` | the chosen version |
| `package.json` | `engines`, `devEngines`, `volta`, `@types/node` |
| Dockerfile, compose, GitLab CI, CircleCI | the `node:X` image, including through `ARG` |
| GitHub Actions | `node-version`, including through a matrix or `env` |
| Markdown | phrases such as "Node.js 22" or "Node 20 or later", in English and Portuguese |

`>=20` and `22` agree. `>=22` and `20` disagree. Code block examples, test folders, quotations and moving versions (`lts/*`) do not count, but they are listed. Neither does history: changelogs, blog posts, migration guides, dated table rows, and phrases such as "dropped Node 18".

One case fails even when the ranges overlap: a README, CONTRIBUTING or similar guide that accepts "Node 24 or later" while `engines` in the nearest `package.json` asks for `>=26`. Whoever follows that guide can end up below the minimum.

## Exceptions

A report can say "tested on Node 20" without ruling anything. List it in a `.dialectignore` at the root of the repository, with the same syntax as `.gitignore`:

```
# old test reports
TEST_RESULTS.md
docs/reports/
!docs/reports/current.md
```

A listed file still shows under "Not counted", so the exception is never hidden. On the map it becomes an ordinary house.

## Map

![The city of secscan: districts, towers with their version, and red walls where there is disagreement](docs/media/map.png)

```bash
node bin/dialect.mjs ../secscan --map
```

Writes `dialect-secscan.html`, a single file that opens with no server and no internet. `--out` picks another name.

| In the repository | On the map |
| --- | --- |
| Folder | District, bounded by avenues |
| File | House, taller with more lines |
| Test file | Tree |
| Lockfile | Lake |
| A file that declares a version | Tower; each version has its own architecture |
| Disagreement | Red wall |
| This machine | Island |

Files that declare no version inherit the one from the nearest package, walking up the folders. The map contains the names of your files: keep that in mind before sharing the map of a private repository.

The project page, `docs/index.html`, comes from `node tools/site.mjs <repository> <folder with the cases>`. The cases are listed in `tools/cases.mjs`. `docs/moodboard/` holds the visual studies, made with data from secscan.

## Limits

- Prose is read by pattern, not by meaning. "Node 14 to 16 for the old framework" counts as a rule of this repository.
- The map has seven architectures. A repository with more than seven versions repeats a drawing.
- Above 6,000 files, the map keeps the largest and says so.

## Credits

Format inspired by [CarDOSgraphy](https://lab.mektxt.com/cardosgraphy/). No tile, font or code came from there. PRECINCT and MARQUEE fonts, from COLD CASE, under the [SIL OFL 1.1](map/fonts/OFL.txt).

Needs Node 22 or later. Tests: `npm test`. No dependencies.
