/**
 * One stop's photos while you make or edit a trail: large, swipe between them, with
 * Remove, Show first (first at this stop), Use as thumbnail (the trail's picture in the
 * feed and on its page) and Add photos while there's room (up to `max`, several at once
 * from the library). Opened by tapping a stop's photo in Make's "New trail" sheet. New
 * photos are on the phone until Make saves; saved ones are changed when Make saves.
 */
import { useState } from 'react'
import { FlatList, Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowUpToLine, ImagePlus, Star, Trash2 } from 'lucide-react-native'
import type { StopPhoto } from '@/features/make/draft'
import { AppText } from '@/components/AppText'
import { PressableScale } from '@/components/PressableScale'
import { colors, fonts, text } from '@/theme/tokens'

export function StopPhotosSheet({
  open,
  placeName,
  photos,
  max,
  coverKey,
  onCover,
  onChange,
  onAdd,
  onClose,
}: {
  open: boolean
  placeName: string
  photos: StopPhoto[]
  max: number
  /** The photo picked as the trail's thumbnail (any stop), or null. */
  coverKey: string | null
  onCover: (key: string) => void
  onChange: (photos: StopPhoto[]) => void
  onAdd: () => void
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [page, setPage] = useState(0)
  const side = width - 40
  const current = Math.min(page, Math.max(0, photos.length - 1))
  const photo = photos[current]

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.bar}>
          <View style={styles.barSide} />
          <AppText style={styles.title} numberOfLines={1} accessibilityRole="header">
            {placeName}
          </AppText>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={styles.barSide}>
            <AppText style={styles.done}>Done</AppText>
          </Pressable>
        </View>

        {photos.length > 0 ? (
          <>
            <FlatList
              key={photos.map((p) => p.key).join('|')}
              data={photos}
              keyExtractor={(p) => p.key}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={current}
              getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item, index }) => (
                <View style={{ width, alignItems: 'center' }}>
                  <Image
                    source={{ uri: item.uri }}
                    style={[styles.big, { width: side, height: side * 1.25 }]}
                    resizeMode="cover"
                    accessibilityLabel={`Photo ${index + 1} of ${photos.length}`}
                  />
                  {item.key === coverKey || index === 0 ? (
                    <View style={styles.tags}>
                      {item.key === coverKey ? (
                        <View style={[styles.tag, styles.coverTag]}>
                          <Star size={11} strokeWidth={0} color={colors.white} fill={colors.white} />
                          <AppText style={[styles.tagText, styles.coverTagText]}>Thumbnail</AppText>
                        </View>
                      ) : null}
                      {index === 0 && photos.length > 1 ? (
                        <View style={styles.tag}>
                          <AppText style={styles.tagText}>First at this stop</AppText>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              )}
            />
            {photos.length > 1 ? (
              <View style={styles.dots} accessibilityElementsHidden>
                {photos.map((p, i) => (
                  <View key={p.key} style={[styles.dot, i === current && styles.dotOn]} />
                ))}
              </View>
            ) : null}

            <View style={styles.actions}>
              {photo && photo.key !== coverKey ? (
                <PressableScale accessibilityRole="button" onPress={() => onCover(photo.key)} style={styles.action}>
                  <Star size={17} strokeWidth={2.2} color={colors.ink} />
                  <AppText style={styles.actionText}>Use as thumbnail</AppText>
                </PressableScale>
              ) : null}
              {current > 0 && photo ? (
                <PressableScale
                  accessibilityRole="button"
                  onPress={() => {
                    onChange([photo, ...photos.filter((p) => p.key !== photo.key)])
                    setPage(0)
                  }}
                  style={styles.action}
                >
                  <ArrowUpToLine size={18} strokeWidth={2.2} color={colors.ink} />
                  <AppText style={styles.actionText}>Show first</AppText>
                </PressableScale>
              ) : null}
              {photo ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Remove photo ${current + 1}`}
                  onPress={() => {
                    onChange(photos.filter((p) => p.key !== photo.key))
                    setPage(Math.max(0, current - 1))
                  }}
                  style={styles.action}
                >
                  <Trash2 size={18} strokeWidth={2.2} color={colors.crumbDeep} />
                  <AppText style={[styles.actionText, styles.remove]}>Remove</AppText>
                </PressableScale>
              ) : null}
            </View>
          </>
        ) : (
          <View style={styles.empty}>
            <AppText style={styles.emptyText}>No photos for this stop yet.</AppText>
          </View>
        )}

        {photos.length < max ? (
          <PressableScale accessibilityRole="button" onPress={onAdd} style={styles.add}>
            <ImagePlus size={19} strokeWidth={2.2} color={colors.white} />
            <AppText style={styles.addText}>{photos.length === 0 ? 'Add photos' : `Add photos (${photos.length} of ${max})`}</AppText>
          </PressableScale>
        ) : (
          <AppText style={styles.full}>{max} photos is the most for one stop.</AppText>
        )}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, gap: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 18 },
  barSide: { width: 60, alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: text.lg, color: colors.ink },
  done: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  big: { borderRadius: 20, backgroundColor: colors.sand },
  tags: { position: 'absolute', left: 34, top: 14, flexDirection: 'row', gap: 6 },
  tag: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  coverTag: { backgroundColor: colors.crumb },
  tagText: { fontFamily: fonts.bold, fontSize: text.xs, color: colors.ink },
  coverTagText: { color: colors.white },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lineStrong },
  dotOn: { backgroundColor: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  action: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionText: { fontFamily: fonts.semibold, fontSize: text.base, color: colors.ink },
  remove: { color: colors.crumbDeep },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: fonts.regular, fontSize: text.base, color: colors.ink2 },
  add: {
    marginTop: 'auto',
    marginHorizontal: 20,
    height: 54,
    borderRadius: 999,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addText: { fontFamily: fonts.bold, fontSize: text.md, color: colors.white },
  full: { marginTop: 'auto', textAlign: 'center', fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
})
