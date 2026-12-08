import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

test('le build est un site Apache autonome sans fichiers de développement', async () => {
    const files = (await readdir('dist')).sort();
    assert.deepEqual(files, ['.htaccess', 'api.js', 'index.html', 'main.js', 'styles.css', 'types.js']);

    for (const file of ['.htaccess', 'index.html', 'styles.css']) {
        assert.equal(await readFile(`dist/${file}`, 'utf8'), await readFile(file, 'utf8'));
    }

    const html = await readFile('dist/index.html', 'utf8');
    assert.match(html, /<link\s+rel="stylesheet"\s+href="styles\.css">/);
    assert.match(html, /<script\s+type="module"\s+src="\.\/main\.js"><\/script>/);
    assert.match(await readFile('dist/main.js', 'utf8'), /from ["']\.\/api\.js["']/);
});
