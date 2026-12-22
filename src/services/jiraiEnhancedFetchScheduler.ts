const ENHANCED_FETCH_INTERVAL_MS = 60 * 60 * 1000;

type Source = 'startup' | 'periodic' | 'reconnect';

/** Owns automatic scheduling for the currently authenticated generation. */
export function createJiraiEnhancedFetchScheduler(options: {
    scope: () => string;
    account: () => string | null;
    enabled: () => Promise<boolean>;
    run: (source: 'startup' | 'periodic') => Promise<void>;
    isRunning: () => boolean;
}) {
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let running = false;
    let pending = false;
    let ready = false;
    let disposed = false;
    const clear = () => {
        if (timer) clearTimeout(timer);
        timer = null;
    };
    const reset = () => {
        generation++;
        clear();
        running = false;
        pending = false;
        ready = false;
    };
    const trigger = (source: 'startup' | 'periodic') => {
        const token = generation;
        const scope = options.scope();
        if (!ready || disposed) return;
        if (running) {
            pending = true;
            return;
        }
        clear();
        running = true;
        void options
            .enabled()
            .then(async (enabled) => {
                if (
                    !enabled ||
                    disposed ||
                    token !== generation ||
                    scope !== options.scope()
                )
                    return;
                const alreadyRunning = options.isRunning();
                await options.run(source);
                if (
                    alreadyRunning &&
                    !disposed &&
                    token === generation &&
                    scope === options.scope()
                )
                    await options.run(source);
            })
            .catch((error: unknown) =>
                console.warn('Enhanced fetch automatic trigger failed:', error)
            )
            .finally(() => {
                if (
                    disposed ||
                    token !== generation ||
                    scope !== options.scope()
                )
                    return;
                running = false;
                if (pending) {
                    pending = false;
                    trigger('startup');
                    return;
                }
                timer = setTimeout(
                    () => trigger('periodic'),
                    ENHANCED_FETCH_INTERVAL_MS
                );
            });
    };
    return {
        baseline(account: string, source: Source) {
            if (account !== options.account()) return;
            const first = !ready;
            ready = true;
            if (first || source === 'reconnect')
                trigger(source === 'periodic' ? 'periodic' : 'startup');
        },
        reset,
        settingsChanged(enabled: boolean) {
            if (!enabled) {
                generation++;
                clear();
                running = false;
                pending = false;
            } else if (ready) trigger('startup');
        },
        dispose() {
            disposed = true;
            reset();
        }
    };
}
