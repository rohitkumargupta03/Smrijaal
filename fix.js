const fs = require('fs');
const file = 'src/lib/agent/nodes.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/: \`;/g, ': ${formatError(error)}`;');
content = content.replace(/: "\}\);/g, ': ${formatError(error)}"});'); // wait, some are like `": \`);`
content = content.replace(/: \`\);/g, ': ${formatError(error)}`);');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed');
