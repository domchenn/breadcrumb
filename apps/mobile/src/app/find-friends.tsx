/**
 * Find your friends (prototype Onboarding board, step 8), right after a new account sets
 * up its profile: people to follow (GET /v1/me/suggested-people: people who follow you,
 * people who made trails, new members), each with Follow / Following, plus Follow all,
 * Skip and Start exploring. The board's "In your contacts" needs contacts access, which
 * the app doesn't ask for, so each row shows the person's @username instead.
 */
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import type { TrailCreator } from "@breadcrumb/contracts";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/PersonRow";
import { PressableScale } from "@/components/PressableScale";
import { StateView } from "@/components/StateView";
import { useFollowing } from "@/features/people/useFollowing";
import { BottomButton, StepTitle } from "@/features/welcome/parts";
import { api } from "@/lib/api";
import { colors, fonts, text } from "@/theme/tokens";

export default function FindFriendsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const follows = useFollowing();
  const [people, setPeople] = useState<TrailCreator[] | null>(null);

  useEffect(() => {
    if (!api || !follows.signedIn) return;
    let cancelled = false;
    api.getSuggestedPeople(8).then(
      (list) => !cancelled && setPeople(list),
      () => !cancelled && setPeople([]),
    );
    return () => {
      cancelled = true;
    };
  }, [follows.signedIn]);

  const done = () => router.dismissAll();
  const list = people ?? [];
  const allOn =
    list.length > 0 && list.every((p) => follows.following.has(p.id));

  async function followAll() {
    const results = await Promise.all(
      list
        .filter((p) => follows.following.has(p.id) === allOn)
        .map((p) => follows.setFollowing(p.id, !allOn)),
    );
    if (results.includes(false))
      Alert.alert(
        "Some of those didn’t go through",
        "Check your connection and try again.",
      );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 42 },
        ]}
      >
        <StepTitle
          title="Find your friends"
          line="See what they’re exploring, and get the trails they make."
        />
        {people === null ? (
          <View style={styles.loading}>
            <StateView kind="loading" />
          </View>
        ) : list.length === 0 ? (
          <AppText style={styles.none}>
            No one to suggest yet. You can find people any time from Explore.
          </AppText>
        ) : (
          <>
            <View style={styles.listHead}>
              <AppText style={styles.listTitle}>People to follow</AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => void followAll()}
                hitSlop={6}
              >
                <AppText style={styles.followAll}>
                  {allOn ? "Unfollow all" : "Follow all"}
                </AppText>
              </Pressable>
            </View>
            {list.map((p, i) => {
              const on = follows.following.has(p.id);
              const name =
                p.display_name?.trim() ||
                (p.username ? `@${p.username}` : "Breadcrumb member");
              return (
                <Animated.View
                  key={p.id}
                  entering={FadeInDown.delay(i * 60).duration(400)}
                  style={[styles.row, i > 0 && styles.rowLine]}
                >
                  <Avatar person={p} size={44} />
                  <View style={styles.rowText}>
                    <AppText style={styles.name} numberOfLines={1}>
                      {name}
                    </AppText>
                    {p.username && p.display_name ? (
                      <AppText style={styles.sub}>@{p.username}</AppText>
                    ) : null}
                  </View>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`${on ? "Unfollow" : "Follow"} ${name}`}
                    disabled={follows.pending.has(p.id)}
                    onPress={async () => {
                      const ok = await follows.setFollowing(p.id, !on);
                      if (!ok)
                        Alert.alert(
                          "That didn’t go through",
                          "Check your connection and try again.",
                        );
                    }}
                    style={[styles.follow, on && styles.following]}
                  >
                    <AppText
                      style={[styles.followText, on && styles.followingText]}
                    >
                      {on ? "Following" : "Follow"}
                    </AppText>
                  </PressableScale>
                </Animated.View>
              );
            })}
          </>
        )}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={done}
        hitSlop={8}
        style={[styles.skip, { top: insets.top + 4 }]}
      >
        <AppText style={styles.skipText}>Skip</AppText>
      </Pressable>
      <BottomButton label="Start exploring" onPress={done} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: 20, paddingBottom: 140 },
  loading: { paddingTop: 40 },
  none: {
    marginTop: 26,
    fontFamily: fonts.regular,
    fontSize: text.base,
    lineHeight: 22,
    color: colors.ink2,
  },
  listHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 26,
    marginBottom: 4,
  },
  listTitle: {
    fontFamily: fonts.bold,
    fontSize: text.base,
    color: colors.ink2,
  },
  followAll: { fontFamily: fonts.bold, fontSize: text.base, color: colors.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: text.md, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: text.sm, color: colors.muted },
  follow: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.ink,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  following: { backgroundColor: colors.white, borderColor: colors.lineStrong },
  followText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
  followingText: { color: colors.ink },
  skip: {
    position: "absolute",
    right: 16,
    height: 40,
    justifyContent: "center",
  },
  skipText: {
    fontFamily: fonts.semibold,
    fontSize: text.base,
    color: colors.muted,
  },
});
