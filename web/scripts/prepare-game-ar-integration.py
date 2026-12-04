"""Prepara una propuesta revisable; NO modifica main.js ni vite.config.js."""
import difflib
import hashlib
import json
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
ROOT = WEB.parent


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError('El punto de integración cambió: ' + old[:80])
    return text.replace(old, new, 1)


main_path = WEB / 'src/main.js'
config_path = WEB / 'vite.config.js'
main = main_path.read_text(encoding='utf-8')
config = config_path.read_text(encoding='utf-8')
proposed = replace_once(main, "import './style.css';", "import './style.css';\nimport { createGameARIntegration } from './ar/game_ar_browser.js';")
proposed = replace_once(proposed, '    const keys = new Set();', '''    const keys = new Set();
    let arSuspended = false;
    let frameRequest = 0;
    let gameAR = null;''')
proposed = replace_once(proposed, "    addEventListener('keydown', (e) => {\n", "    addEventListener('keydown', (e) => {\n        if (arSuspended && e.code !== 'KeyV') return;\n")
proposed = replace_once(proposed, '            cameraMode = cameraMode === 3 ? 1 : 3;', '            cameraMode = cameraMode === 3 ? 1 : 3;\n            gameAR?.setCameraMode(cameraMode);')
proposed = replace_once(proposed, "    renderer.domElement.addEventListener('pointerdown', (e) => {\n", "    renderer.domElement.addEventListener('pointerdown', (e) => {\n        if (arSuspended) return;\n")
proposed = replace_once(proposed, "    renderer.domElement.addEventListener('pointermove', (e) => {\n", "    renderer.domElement.addEventListener('pointermove', (e) => {\n        if (arSuspended) return;\n")
proposed = replace_once(proposed, '    function tick() {\n', '    function tick() {\n        frameRequest = 0;\n        if (arSuspended) return;\n')
proposed = replace_once(proposed, '        requestAnimationFrame(tick);', '        frameRequest = requestAnimationFrame(tick);')
proposed = replace_once(proposed, '    const hit = new THREE.Vector3();', '''    const hit = new THREE.Vector3();

    gameAR = createGameARIntegration({
        gameSurface: renderer.domElement,
        onSuspend() {
            arSuspended = true;
            keys.clear();
            drag = false;
            cancelAnimationFrame(frameRequest);
            frameRequest = 0;
            return () => {
                keys.clear();
                drag = false;
                clock.getDelta();
                arSuspended = false;
                if (!frameRequest) frameRequest = requestAnimationFrame(tick);
            };
        }
    });
    gameAR.setCameraMode(cameraMode);''')
proposed_config = replace_once(config, "      if(!context.path.endsWith('/ar.html'))return;", "      if(!context.path.endsWith('/ar.html')&&!context.path.endsWith('/index.html')&&context.path!=='/')return;")
files = []
patch = []
for path, before, after in [(main_path, main, proposed), (config_path, config, proposed_config)]:
    name = path.relative_to(ROOT).as_posix()
    files.append({'path': name, 'beforeSha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'after': after})
    patch.extend(difflib.unified_diff(before.splitlines(keepends=True), after.splitlines(keepends=True),
                                     fromfile='a/' + name, tofile='b/' + name))
directory = WEB / 'src/ar'
(directory / 'integration-proposal.patch').write_text(''.join(patch), encoding='utf-8')
(directory / 'integration-proposal.json').write_text(json.dumps({'requiresAuthorization': True, 'files': files}, indent=2) + '\n', encoding='utf-8')
print('Propuesta creada para main.js y vite.config.js; no se aplicaron cambios compartidos.')
