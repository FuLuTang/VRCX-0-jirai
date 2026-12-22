import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SettingsCard } from '@/components/layout/SettingsCard';
import { ENHANCED_INFO_FETCH_KEY } from '@/repositories/configKeys';
import configRepository from '@/repositories/configRepository';
import { usePreferencesStore } from '@/state/preferencesStore';
import { Switch } from '@/ui/shadcn/switch';

import { Field } from '../SettingsField';

export function EnhancedInfoFetchSetting() {
    const { t } = useTranslation();
    const enabled = usePreferencesStore(
        (state) => state.enhancedInfoFetchEnabled
    );
    const ready = usePreferencesStore((state) => state.preferencesHydrated);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    async function change(value: boolean) {
        setSaving(true);
        setFailed(false);
        try {
            await configRepository.setBool(ENHANCED_INFO_FETCH_KEY, value);
            usePreferencesStore
                .getState()
                .setPreferenceValue(ENHANCED_INFO_FETCH_KEY, value);
        } catch {
            setFailed(true);
        } finally {
            setSaving(false);
        }
    }
    return (
        <SettingsCard
            cardId="social.enhanced-info-fetch"
            title={t('view.tools.system_tools.info_completion')}
        >
            <Field
                label={t('enhanced_info_fetch.setting_label')}
                description={t('enhanced_info_fetch.setting_description')}
            >
                <Switch
                    aria-label={t('enhanced_info_fetch.setting_label')}
                    checked={enabled}
                    disabled={!ready || saving}
                    onCheckedChange={(value) => void change(value)}
                />
            </Field>
            {failed ? (
                <p role="alert">{t('enhanced_info_fetch.setting_error')}</p>
            ) : null}
        </SettingsCard>
    );
}
