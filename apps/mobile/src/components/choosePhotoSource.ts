/**
 * Asks where a photo comes from (Take photo or Choose from library) in an action sheet.
 * Used by Make and the itinerary page's stops.
 */
import { ActionSheetIOS, Alert, Platform } from 'react-native'

export type PhotoSource = 'camera' | 'library'

/** Asks Take photo or Choose from library (an action sheet), then calls `onPick`. */
export function choosePhotoSource(onPick: (source: PhotoSource) => void, title?: string) {
  const pick = (i: number) => {
    if (i === 0) onPick('camera')
    if (i === 1) onPick('library')
  }
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ title, options: ['Take photo', 'Choose from library', 'Cancel'], cancelButtonIndex: 2 }, pick)
  } else {
    Alert.alert(title ?? 'Add a photo', undefined, [
      { text: 'Take photo', onPress: () => pick(0) },
      { text: 'Choose from library', onPress: () => pick(1) },
      { text: 'Cancel', style: 'cancel' },
    ])
  }
}
