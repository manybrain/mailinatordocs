const fs = require('node:fs/promises');
const path = require('node:path');

const docsDir = path.join(process.cwd(), 'docs', 'api');
// Match generator-owned files without removing handwritten Markdown or JSON.
const generatedFilePattern = /\.(api|info|tag)\.mdx$|\.(ParamsDetails|RequestSchema|StatusCodes|Schema|SchemaItem)(\.\d+)?\.json$/;

async function cleanGeneratedDocs() {
  try {
    const entries = await fs.readdir(docsDir, {withFileTypes: true});
    const targets = entries.filter(
      (entry) => entry.isFile() && (
        generatedFilePattern.test(entry.name) ||
        ['sidebar.ts', 'sidebar.cjs'].includes(entry.name)
      ),
    );

    await Promise.all(
      targets.map((entry) => fs.unlink(path.join(docsDir, entry.name))),
    );

    if (targets.length > 0) {
      console.log(`Removed ${targets.length} generated API file(s).`);
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      return;
    }

    throw error;
  }
}

cleanGeneratedDocs();
