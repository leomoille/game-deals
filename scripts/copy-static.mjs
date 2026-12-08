import { copyFileSync } from 'node:fs';

for (const file of ['index.html', 'styles.css', '.htaccess']) {
    copyFileSync(file, `dist/${file}`);
}
