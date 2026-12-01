/**
 * One person in a list (followers, find people, close friends): their photo, or an
 * initial in a tinted circle when they have none (Avatar), their name and @username, and an optional control on the right (a Follow
 * button or a switch). Tapping the row calls onPress (usually: open their profile).
 */
import type { ReactNode } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import type { TrailCreator } from '@breadcrumb/contracts'
import { colors, fonts, text } from '@/theme/tokens'
import { AppText } from './AppText'

export function Avatar({
  person,
  size = 40,
}: {
  person: Pick<TrailCreator, 'username' | 'display_name'> & { avatar_url?: string | null }
  size?: number
}) {
  const letter = (person.display_name || person.username || '?').charAt(0).toUpperCase()
  if (person.avatar_url) {
    return (
      <Image
        source={{ uri: person.avatar_url }}
        accessibilityIgnoresInvertColors
        style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
      />
    )
  }
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <AppText style={[styles.initial, { fontSize: Math.round(size * 0.42) }]}>{letter}</AppText>
    </View>
  )
}

export function PersonRow({ person, onPress, right }: { person: TrailCreator; onPress?: () => void; right?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar person={person} />
      <View style={styles.who}>
        <AppText style={styles.name} numberOfLines={1}>
          {person.display_name || person.username || 'Someone'}
        </AppText>
        {person.username ? <AppText style={styles.handle}>@{person.username}</AppText> : null}
      </View>
      {right}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineStrong,
  },
  pressed: { opacity: 0.6 },
  avatar: { backgroundColor: colors.crumbTint, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.bold, color: colors.crumbStrong },
  who: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: text.md, color: colors.ink },
  handle: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
})
