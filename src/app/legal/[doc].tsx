import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Page, Txt } from '@/components/kit';
import legal from '@/data/legal.json';
import { APP_NAME, SUPPORT_EMAIL } from '@/lib/config';
import { useTheme } from '@/lib/theme';

const fill = (s: string) => s.replaceAll('{app}', APP_NAME).replaceAll('{email}', SUPPORT_EMAIL);

export default function LegalScreen() {
  const t = useTheme();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const content = doc === 'terms' ? legal.terms : legal.privacy;
  return (
    <Page>
      <Stack.Screen options={{ title: content.title }} />
      <Txt variant="title">{content.title}</Txt>
      <Txt variant="caption">Last updated {legal.updated}</Txt>
      {content.sections.map((section) => (
        <View key={section.heading} style={{ gap: 6, marginTop: 8 }}>
          <Txt variant="headline">{fill(section.heading)}</Txt>
          {section.body.map((p, i) => (
            <Txt key={i} color={t.subtext} style={{ lineHeight: 23 }}>
              {fill(p)}
            </Txt>
          ))}
        </View>
      ))}
    </Page>
  );
}
