// src/features/providers/page/WorkServicesTabs.tsx
//
// The lower half of a page with Branding → Layout's Work and Services tabs
// (pageTabs.ts): the provider's notes as a row of small cards that open in
// place, then the two tabs. Drawn in the page's own ink and accent, so it
// reads on any style's sheet. Shared by the profile, the website and the
// Branding preview.

import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { TextStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";

import { withAlpha } from "../../../constants/providerThemes";
import { tr, useTranslation } from "../../../i18n";
import type { PageTab, PageTabsControl } from "./pageTabs";

export interface PageNote {
  key: string;
  title: string;
  /** A first line of the provider's own words, under the title. */
  preview?: string | undefined;
  /** The section, drawn in the style's look, shown under the cards when open. */
  node: React.ReactNode;
}

interface WorkServicesTabsProps {
  control: PageTabsControl;
  notes: readonly PageNote[];
  work: React.ReactNode;
  services: React.ReactNode;
  counts: { work: number; services: number };
  /** The page's ink where the tabs sit. */
  ink: { text: string; sub: string; separator: string };
  accent: string;
  /** Custom's text font, when there is one. */
  textStyle?: TextStyle | null | undefined;
}

export const WorkServicesTabs = React.memo(function WorkServicesTabs({
  control,
  notes,
  work,
  services,
  counts,
  ink,
  accent,
  textStyle,
}: WorkServicesTabsProps) {
  // Re-render when the language changes (the tab names use tr()).
  useTranslation();
  const { tab, note, setTab, toggleNote } = control;
  const tabs: { key: PageTab; label: string; count: number }[] = [
    { key: "work", label: tr("discover.page.tabWork"), count: counts.work },
    { key: "services", label: tr("discover.profile.services"), count: counts.services },
  ];
  const cardFill = withAlpha(ink.text, 0.05);
  return (
    <View>
      {notes.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // The cards run to the sheet's edges, past its 20pt padding.
          style={styles.notesScroller}
          contentContainerStyle={styles.notesRow}
        >
          {notes.map(item => {
            const open = note === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                testID={`page-note-${item.key}`}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  toggleNote(item.key);
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={item.title}
                style={[
                  styles.note,
                  { backgroundColor: cardFill, borderColor: open ? accent : ink.separator },
                  open && styles.noteOpen,
                ]}
              >
                <View style={styles.noteHead}>
                  <Text style={[styles.noteTitle, { color: ink.text }, textStyle]} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Ionicons name={open ? "chevron-up" : "chevron-down"} size={13} color={open ? accent : ink.sub} />
                </View>
                {item.preview ? (
                  <Text style={[styles.notePreview, { color: ink.sub }, textStyle]} numberOfLines={2}>
                    {item.preview}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Every card's section stays drawn, the closed ones hidden, so a
          section link can still find the one it's going to. */}
      {notes.map(item => (
        <View key={item.key} style={note === item.key ? styles.noteBody : styles.hidden}>
          {item.node}
        </View>
      ))}

      <View style={[styles.tabBar, { borderBottomColor: ink.separator }]} accessibilityRole="tablist">
        {tabs.map(({ key, label, count }) => {
          const on = tab === key;
          return (
            <TouchableOpacity
              key={key}
              testID={`page-tab-${key}`}
              onPress={() => {
                if (on) return;
                Haptics.selectionAsync().catch(() => {});
                setTab(key);
              }}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              style={[styles.tab, { borderBottomColor: on ? accent : "transparent" }]}
            >
              <Text style={[styles.tabLabel, { color: on ? ink.text : ink.sub }, on && styles.tabLabelOn, textStyle]}>
                {label}
                {count > 0 ? <Text style={[styles.tabCount, { color: ink.sub }]}>{`  ${count}`}</Text> : null}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Both tabs stay drawn, the other one hidden, so Book and the section
          links land on Services or Reviews whichever tab is showing. */}
      <View style={tab === "work" ? styles.pane : styles.hidden} testID="page-pane-work">{work}</View>
      <View style={tab === "services" ? styles.pane : styles.hidden} testID="page-pane-services">{services}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  notesScroller: { marginHorizontal: -20, marginBottom: 6 },
  notesRow: { paddingHorizontal: 20, gap: 8 },
  note: {
    width: 136,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  noteOpen: { borderWidth: 1.5 },
  noteHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 6 },
  noteTitle: { flexShrink: 1, fontSize: 13, fontWeight: "600" },
  notePreview: { fontSize: 11.5, lineHeight: 15, marginTop: 3 },
  noteBody: { marginTop: 10 },
  hidden: { display: "none" },
  tabBar: {
    flexDirection: "row",
    gap: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 14,
    marginBottom: 16,
  },
  tab: { paddingTop: 10, paddingBottom: 9, borderBottomWidth: 2, marginBottom: -StyleSheet.hairlineWidth },
  tabLabel: { fontSize: 15 },
  tabLabelOn: { fontWeight: "600" },
  tabCount: { fontSize: 12, fontWeight: "400" },
  pane: {},
});
