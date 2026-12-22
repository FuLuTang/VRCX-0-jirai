import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@/styles/globals.css';
import { installDevPerformanceTimelineGuard } from '@/app/devPerformanceTimelineGuard';
import { initializeRelationshipRecommendations } from '@/features/charts/relationship-recommendations/relationshipRecommendationsService';
import { registerAuthenticatedRuntimeOnlineBackfill } from '@/services/authenticatedRuntimeService';
import { initializeEnhancedInfoFetch } from '@/services/enhancedInfoFetchService';
import { installErrorLogging } from '@/services/errorLogService';
import i18n from '@/services/i18nService';
import { startupOnlineBackfillExecutor } from '@/services/startupOnlineBackfillExecutor';

// only use in dev to prevent OOM from React dev tools User Timing measures
installDevPerformanceTimelineGuard();
installErrorLogging();
const disposeRelationshipRecommendations =
    initializeRelationshipRecommendations();
const disposeEnhancedInfoFetch = initializeEnhancedInfoFetch();
if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        disposeEnhancedInfoFetch();
        disposeRelationshipRecommendations();
    });
}
registerAuthenticatedRuntimeOnlineBackfill(async (accountId, signal) => {
    await startupOnlineBackfillExecutor({
        accountId,
        signal,
        translate: (key) => i18n.t(key)
    });
});

async function bootstrap() {
    const [
        ,
        { App },
        { installLongFrameTelemetry },
        { installPageDwellTelemetry }
    ] = await Promise.all([
        import('@/services/i18nService'),
        import('./app/App'),
        import('@/services/telemetry/telemetryLongFrames'),
        import('@/services/telemetry/telemetryPageReach')
    ]);
    installLongFrameTelemetry();
    installPageDwellTelemetry();

    const rootElement = document.getElementById('root');

    if (!rootElement) {
        throw new Error('Missing #root mount node');
    }

    createRoot(rootElement).render(
        createElement(StrictMode, null, createElement(App))
    );
}

bootstrap().catch((error: unknown) => {
    console.error(error);
});
