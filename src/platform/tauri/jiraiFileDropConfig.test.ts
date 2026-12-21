import { describe, expect, it } from 'vitest';

import config from '../../../src-tauri/tauri.conf.json';

describe('main window file drop configuration', () => {
    it('enables native file drop for shared upload listeners', () => {
        const main = config.app.windows.find(
            (window) => window.label === 'main'
        );
        expect(main?.dragDropEnabled).toBe(true);
    });
});
