/**
 * The tab bar: Apple's own (UITabBarController through expo-router/native-tabs, Liquid
 * Glass on iOS 26), with Explore · Map · My Trails · You and SF Symbols icons, and the +
 * on its own round surface at the end (iOS 26.1+; a last tab on older iOS). The + is a
 * blocked tab whose press opens Make a trail as a modal. Each tab has its own stack.
 */
import { useRouter } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { colors, fonts } from '@/theme/tokens'

export default function TabsLayout() {
  const router = useRouter()

  return (
    <NativeTabs
      tintColor={colors.ink}
      labelStyle={{ fontFamily: fonts.medium }}
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="(explore)">
        <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} md="explore" />
        <NativeTabs.Trigger.Label>Explore</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Icon sf={{ default: 'bookmark', selected: 'bookmark.fill' }} md="bookmark" />
        <NativeTabs.Trigger.Label>My Trails</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger
        name="new"
        // Its own round button at the end of the bar, like Oura: the system "search"
        // placement on iOS 26.1+ and Apple's prominent tab on iOS 27+. It never opens
        // as a tab (disabled); pressing it opens Make a trail.
        role="search"
        prominent
        disabled
        accessibilityLabel="Make a trail"
        listeners={{ tabPress: () => router.push('/make') }}
      >
        <NativeTabs.Trigger.Icon sf="plus" md="add" />
        <NativeTabs.Trigger.Label hidden>Make a trail</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
