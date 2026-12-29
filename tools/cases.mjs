// The cases on the project page: what DIALECT showed in other people's repositories.
// The map opens at the first quote. Each quote is checked against the file when the page is built, so a claim cannot outlive its source.
// fix: what came of the case, [text, link words, link]. Written by hand: check the link before changing it.
export const CASES = [
  { dir: "n8n", repo: "n8n-io/n8n", name: "n8n", title: "The guide fell behind the package",
    text: "The contributing guide accepts Node 24, but the package asks for 26 or later. Both ranges include 26, so a plain comparison finds nothing wrong.",
    quotes: [["CONTRIBUTING.md", 98, "version 24 or newer is required"], ["package.json", 6, '"node": ">=26.0.0"']] },
  { dir: "Ghost", repo: "TryGhost/Ghost", name: "Ghost", title: "A new version the docs missed",
    text: "The package added Node 26 next to 22 and 24. One page of the internal docs still lists only the first two.",
    quotes: [["docs/codebase/direction.md", 202, "supports Node.js 22 and 24"], ["package.json", 113, "^22.24.0 || ^24.24.0 || ^26.15.1"]],
    fix: ["The finding became a pull request that adds Node 26 to the page. The automated review raised no comments, and it now waits for the maintainers.", "Pull request 34408", "https://github.com/TryGhost/Ghost/pull/34408"] },
  { dir: "supabase", repo: "supabase/supabase", name: "Supabase", title: "Two tutorials, one framework",
    text: "Both pages teach RedwoodJS. One asks for Node 14 to 16, the other for 20. The red walls sit in the docs, far from the code.",
    quotes: [["apps/docs/content/guides/getting-started/tutorials/with-redwoodjs.mdx", 52, ">= 14.x <= 16.x"], ["apps/docs/content/guides/getting-started/quickstarts/redwoodjs.mdx", 42, "officially supports Node `20.x`"]] },
  { dir: "strapi", repo: "strapi/strapi", name: "Strapi", title: "Not every wall is a mistake",
    text: "Many workflows run Node 24 while .nvmrc says 22. The package supports both, so neither is out of range. One migration test even runs 20, to start from the previous major version of Strapi.",
    quotes: [[".github/workflows/checks.yml", 35, "node-version: 24"], [".nvmrc", 1, "22"], [".github/workflows/tests.yml", 394, "node-version: 20"]] },
  { dir: "docusaurus", repo: "facebook/docusaurus", name: "Docusaurus", title: "A large city with one language",
    text: "More than four thousand files and no wall. Old versions live in the blog and in the archived docs, which count as history.",
    quotes: [[".nvmrc", 1, "26"], ["package.json", 146, '"node": ">=26.15.1"']] },
];
