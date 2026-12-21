import { useEffect } from 'react';

import { startJiraiDevGroupAutoJoin } from '@/services/jiraiDevGroupAutoJoinService';
import {
    startI18nLanguageSync,
    startReactRuntimeServices,
    startThemeModeSync
} from '@/services/runtimeBootstrapService';

export function AppBootstrap(): null {
    useEffect(() => startReactRuntimeServices(), []);
    useEffect(() => startJiraiDevGroupAutoJoin(), []);
    useEffect(() => startI18nLanguageSync(), []);
    useEffect(() => startThemeModeSync(), []);
    return null;
}
